import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  PackageCheck,
  Send,
  ShoppingCart,
  XCircle,
} from 'lucide-react';
import {
  HseDataset,
  PermintaanStok,
  PrioritasPermintaan,
  RekapCutoffRow,
  StatusPermintaanStok,
  UserRole,
} from '../types/hse';
import { SearchableOption, SearchableSelect } from './SearchableSelect';

export interface CreatePermintaanInput {
  tanggal: string;
  kode_ok: string;
  departemen: string;
  unit_kerja: string;
  kode_apd: string;
  qty_diminta: number;
  prioritas: PrioritasPermintaan;
  catatan_safety: string;
}

interface PermintaanStokTabProps {
  userRole: UserRole;
  dataset: HseDataset;
  rekapRows: RekapCutoffRow[];
  isBusy: boolean;
  prefillApdKode?: string | null;
  onClearPrefillApd?: () => void;
  onCreatePermintaan: (input: CreatePermintaanInput, onReset: () => void) => void;
  onProcessPermintaan: (
    req: PermintaanStok,
    updates: {
      status: StatusPermintaanStok;
      no_pp: string;
      no_po: string;
      catatan_pic: string;
    },
    onDone: () => void
  ) => void;
  onProceedToStokMasuk: (req: PermintaanStok) => void;
}

