import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  ExternalLink,
  Eye,
  LayoutGrid,
  PackageCheck,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Table2,
  Truck,
} from 'lucide-react';
import { HseDataset, RekapCutoffRow, UserRole } from '../types/hse';
import { Smk3ComplianceSummary } from '../utils/smk3Compliance';
import { getMasukOrderedQty, getMasukShortageQty } from '../utils/hseCalculations';
import {
  APD_CATEGORY_LABELS,
  ErpAnalyticsCharts,
  getApdCategoryCode,
} from './ErpAnalyticsCharts';

interface DashboardTabProps {
  userRole: UserRole;
  dataset: HseDataset;
  rekapRows: RekapCutoffRow[];
  smk3Summary: Smk3ComplianceSummary;
  bulan: string;
  dept: string;
  unit: string;
  ok: string;
  onChangeBulan: (v: string) => void;
  onChangeDept: (v: string) => void;
  onChangeUnit: (v: string) => void;
  onChangeOk: (v: string) => void;
  onExportRekapPdf: () => void;
  onOpenAuditTab: () => void;
  onRequestStockForApd: (kodeApd: string) => void;
  onOpenDistribusiTab: () => void;
  onOpenKetersediaanTab?: () => void;
  onOpenP2bTab?: () => void;
  lastRekapPdfLink: { fileName: string; url?: string } | null;
  isExportingPdf: boolean;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  userRole,
  dataset,
  rekapRows,
  smk3Summary,
  bulan,
  dept,
  unit,
  ok,
  onChangeBulan,
  onChangeDept,
  onChangeUnit,
  onChangeOk,
  onExportRekapPdf,
  onOpenAuditTab,
  onRequestStockForApd,
  onOpenDistribusiTab,
  onOpenKetersediaanTab,
  onOpenP2bTab,
  lastRekapPdfLink,
  isExportingPdf,
}) => {
  const isSafetyOfficer = userRole === 'SAFETY_OFFICER';
  const isAdminK3 = userRole === 'ADMIN_IT_K3';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'READY' | 'KOSONG' | 'CRITICAL'>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [cardViewMode, setCardViewMode] = useState<'cards' | 'table'>('cards');
  const [visibleLimit, setVisibleLimit] = useState<number>(24);

  const apdMap = useMemo(
    () => new Map(dataset.masterAPD.map((a) => [a.Kode_APD, a])),
    [dataset.masterAPD]
  );

  const depts = useMemo(
    () => Array.from(new Set(dataset.masterOK.map((o) => o.Departemen).filter(Boolean))).sort(),
    [dataset.masterOK]
  );
  const units = useMemo(
    () => Array.from(new Set(dataset.masterOK.map((o) => o.Unit_Kerja).filter(Boolean))).sort(),
    [dataset.masterOK]
  );

  // Per-APD active P2B ordering & shortage map
  const p2bByApd = useMemo(() => {
    const map = new Map<string, { ordered: number; shortage: number }>();
    dataset.masuk.forEach((m) => {
      const ordered = getMasukOrderedQty(m);
      const shortage = getMasukShortageQty(m);
      const cur = map.get(m.Kode_APD) || { ordered: 0, shortage: 0 };
      cur.ordered += ordered;
      cur.shortage += shortage;
      map.set(m.Kode_APD, cur);
    });
    return map;
  }, [dataset.masuk]);

  // Filtered rows for Stock Cards & Cut-Off Table
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rekapRows.filter((r) => {
      if (selectedCategory !== 'ALL') {
        const apd = apdMap.get(r.kode_apd);
        if (getApdCategoryCode(r.kode_apd, apd?.Kategori) !== selectedCategory) return false;
      }
      if (statusFilter === 'READY' && r.stok_akhir <= 0) return false;
      if (statusFilter === 'KOSONG' && r.stok_akhir > 0) return false;
      if (statusFilter === 'CRITICAL' && r.status !== 'CRITICAL LOW') return false;
      if (!q) return true;
      const okMatches = r.order_ok_list.some(
        (o) =>
          o.kode_ok.toLowerCase().includes(q) ||
          o.unit_kerja.toLowerCase().includes(q) ||
          o.no_po.toLowerCase().includes(q)
      );
      const hiradcMatches = r.hiradc_ok_list.some((id) => id.toLowerCase().includes(q));
      return (
        r.kode_apd.toLowerCase().includes(q) ||
        r.nama_product.toLowerCase().includes(q) ||
        r.merk_tipe.toLowerCase().includes(q) ||
        okMatches ||
        hiradcMatches
      );
    });
  }, [rekapRows, searchQuery, statusFilter, selectedCategory, apdMap]);

  const kpis = useMemo(() => {
    return rekapRows.reduce(
      (acc, r) => ({
        masuk: acc.masuk + r.masuk_1_31,
        keluar: acc.keluar + r.keluar_1_31,
        karantina: acc.karantina + r.karantina_riksama,
        kritis: acc.kritis + (r.status === 'CRITICAL LOW' ? 1 : 0),
        totalReadyUnits: acc.totalReadyUnits + Math.max(0, r.stok_akhir),
        readyItemsCount: acc.readyItemsCount + (r.stok_akhir > 0 ? 1 : 0),
        emptyItemsCount: acc.emptyItemsCount + (r.stok_akhir <= 0 ? 1 : 0),
      }),
      {
        masuk: 0,
        keluar: 0,
        karantina: 0,
        kritis: 0,
        totalReadyUnits: 0,
        readyItemsCount: 0,
        emptyItemsCount: 0,
      }
    );
  }, [rekapRows]);

  const p2bSummary = useMemo(() => {
    let monthOrdered = 0;
    let totalShortageAll = 0;
    let partialCount = 0;
    dataset.masuk.forEach((m) => {
      const ordered = getMasukOrderedQty(m);
      const shortage = getMasukShortageQty(m);
      if (bulan && String(m.Tanggal_Masuk || '').startsWith(bulan)) {
        monthOrdered += ordered;
      }
      totalShortageAll += shortage;
      if (shortage > 0) partialCount += 1;
    });
    return { monthOrdered, totalShortageAll, partialCount };
  }, [dataset.masuk, bulan]);

  const activeRequestCount = useMemo(
    () =>
      (dataset.permintaanStok || []).filter(
        (r) => r.Status === 'MENUNGGU_PIC' || r.Status === 'DIPROSES_BELI'
      ).length,
    [dataset.permintaanStok]
  );

  // Movement stats & latest ledger for bottom operational strip
  const flowStats = useMemo(() => {
    const okLookup = new Map(dataset.masterOK.map((o) => [o.Kode_OK, o]));
    const matchesOrg = (kodeOk?: string, txDept?: string, txUnit?: string) => {
      const okMeta = kodeOk ? okLookup.get(kodeOk) : undefined;
      const effDept = txDept || okMeta?.Departemen || '';
      const effUnit = txUnit || okMeta?.Unit_Kerja || '';
      if (dept && dept !== 'SEMUA' && effDept !== dept) return false;
      if (unit && unit !== 'SEMUA' && effUnit !== unit) return false;
      if (ok && ok !== 'SEMUA' && kodeOk !== ok) return false;
      return true;
    };

    const masukApproved = dataset.masuk
      .filter((m) => {
        if (m.Status_Riksama !== 'LULUS_RIKSAMA') return false;
        if (bulan && !String(m.Tanggal_Masuk || '').startsWith(bulan)) return false;
        return matchesOrg(m.Kode_OK, m.Departemen, m.Unit_Kerja);
      })
      .sort((a, b) => String(b.Tanggal_Masuk).localeCompare(String(a.Tanggal_Masuk)));

    const keluarActive = dataset.keluar
      .filter((k) => {
        if (k.Jenis_Transaksi === 'PENARIKAN_LANGSUNG') return false;
        if (bulan && !String(k.Tanggal_Keluar || '').startsWith(bulan)) return false;
        return matchesOrg(k.Kode_OK, k.Departemen, k.Unit_Kerja);
      })
      .sort((a, b) => String(b.Tanggal_Keluar).localeCompare(String(a.Tanggal_Keluar)));

    const masukCountByApd = new Map<string, number>();
    masukApproved.forEach((m) => {
      masukCountByApd.set(m.Kode_APD, (masukCountByApd.get(m.Kode_APD) || 0) + 1);
    });

    const keluarCountByApd = new Map<string, number>();
    let keluarBaru = 0;
    let keluarTukar = 0;
    let keluarRusak = 0;
    keluarActive.forEach((k) => {
      keluarCountByApd.set(k.Kode_APD, (keluarCountByApd.get(k.Kode_APD) || 0) + 1);
      const q = Number(k.Qty_Keluar) || 0;
      if (k.Jenis_Transaksi === 'BARU') keluarBaru += q;
      else if (k.Jenis_Transaksi === 'TUKAR_RUTIN') keluarTukar += q;
      else if (k.Jenis_Transaksi === 'RUSAK') keluarRusak += q;
    });

    return {
      masukApproved,
      keluarActive,
      masukBatchCount: masukApproved.length,
      keluarTxCount: keluarActive.length,
      keluarBaru,
      keluarTukar,
      keluarRusak,
      masukCountByApd,
      keluarCountByApd,
      netFlow: kpis.masuk - kpis.keluar,
    };
  }, [dataset.masuk, dataset.keluar, dataset.masterOK, bulan, dept, unit, ok, kpis.masuk, kpis.keluar]);

  const deptDistribution = useMemo(() => {
    const map = new Map<string, number>();
    dataset.keluar.forEach((k) => {
      if (k.Jenis_Transaksi === 'PENARIKAN_LANGSUNG') return;
      if (bulan && !String(k.Tanggal_Keluar || '').startsWith(bulan)) return;
      const key = k.Departemen || 'Lainnya';
      map.set(key, (map.get(key) || 0) + (Number(k.Qty_Keluar) || 0));
    });
    const list = Array.from(map.entries())
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
    const maxQty = Math.max(1, ...list.map((i) => i.qty));
    return { list, maxQty };
  }, [dataset.keluar, bulan]);

  const coreChecks = useMemo(
    () => smk3Summary.checks.filter((c) => ['6.1.6', '6.1.7', '6.1.8'].includes(c.code)),
    [smk3Summary.checks]
  );

  const readyPct =
    rekapRows.length > 0 ? Math.round((kpis.readyItemsCount / rekapRows.length) * 100) : 0;

  const readinessBarColor =
    smk3Summary.compliancePercent >= 85
      ? 'bg-emerald-600'
      : smk3Summary.compliancePercent >= 60
        ? 'bg-amber-500'
        : 'bg-red-600';

  const displayedCards = filteredRows.slice(0, visibleLimit);

  const renderStockTable = () => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <th className="px-4 py-3 font-semibold">Kode APD</th>
            <th className="px-4 py-3 font-semibold">Nama & Spesifikasi APD</th>
            <th className="px-4 py-3 font-semibold">Dipesan dgn No. OK</th>
            <th className="px-4 py-3 text-right font-semibold">Awal</th>
            <th className="px-4 py-3 text-right font-semibold">Masuk</th>
            <th className="px-4 py-3 text-right font-semibold">Keluar</th>
            <th className="px-4 py-3 text-right font-semibold">Stok Ready</th>
            {!isSafetyOfficer && (
              <th className="px-4 py-3 text-right font-semibold">Kurang P2B</th>
            )}
            <th className="px-4 py-3 text-right font-semibold">Min.</th>
            <th className="px-4 py-3 text-center font-semibold">Status</th>
            {isSafetyOfficer && (
              <th className="px-4 py-3 text-right font-semibold">Tindakan</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {filteredRows.length === 0 ? (
            <tr>
              <td colSpan={11} className="px-4 py-10 text-center text-sm text-slate-500">
                Tidak ada item APD yang sesuai dengan filter pencarian saat ini.
              </td>
            </tr>
          ) : (
            filteredRows.map((row) => {
              const p2b = p2bByApd.get(row.kode_apd);
              return (
                <tr key={row.kode_apd} className="transition-colors hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {row.kode_apd}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{row.nama_product}</div>
                    <div className="text-[11px] text-slate-500">
                      {row.merk_tipe || '-'} · {row.satuan}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {row.order_ok_list.length > 0 ? (
                      <div className="space-y-0.5">
                        {row.order_ok_list.map((o) => (
                          <div key={o.kode_ok} className="whitespace-nowrap">
                            <span className="font-mono font-semibold text-[#0B1F30]">
                              OK {o.kode_ok}
                            </span>{' '}
                            <span className="text-[11px] text-slate-500">
                              (+{o.qty_masuk}
                              {o.no_po ? ` · ${o.no_po}` : ''})
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : row.hiradc_ok_list.length > 0 ? (
                      <div className="text-[11px] text-slate-500 whitespace-nowrap">
                        HIRADC:{' '}
                        <span className="font-mono font-medium text-slate-700">
                          {row.hiradc_ok_list.slice(0, 3).map((id) => `OK ${id}`).join(', ')}
                          {row.hiradc_ok_list.length > 3 ? ` +${row.hiradc_ok_list.length - 3}` : ''}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">Stok Umum</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                    {row.stok_awal}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700">
                    +{row.masuk_1_31}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#087E8B]">
                    -{row.keluar_1_31}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                    {row.stok_akhir}
                  </td>
                  {!isSafetyOfficer && (
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-amber-700">
                      {p2b?.shortage ? p2b.shortage : 0}
                    </td>
                  )}
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">
                    {row.stok_minimum}
                  </td>
                  <td className="px-4 py-3 text-center whitespace-nowrap">
                    {row.stok_akhir <= 0 ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Tidak Ada
                      </span>
                    ) : row.status === 'CRITICAL LOW' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Menipis
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Ready
                      </span>
                    )}
                  </td>
                  {isSafetyOfficer && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onRequestStockForApd(row.kode_apd)}
                        className="font-semibold text-[#087E8B] hover:underline"
                      >
                        Minta Stok
                      </button>
                    </td>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Top ERP Command & Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1F30]">
              Dashboard ERP Persediaan APD & Pemesanan P2B
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pemantauan real-time stok ready, arus keluar-masuk bulanan, kekurangan pembelian P2B,
              dan kepatuhan SMK3 PP 50/2012 · Periode{' '}
              <strong className="font-mono text-slate-700">{bulan}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenKetersediaanTab && (
              <button
                type="button"
                onClick={onOpenKetersediaanTab}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
              >
                <PackageCheck className="h-3.5 w-3.5" />
                Ready vs Kosong
              </button>
            )}
            {onOpenP2bTab && (
              <button
                type="button"
                onClick={onOpenP2bTab}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
              >
                <Truck className="h-3.5 w-3.5" />
                Rekap P2B
              </button>
            )}
            {!isSafetyOfficer && (
              <button
                type="button"
                onClick={onExportRekapPdf}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F30] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#13324d] disabled:opacity-60 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                {isExportingPdf ? 'Membuat PDF...' : 'Cetak Rekap PDF'}
              </button>
            )}
            {isAdminK3 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap">
                <Eye className="h-3.5 w-3.5 text-[#087E8B]" />
                Admin K3
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Periode Bulan</label>
            <input
              type="month"
              value={bulan}
              onChange={(e) => onChangeBulan(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">Departemen</label>
            <select
              value={dept}
              onChange={(e) => onChangeDept(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            >
              <option value="SEMUA">Semua Departemen</option>
              {depts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">Unit Kerja</label>
            <select
              value={unit}
              onChange={(e) => onChangeUnit(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            >
              <option value="SEMUA">Semua Unit Kerja</option>
              {units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-semibold text-slate-700">
              Nomor Order Kerja (OK)
            </label>
            <select
              value={ok}
              onChange={(e) => onChangeOk(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            >
              <option value="SEMUA">Semua Nomor OK ({dataset.masterOK.length})</option>
              {dataset.masterOK.map((o) => (
                <option key={o.Kode_OK} value={o.Kode_OK}>
                  OK {o.Kode_OK} — {o.Unit_Kerja}
                </option>
              ))}
            </select>
          </div>
        </div>

        {lastRekapPdfLink && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              PDF Cut-Off terakhir dibuat:{' '}
              <strong className="font-mono text-slate-900">{lastRekapPdfLink.fileName}</strong>
            </span>
            {lastRekapPdfLink.url && (
              <a
                href={lastRekapPdfLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#087E8B] hover:underline"
              >
                Buka Arsip Drive
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* 4-Column Signature ERP KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Signature Dark Navy Hero Card — Total Ready Stock */}
        <div className="flex flex-col justify-between rounded-xl bg-[#0B1F30] p-5 text-white">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-300">
              <span>Total Stok APD Ready</span>
              <PackageCheck className="h-4 w-4 text-[#38B6C4]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-white">
                {kpis.totalReadyUnits}
              </span>
              <span className="text-xs font-medium text-slate-400">unit</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-300">
              {kpis.readyItemsCount} jenis Ready · {kpis.emptyItemsCount} jenis Kosong
            </div>
          </div>

          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Rasio Ketersediaan SKU</span>
              <span className="font-mono font-semibold tabular-nums text-[#38B6C4]">
                {readyPct}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#38B6C4]"
                style={{ width: `${readyPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card 2: Stok Masuk & P2B Orders */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Stok Masuk & Order P2B ({bulan})</span>
              <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-emerald-700">
                +{kpis.masuk}
              </span>
              <span className="text-xs font-medium text-slate-400">unit masuk</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500">
              Dipesan P2B bulan ini:{' '}
              <strong className="font-mono text-slate-800">{p2bSummary.monthOrdered}</strong> ·{' '}
              {flowStats.masukBatchCount} batch Riksama
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="text-slate-500">Kekurangan P2B Aktif</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                p2bSummary.totalShortageAll > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {p2bSummary.totalShortageAll} unit ({p2bSummary.partialCount} item)
            </span>
          </div>
        </div>

        {/* Card 3: Distribusi Keluar */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Distribusi Keluar ({bulan})</span>
              <ArrowUpRight className="h-4 w-4 text-[#087E8B]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-[#087E8B]">
                -{kpis.keluar}
              </span>
              <span className="text-xs font-medium text-slate-400">unit</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500">
              {flowStats.keluarTxCount} transaksi · {flowStats.keluarBaru} baru ·{' '}
              {flowStats.keluarTukar + flowStats.keluarRusak} tukar/rusak
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="text-slate-500">Arus Bersih Periode</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                flowStats.netFlow >= 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {flowStats.netFlow >= 0 ? `+${flowStats.netFlow}` : flowStats.netFlow} unit
            </span>
          </div>
        </div>

        {/* Card 4: Role-tailored Compliance / Alert Card */}
        {isSafetyOfficer ? (
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Stok Menipis & Permintaan</span>
                <ClipboardList className="h-4 w-4 text-amber-600" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span
                  className={`font-mono text-4xl font-bold tracking-tight tabular-nums ${
                    kpis.kritis > 0 ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {kpis.kritis}
                </span>
                <span className="text-xs font-medium text-slate-400">item kritis</span>
              </div>
              <div className="mt-1.5 text-xs text-slate-500">
                {activeRequestCount} permintaan stok aktif menunggu PIC APD
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <span className="text-slate-500">Level Stok Aman</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700">
                {rekapRows.length - kpis.kritis} / {rekapRows.length} SKU
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Kepatuhan SMK3 & Ambang Min.</span>
                <ShieldCheck className="h-4 w-4 text-[#087E8B]" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-[#0B1F30]">
                  {smk3Summary.compliancePercent}%
                </span>
                <span className="text-xs font-medium text-slate-400">siap audit</span>
              </div>
              <div className="mt-1.5 text-xs text-slate-500">
                {kpis.kritis} SKU di bawah min. · {kpis.karantina} unit karantina Riksama
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <span className="text-slate-500">PP 50/2012 · ISO 45001</span>
              <button
                type="button"
                onClick={onOpenAuditTab}
                className="inline-flex items-center gap-1 font-semibold text-[#087E8B] hover:underline"
              >
                Audit 166
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Monthly & Per-Category ERP Charts */}
      <ErpAnalyticsCharts
        dataset={dataset}
        rekapRows={rekapRows}
        bulan={bulan}
        dept={dept}
        unit={unit}
        ok={ok}
        selectedCategory={selectedCategory}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          setVisibleLimit(24);
        }}
        onSelectMonth={onChangeBulan}
      />

      {/* Stock Cards & Cut-Off Table Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0B1F30]">
              Kartu Stok Persediaan APD per Jenis Barang ({filteredRows.length} SKU)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Terhubung otomatis dengan transaksi masuk PP/P2B, kedatangan parsial, dan distribusi
              keluar periode {bulan}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleLimit(24);
                }}
                placeholder="Cari kode APD, nama, atau OK..."
                className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  ['ALL', 'Semua'],
                  ['READY', `Ready (${kpis.readyItemsCount})`],
                  ['KOSONG', `Kosong (${kpis.emptyItemsCount})`],
                  ['CRITICAL', `Menipis (${kpis.kritis})`],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setStatusFilter(val);
                    setVisibleLimit(24);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === val
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setCardViewMode('cards')}
                aria-label="Tampilan Kartu"
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  cardViewMode === 'cards'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Kartu
              </button>
              <button
                type="button"
                onClick={() => setCardViewMode('table')}
                aria-label="Tampilan Tabel"
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  cardViewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Tabel
              </button>
            </div>
          </div>
        </div>

        {/* Category A–G Quick Filter Strip */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('ALL');
              setVisibleLimit(24);
            }}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === 'ALL'
                ? 'border-[#0B1F30] bg-[#0B1F30] text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            Semua (A–G)
          </button>
          {Object.entries(APD_CATEGORY_LABELS).map(([cat, meta]) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(selectedCategory === cat ? 'ALL' : cat);
                setVisibleLimit(24);
              }}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'border-[#087E8B] bg-[#087E8B] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-[#087E8B] hover:text-[#087E8B]'
              }`}
            >
              {meta.short}
            </button>
          ))}
        </div>
      </div>

      {/* Modern ERP Stock Cards Grid OR Full Accounting Cut-Off Table */}
      {cardViewMode === 'cards' ? (
        filteredRows.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
            Tidak ada item APD yang sesuai dengan filter pencarian saat ini.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {displayedCards.map((row) => {
                const isLow = row.status === 'CRITICAL LOW';
                const isEmpty = row.stok_akhir <= 0;
                const apdMeta = apdMap.get(row.kode_apd);
                const catCode = getApdCategoryCode(row.kode_apd, apdMeta?.Kategori);
                const catLabel = APD_CATEGORY_LABELS[catCode]?.short || 'APD';
                const p2b = p2bByApd.get(row.kode_apd);
                const stockCapacityPct =
                  row.stok_minimum > 0
                    ? Math.min(100, Math.round((Math.max(0, row.stok_akhir) / (row.stok_minimum * 2)) * 100))
                    : row.stok_akhir > 0
                      ? 100
                      : 0;
                const masukBatch = flowStats.masukCountByApd.get(row.kode_apd) || 0;
                const keluarTx = flowStats.keluarCountByApd.get(row.kode_apd) || 0;

                return (
                  <div
                    key={row.kode_apd}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#087E8B]/50"
                  >
                    <div>
                      {/* Card Top Meta: Code · Category + Status */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-mono font-bold text-[#0B1F30]">
                            {row.kode_apd}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-[11px] font-medium text-slate-500">
                            {catLabel}
                          </span>
                        </div>
                        {isEmpty ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Tidak Ada
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Menipis
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Stok Ready
                          </span>
                        )}
                      </div>

                      {/* Product Title & Spec */}
                      <h4 className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900">
                        {row.nama_product}
                      </h4>
                      <div className="mt-0.5 truncate text-xs text-slate-500">
                        {row.merk_tipe || 'Standar K3'} · {row.satuan}
                      </div>

                      {/* Primary Big Number + Capacity Bar */}
                      <div className="mt-4 border-y border-slate-100 py-3.5">
                        <div className="flex items-end justify-between gap-3">
                          <div>
                            <div className="text-[11px] font-medium text-slate-500">
                              Stok Ready Aktual
                            </div>
                            <div className="mt-0.5 flex items-baseline gap-1.5">
                              <span
                                className={`font-mono text-3xl font-bold tracking-tight tabular-nums ${
                                  isEmpty
                                    ? 'text-red-600'
                                    : isLow
                                      ? 'text-amber-700'
                                      : 'text-[#0B1F30]'
                                }`}
                              >
                                {row.stok_akhir}
                              </span>
                              <span className="text-xs text-slate-500">{row.satuan}</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2.5 text-right text-xs">
                            <div>
                              <div className="text-[10px] text-slate-400">Masuk</div>
                              <div className="font-mono font-semibold tabular-nums text-emerald-700">
                                +{row.masuk_1_31}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Keluar</div>
                              <div className="font-mono font-semibold tabular-nums text-[#087E8B]">
                                -{row.keluar_1_31}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Min.</div>
                              <div className="font-mono font-semibold tabular-nums text-slate-600">
                                {row.stok_minimum}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Clean Capacity Indicator */}
                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              isEmpty
                                ? 'bg-red-500'
                                : isLow
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-600'
                            }`}
                            style={{ width: `${Math.max(isEmpty ? 0 : 6, stockCapacityPct)}%` }}
                          />
                        </div>

                        {(p2b?.shortage || row.karantina_riksama > 0) && (
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            {p2b && p2b.shortage > 0 ? (
                              <span className="font-semibold text-amber-700">
                                Kurang P2B: <strong className="font-mono">{p2b.shortage}</strong> /{' '}
                                {p2b.ordered} dipesan
                              </span>
                            ) : (
                              <span className="text-slate-400">P2B terpenuhi</span>
                            )}
                            {row.karantina_riksama > 0 && (
                              <span className="font-medium text-slate-600">
                                Karantina:{' '}
                                <strong className="font-mono text-amber-700">
                                  {row.karantina_riksama}
                                </strong>
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Order Kerja Reference */}
                      <div className="mt-3">
                        <div className="text-[11px] font-medium text-slate-500">
                          Ref. Pemesanan / Peruntukan OK
                        </div>
                        <div className="mt-1 space-y-0.5 text-xs">
                          {row.order_ok_list.length > 0 ? (
                            row.order_ok_list.slice(0, 2).map((o) => (
                              <div
                                key={o.kode_ok}
                                className="flex items-baseline justify-between gap-2"
                              >
                                <span className="truncate text-slate-700">
                                  <strong className="font-mono text-[#0B1F30]">
                                    OK {o.kode_ok}
                                  </strong>{' '}
                                  — {o.unit_kerja}
                                </span>
                                <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                                  +{o.qty_masuk}
                                </span>
                              </div>
                            ))
                          ) : row.hiradc_ok_list.length > 0 ? (
                            <div className="truncate text-slate-600">
                              HIRADC:{' '}
                              <span className="font-mono font-medium text-slate-800">
                                {row.hiradc_ok_list.slice(0, 3).map((id) => `OK ${id}`).join(', ')}
                                {row.hiradc_ok_list.length > 3
                                  ? ` +${row.hiradc_ok_list.length - 3}`
                                  : ''}
                              </span>
                            </div>
                          ) : (
                            <div className="text-slate-400">Persediaan Umum Gudang K3</div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Role-Based Card Footer */}
                    {isAdminK3 ? (
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                        <span>
                          Awal:{' '}
                          <strong className="font-mono text-slate-700">{row.stok_awal}</strong>
                        </span>
                        <span>
                          {masukBatch} batch masuk · {keluarTx} tx keluar
                        </span>
                      </div>
                    ) : (
                      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
                        <button
                          type="button"
                          onClick={onOpenDistribusiTab}
                          disabled={isEmpty}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#087E8B] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-45 whitespace-nowrap"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          Bagikan
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestStockForApd(row.kode_apd)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Minta Stok
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {filteredRows.length > visibleLimit && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 36)}
                  className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B]"
                >
                  Tampilkan Lebih Banyak ({filteredRows.length - visibleLimit} SKU tersisa)
                </button>
              </div>
            )}
          </>
        )
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">{renderStockTable()}</div>
      )}

      {/* Bottom Governance & Department Distribution Row (PIC APD & Admin K3) */}
      {!isSafetyOfficer && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* SMK3 PP 50/2012 & ISO 45001 Readiness */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[#087E8B]" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Kepatuhan Audit SMK3 (PP 50/2012 — 166 Kriteria) & ISO 45001
                  </h3>
                  <p className="text-xs text-slate-500">
                    Evaluasi otomatis bukti verifikasi Riksama (6.1.6), distribusi (6.1.7), dan
                    penarikan (6.1.8)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenAuditTab}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#087E8B] hover:underline whitespace-nowrap"
              >
                Lihat 166 Kriteria
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Skor Kesiapan Audit Terverifikasi
                </span>
                <span className="font-mono font-bold tabular-nums text-[#0B1F30]">
                  {smk3Summary.compliancePercent}% ({smk3Summary.sesuaiCount}/{smk3Summary.checks.length}{' '}
                  elemen)
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${readinessBarColor}`}
                  style={{ width: `${smk3Summary.compliancePercent}%` }}
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {coreChecks.map((check) => (
                <div
                  key={check.code}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#0B1F30]">
                      SMK3 {check.code}
                    </span>
                    <span
                      className={`font-semibold ${
                        check.status === 'SESUAI'
                          ? 'text-emerald-700'
                          : check.status === 'PERHATIAN'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {check.status === 'SESUAI'
                        ? 'Sesuai'
                        : check.status === 'PERHATIAN'
                          ? 'Perhatian'
                          : 'Temuan'}
                    </span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-[11px] text-slate-600">{check.title}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Department Outflow Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Distribusi APD per Departemen ({bulan})
              </h3>
              <p className="text-xs text-slate-500">
                5 departemen dengan pengambilan APD tertinggi pada periode aktif
              </p>
            </div>

            {deptDistribution.list.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Belum ada transaksi distribusi keluar pada periode {bulan}.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {deptDistribution.list.map((item) => {
                  const pct = Math.round((item.qty / deptDistribution.maxQty) * 100);
                  return (
                    <div key={item.name}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-slate-800">{item.name}</span>
                        <span className="font-mono font-semibold tabular-nums text-[#087E8B]">
                          {item.qty} unit
                        </span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#087E8B]"
                          style={{ width: `${Math.max(5, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