export const PermintaanStokTab: React.FC<PermintaanStokTabProps> = ({
  userRole,
  dataset,
  rekapRows,
  isBusy,
  prefillApdKode,
  onClearPrefillApd,
  onCreatePermintaan,
  onProcessPermintaan,
  onProceedToStokMasuk,
}) => {
  const isSafetyOfficer = userRole === 'SAFETY_OFFICER';
  const canProcessProcurement = userRole === 'PIC_APD' || userRole === 'ADMIN_IT_K3';
  const canCreateRequest = userRole === 'SAFETY_OFFICER' || userRole === 'ADMIN_IT_K3';

  const activeMasterOK = useMemo(
    () => dataset.masterOK.filter((o) => o.Status !== 'USANG'),
    [dataset.masterOK]
  );
  const activeMasterAPD = useMemo(
    () => dataset.masterAPD.filter((a) => a.Status !== 'USANG'),
    [dataset.masterAPD]
  );

  const today = new Date().toISOString().slice(0, 10);
  const [tanggal, setTanggal] = useState(today);
  const [kodeOK, setKodeOK] = useState(activeMasterOK[0]?.Kode_OK || dataset.masterOK[0]?.Kode_OK || '');
  const [kodeAPD, setKodeAPD] = useState(activeMasterAPD[0]?.Kode_APD || dataset.masterAPD[0]?.Kode_APD || '');
  const [qty, setQty] = useState(5);
  const [prioritas, setPrioritas] = useState<PrioritasPermintaan>('RUTIN');
  const [catatanSafety, setCatatanSafety] = useState('');

  // PIC APD processing modal/inline state
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<'PROCESS' | 'REJECT'>('PROCESS');
  const [picNoPP, setPicNoPP] = useState('');
  const [picNoPO, setPicNoPO] = useState('');
  const [picCatatan, setPicCatatan] = useState('');

  // List filter
  const [statusFilter, setStatusFilter] = useState<'ALL' | StatusPermintaanStok>('ALL');

  useEffect(() => {
    if (
      activeMasterOK.length > 0 &&
      (!kodeOK || !activeMasterOK.some((o) => String(o.Kode_OK) === String(kodeOK)))
    ) {
      setKodeOK(activeMasterOK[0].Kode_OK);
    }
    if (
      activeMasterAPD.length > 0 &&
      (!kodeAPD || !activeMasterAPD.some((a) => a.Kode_APD === kodeAPD))
    ) {
      setKodeAPD(activeMasterAPD[0].Kode_APD);
    }
  }, [activeMasterOK, activeMasterAPD, kodeOK, kodeAPD]);

  useEffect(() => {
    if (prefillApdKode) {
      setKodeAPD(prefillApdKode);
      onClearPrefillApd?.();
    }
  }, [prefillApdKode, onClearPrefillApd]);

  const selectedOK = dataset.masterOK.find((o) => String(o.Kode_OK) === String(kodeOK));
  const rekapByKode = useMemo(() => {
    const map = new Map<string, RekapCutoffRow>();
    rekapRows.forEach((r) => map.set(r.kode_apd, r));
    return map;
  }, [rekapRows]);

  const apdMap = useMemo(() => {
    const map = new Map<string, { nama: string; merk: string; satuan: string }>();
    dataset.masterAPD.forEach((a) =>
      map.set(a.Kode_APD, {
        nama: a.Nama_Product,
        merk: a.Merk_Tipe,
        satuan: a.Satuan || 'Unit',
      })
    );
    return map;
  }, [dataset.masterAPD]);

  const requests = dataset.permintaanStok || [];

  const counts = useMemo(() => {
    return requests.reduce(
      (acc, r) => {
        if (r.Status === 'MENUNGGU_PIC') acc.menunggu += 1;
        else if (r.Status === 'DIPROSES_BELI') acc.diproses += 1;
        else if (r.Status === 'SELESAI_MASUK') acc.selesai += 1;
        else if (r.Status === 'DITOLAK') acc.ditolak += 1;
        return acc;
      },
      { menunggu: 0, diproses: 0, selesai: 0, ditolak: 0 }
    );
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const sorted = requests.slice().reverse();
    if (statusFilter === 'ALL') return sorted;
    return sorted.filter((r) => r.Status === statusFilter);
  }, [requests, statusFilter]);

  const activeRequest = useMemo(
    () => requests.find((r) => r.ID_Permintaan === activeRequestId) || null,
    [requests, activeRequestId]
  );

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    onCreatePermintaan(
      {
        tanggal,
        kode_ok: kodeOK,
        departemen: selectedOK?.Departemen || '',
        unit_kerja: selectedOK?.Unit_Kerja || '',
        kode_apd: kodeAPD,
        qty_diminta: Math.max(1, Number(qty)),
        prioritas,
        catatan_safety: catatanSafety.trim(),
      },
      () => {
        setQty(5);
        setPrioritas('RUTIN');
        setCatatanSafety('');
      }
    );
  };

  const openProcessBar = (req: PermintaanStok, mode: 'PROCESS' | 'REJECT') => {
    setActiveRequestId(req.ID_Permintaan);
    setActionMode(mode);
    setPicNoPP(req.No_PP || '');
    setPicNoPO(req.No_PO || '');
    setPicCatatan(req.Catatan_PIC || '');
  };

  const handleSubmitPicAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest) return;
    onProcessPermintaan(
      activeRequest,
      {
        status: actionMode === 'REJECT' ? 'DITOLAK' : 'DIPROSES_BELI',
        no_pp: actionMode === 'REJECT' ? activeRequest.No_PP : picNoPP.trim(),
        no_po: actionMode === 'REJECT' ? activeRequest.No_PO : picNoPO.trim(),
        catatan_pic: picCatatan.trim(),
      },
      () => {
        setActiveRequestId(null);
        setPicNoPP('');
        setPicNoPO('');
        setPicCatatan('');
      }
    );
  };

  const renderStatusLabel = (status: StatusPermintaanStok) => {
    switch (status) {
      case 'MENUNGGU_PIC':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
            <Clock className="h-3.5 w-3.5" />
            Menunggu PIC APD
          </span>
        );
      case 'DIPROSES_BELI':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-[#087E8B]">
            <ShoppingCart className="h-3.5 w-3.5" />
            Proses Pembelian
          </span>
        );
      case 'SELESAI_MASUK':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Selesai Masuk Stok
          </span>
        );
      case 'DITOLAK':
      default:
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-red-700">
            <XCircle className="h-3.5 w-3.5" />
            Ditolak
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Menunggu PIC APD</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {counts.menunggu}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Permintaan baru dari Safety Officer</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Proses Pembelian</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#087E8B]">
            {counts.diproses}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Sudah dibuatkan PP / PO oleh PIC APD</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Selesai Masuk Stok</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
            {counts.selesai}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Barang diterima & dicatat PIC APD</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">APD Ready Saat Ini</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {rekapRows.filter((r) => r.stok_akhir > 0).length}{' '}
            <span className="font-sans text-xs font-medium text-slate-500">
              / {rekapRows.length} Jenis
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Tersedia untuk pembagian pekerja</div>
        </div>
      </div>

      {/* Request Creation Form (Safety Officer & Admin K3) */}
      {canCreateRequest && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2 text-slate-900">
              <Send className="h-4 w-4 text-[#087E8B]" />
              <h2 className="text-base font-semibold">
                Form Permintaan Stok APD ke PIC APD
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Ajukan permintaan pengadaan stok APD berdasarkan Nomor Order Kerja (OK). Permintaan
              akan langsung diterima oleh akun PIC APD untuk diproses pembeliannya (PP/PO & Stok
              Masuk).
            </p>
          </div>

          <form onSubmit={handleSubmitNew} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">
                Tanggal Permintaan
              </label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-700">
                Nomor Order Kerja (Kode OK)
              </label>
              <div className="mt-1.5">
                <SearchableSelect
                  value={kodeOK}
                  options={activeMasterOK.map<SearchableOption>((o) => ({
                    value: o.Kode_OK,
                    code: `OK ${o.Kode_OK}`,
                    label: o.Unit_Kerja,
                    sublabel: [o.Nama_Pekerjaan, o.PIC_Pengawas ? `PIC: ${o.PIC_Pengawas}` : '']
                      .filter(Boolean)
                      .join(' · '),
                    meta:
                      o.Jumlah_Tenaga !== undefined
                        ? `${o.Jumlah_Tenaga} org`
                        : o.Area_Kerja || o.Departemen,
                    searchText: `${o.Kode_OK} ${o.Unit_Kerja} ${o.Departemen} ${o.Nama_Pekerjaan || ''} ${o.Area_Kerja || ''} ${o.PIC_Pengawas || ''}`,
                  }))}
                  onChange={setKodeOK}
                  placeholder="Pilih Kode OK & Unit Kerja..."
                  searchPlaceholder="Cari Kode OK, Unit Kerja, PIC..."
                  ariaLabel="Pilih Kode OK"
                />
              </div>
            </div>

            <div className="md:col-span-5">
              <label className="block text-xs font-semibold text-slate-700">
                Pilih Jenis APD (Stok Ready Saat Ini)
              </label>
              <div className="mt-1.5">
                <SearchableSelect
                  value={kodeAPD}
                  options={activeMasterAPD.map<SearchableOption>((a) => {
                    const row = rekapByKode.get(a.Kode_APD);
                    const readyQty = row ? row.stok_akhir : a.Stok_Awal_Migrasi;
                    return {
                      value: a.Kode_APD,
                      code: a.Kode_APD,
                      label: a.Nama_Product,
                      sublabel: [a.Deskripsi_APD, a.Merk_Tipe].filter(Boolean).join(' · '),
                      meta: `Ready: ${readyQty} ${a.Satuan}`,
                      group: a.Kategori || 'Lainnya',
                      searchText: `${a.Kode_APD} ${a.Nama_Product} ${a.Deskripsi_APD || ''} ${a.Merk_Tipe} ${a.Ukuran_Tipe_Warna || ''} ${a.Kategori || ''}`,
                    };
                  })}
                  onChange={setKodeAPD}
                  placeholder="Pilih Kode & Nama Barang APD..."
                  searchPlaceholder="Cari SKU, Nama APD, Merk, Ukuran..."
                  showGroupTabs
                  ariaLabel="Pilih Jenis APD"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Jumlah Diminta
              </label>
              <input
                type="number"
                required
                min={1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">
                Tingkat Prioritas
              </label>
              <select
                value={prioritas}
                onChange={(e) => setPrioritas(e.target.value as PrioritasPermintaan)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              >
                <option value="RUTIN">Rutin / Penambahan Stok</option>
                <option value="MENDESAK">Mendesak (Stok Kritis / Pekerjaan Khusus)</option>
              </select>
            </div>

            <div className="md:col-span-7">
              <label className="block text-xs font-semibold text-slate-700">
                Catatan / Alasan Permintaan untuk PIC APD
              </label>
              <input
                type="text"
                required
                value={catatanSafety}
                onChange={(e) => setCatatanSafety(e.target.value)}
                placeholder="Contoh: Kebutuhan penggantian rutin & stok cadangan untuk pekerjaan area asam sulfat"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 md:col-span-12">
              <div className="text-xs text-slate-500">
                Unit tujuan:{' '}
                <strong className="text-slate-800">
                  {selectedOK ? `${selectedOK.Unit_Kerja} · ${selectedOK.Departemen}` : '-'}
                </strong>
              </div>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-[#087E8B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                {isBusy ? 'Mengirim...' : 'Kirim Permintaan ke PIC APD'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Ready APD Stock & Ordered OK Reference Table (Especially helpful for Safety Officer) */}
      {isSafetyOfficer && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2 text-slate-900">
              <PackageCheck className="h-4 w-4 text-[#087E8B]" />
              <h3 className="text-sm font-semibold">
                Daftar APD Ready & Nomor OK Pemesanan
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Pantau jenis APD yang tersedia siap dibagikan beserta riwayat Nomor OK pemesanannya.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Kode & Nama APD</th>
                  <th className="px-4 py-3 text-right font-semibold">Stok Ready</th>
                  <th className="px-4 py-3 font-semibold">Dipesan dgn Nomor OK</th>
                  <th className="px-4 py-3 font-semibold">Status Stok</th>
                  <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rekapRows.map((row) => (
                  <tr key={row.kode_apd} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-slate-900">{row.kode_apd}</div>
                      <div className="text-slate-700">
                        {row.nama_product}{' '}
                        <span className="text-slate-400">({row.merk_tipe || '-'})</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {row.stok_akhir} {row.satuan}
                    </td>
                    <td className="px-4 py-3">
                      {row.order_ok_list.length > 0 ? (
                        <div className="space-y-1">
                          {row.order_ok_list.map((o) => (
                            <div key={o.kode_ok} className="text-xs text-slate-800">
                              <span className="font-mono font-semibold text-[#0B1F30]">
                                OK {o.kode_ok}
                              </span>{' '}
                              <span className="text-slate-500">
                                — {o.unit_kerja} (+{o.qty_masuk}
                                {o.no_po ? ` · ${o.no_po}` : ''})
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : row.hiradc_ok_list.length > 0 ? (
                        <div className="text-xs text-slate-500">
                          Stok Awal Migrasi · Unit HIRADC:{' '}
                          <span className="font-mono font-medium text-slate-700">
                            {row.hiradc_ok_list.map((id) => `OK ${id}`).join(', ')}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">Stok Awal Umum</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {row.stok_akhir <= 0 ? (
                        <span className="font-semibold text-red-700">Habis</span>
                      ) : row.status === 'CRITICAL LOW' ? (
                        <span className="font-semibold text-amber-700">Ready (Menipis)</span>
                      ) : (
                        <span className="font-semibold text-emerald-700">Ready</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setKodeAPD(row.kode_apd);
                          if (row.order_ok_list[0]?.kode_ok) {
                            setKodeOK(row.order_ok_list[0].kode_ok);
                          } else if (row.hiradc_ok_list[0]) {
                            setKodeOK(row.hiradc_ok_list[0]);
                          }
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="font-semibold text-[#087E8B] hover:underline"
                      >
                        Minta Stok
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PIC APD Inline Action Panel when processing or rejecting a request */}
      {canProcessProcurement && activeRequest && (
        <form
          onSubmit={handleSubmitPicAction}
          className={`rounded-xl border p-5 ${
            actionMode === 'REJECT'
              ? 'border-red-200 bg-red-50/50'
              : 'border-[#087E8B]/30 bg-[#087E8B]/5'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {actionMode === 'REJECT'
                  ? `Tolak Permintaan ${activeRequest.ID_Permintaan}`
                  : `Proses Pembelian Permintaan ${activeRequest.ID_Permintaan}`}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Pemohon: <strong>{activeRequest.Pemohon_Nama}</strong> · OK{' '}
                <span className="font-mono font-semibold">{activeRequest.Kode_OK}</span> ·{' '}
                <span className="font-mono">{activeRequest.Kode_APD}</span> (
                {activeRequest.Qty_Diminta} unit)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveRequestId(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Tutup
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
            {actionMode === 'PROCESS' && (
              <>
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor PP Pembelian
                  </label>
                  <input
                    type="text"
                    required
                    value={picNoPP}
                    onChange={(e) => setPicNoPP(e.target.value)}
                    placeholder="Contoh: PP-2026-021"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor PO (Opsional jika belum terbit)
                  </label>
                  <input
                    type="text"
                    value={picNoPO}
                    onChange={(e) => setPicNoPO(e.target.value)}
                    placeholder="Contoh: PO-2026-019"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className={actionMode === 'PROCESS' ? 'md:col-span-4' : 'md:col-span-9'}>
              <label className="block text-xs font-semibold text-slate-700">
                {actionMode === 'REJECT'
                  ? 'Alasan Penolakan (Wajib diisi)'
                  : 'Catatan PIC APD / Estimasi Kedatangan'}
              </label>
              <input
                type="text"
                required={actionMode === 'REJECT'}
                value={picCatatan}
                onChange={(e) => setPicCatatan(e.target.value)}
                placeholder={
                  actionMode === 'REJECT'
                    ? 'Contoh: Stok cadangan masih mencukupi di gudang utama'
                    : 'Contoh: Sudah diajukan ke bagian pengadaan, estimasi tiba 5 hari kerja'
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className={actionMode === 'PROCESS' ? 'md:col-span-2' : 'md:col-span-3'}>
              <button
                type="submit"
                disabled={isBusy}
                className={`w-full rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60 whitespace-nowrap ${
                  actionMode === 'REJECT'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#0B1F30] hover:bg-[#13334e]'
                }`}
              >
                {actionMode === 'REJECT' ? 'Konfirmasi Tolak' : 'Simpan Proses Beli'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Requests Queue / Tracking Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#087E8B]" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {canProcessProcurement
                  ? 'Kotak Masuk Permintaan Stok dari Safety Officer'
                  : 'Riwayat & Status Permintaan Stok Anda ke PIC APD'}
              </h3>
              <p className="text-xs text-slate-500">
                {canProcessProcurement
                  ? 'Terima permintaan Safety Officer, catat nomor PP/PO pembelian, lalu lanjutkan ke input Stok Masuk saat barang tiba.'
                  : 'Pantau status verifikasi dan nomor PP/PO pembelian yang diproses oleh PIC APD.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
            {(
              [
                ['ALL', `Semua (${requests.length})`],
                ['MENUNGGU_PIC', `Menunggu (${counts.menunggu})`],
                ['DIPROSES_BELI', `Proses Beli (${counts.diproses})`],
                ['SELESAI_MASUK', `Selesai (${counts.selesai})`],
                ['DITOLAK', `Ditolak (${counts.ditolak})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-3 font-semibold">ID & Tanggal</th>
                <th className="px-4 py-3 font-semibold">Pemohon & Nomor OK</th>
                <th className="px-4 py-3 font-semibold">APD Diminta</th>
                <th className="px-4 py-3 text-right font-semibold">Qty</th>
                <th className="px-4 py-3 font-semibold">Catatan & Progres PP/PO</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                {canProcessProcurement && (
                  <th className="px-4 py-3 text-right font-semibold">Tindakan PIC APD</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td
                    colSpan={canProcessProcurement ? 7 : 6}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Belum ada permintaan stok pada filter status yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => {
                  const apdInfo = apdMap.get(req.Kode_APD);
                  return (
                    <tr key={req.ID_Permintaan} className="align-top hover:bg-slate-50/80">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">
                          {req.ID_Permintaan}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {req.Tanggal_Permintaan} ·{' '}
                          <span
                            className={
                              req.Prioritas === 'MENDESAK'
                                ? 'font-semibold text-red-600'
                                : 'text-slate-500'
                            }
                          >
                            {req.Prioritas === 'MENDESAK' ? 'Mendesak' : 'Rutin'}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          OK <span className="font-mono">{req.Kode_OK}</span> — {req.Unit_Kerja}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Pemohon: {req.Pemohon_Nama} ({req.Departemen})
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-900">
                          {req.Kode_APD}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {apdInfo?.nama || req.Kode_APD}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {req.Qty_Diminta} {apdInfo?.satuan || 'Unit'}
                      </td>

                      <td className="px-4 py-3 max-w-xs">
                        <div className="text-slate-700 leading-relaxed">
                          {req.Catatan_Safety || '—'}
                        </div>
                        {(req.No_PP || req.No_PO) && (
                          <div className="mt-1 font-mono text-[11px] font-semibold text-[#087E8B]">
                            PP: {req.No_PP || '-'} · PO: {req.No_PO || '-'}
                          </div>
                        )}
                        {req.Catatan_PIC && (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            PIC ({req.Diproses_Oleh || 'PIC APD'}): {req.Catatan_PIC}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {renderStatusLabel(req.Status)}
                      </td>

                      {canProcessProcurement && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            {req.Status === 'MENUNGGU_PIC' && (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openProcessBar(req, 'PROCESS')}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#087E8B] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670]"
                                >
                                  <ShoppingCart className="h-3.5 w-3.5" />
                                  Proses Beli
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openProcessBar(req, 'REJECT')}
                                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                                >
                                  Tolak
                                </button>
                              </div>
                            )}

                            {req.Status === 'DIPROSES_BELI' && (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openProcessBar(req, 'PROCESS')}
                                  className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                                >
                                  Edit PP/PO
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onProceedToStokMasuk(req)}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#0B1F30] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#13334e]"
                                >
                                  Input Stok Masuk
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}

                            {req.Status === 'SELESAI_MASUK' && (
                              <span className="text-[11px] text-emerald-700 font-medium">
                                Stok telah diterima
                              </span>
                            )}

                            {req.Status === 'DITOLAK' && (
                              <span className="text-[11px] text-slate-400">Ditutup</span>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
