import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Layers, TrendingUp } from 'lucide-react';
import { HseDataset, RekapCutoffRow } from '../types/hse';
import { getMasukArrivedQty, getMasukOrderedQty, getMasukShortageQty } from '../utils/hseCalculations';

export const APD_CATEGORY_LABELS: Record<string, { short: string; full: string }> = {
  A: { short: 'A · Kepala', full: 'A — Pelindung Kepala (Helm)' },
  B: { short: 'B · Mata', full: 'B — Pelindung Mata & Wajah' },
  C: { short: 'C · Napas', full: 'C — Pelindung Pernapasan' },
  D: { short: 'D · Telinga', full: 'D — Pelindung Pendengaran' },
  E: { short: 'E · Tangan', full: 'E — Pelindung Tangan' },
  F: { short: 'F · Tubuh', full: 'F — Pelindung Tubuh & Harness' },
  G: { short: 'G · Kaki', full: 'G — Pelindung Kaki (Sepatu)' },
};

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function getApdCategoryCode(kodeApd: string, kategoriField?: string): string {
  const fromField = String(kategoriField || '').trim().toUpperCase();
  if (fromField && /^[A-G]\b/.test(fromField)) return fromField[0];
  const fromCode = String(kodeApd || '').trim().toUpperCase();
  if (fromCode && /^[A-G]/.test(fromCode)) return fromCode[0];
  return 'LAIN';
}

interface ErpAnalyticsChartsProps {
  dataset: HseDataset;
  rekapRows: RekapCutoffRow[];
  bulan: string;
  dept: string;
  unit: string;
  ok: string;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  onSelectMonth?: (yyyyMm: string) => void;
}

export const ErpAnalyticsCharts: React.FC<ErpAnalyticsChartsProps> = ({
  dataset,
  rekapRows,
  bulan,
  dept,
  unit,
  ok,
  selectedCategory,
  onSelectCategory,
  onSelectMonth,
}) => {
  const defaultYear = (bulan || new Date().toISOString().slice(0, 7)).slice(0, 4);
  const [selectedYear, setSelectedYear] = useState<string>(defaultYear);
  const [selectedApdCode, setSelectedApdCode] = useState<string>('ALL');
  const [topMetricMode, setTopMetricMode] = useState<'movement' | 'p2b' | 'ready'>('movement');

  // Sync selectedYear when parent bulan year changes
  React.useEffect(() => {
    const yr = (bulan || '').slice(0, 4);
    if (yr && yr.length === 4) {
      setSelectedYear(yr);
    }
  }, [bulan]);

  const apdMap = useMemo(
    () => new Map(dataset.masterAPD.map((a) => [a.Kode_APD, a])),
    [dataset.masterAPD]
  );
  const okMap = useMemo(
    () => new Map(dataset.masterOK.map((o) => [o.Kode_OK, o])),
    [dataset.masterOK]
  );

  const availableYears = useMemo(() => {
    const yrs = new Set<string>([defaultYear, String(new Date().getFullYear())]);
    dataset.masuk.forEach((m) => {
      const y = String(m.Tanggal_Masuk || '').slice(0, 4);
      if (/^\d{4}$/.test(y)) yrs.add(y);
    });
    dataset.keluar.forEach((k) => {
      const y = String(k.Tanggal_Keluar || '').slice(0, 4);
      if (/^\d{4}$/.test(y)) yrs.add(y);
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [dataset.masuk, dataset.keluar, defaultYear]);

  const apdDropdownOptions = useMemo(() => {
    return dataset.masterAPD
      .filter((a) => {
        if (selectedCategory === 'ALL') return true;
        return getApdCategoryCode(a.Kode_APD, a.Kategori) === selectedCategory;
      })
      .sort((a, b) => a.Kode_APD.localeCompare(b.Kode_APD));
  }, [dataset.masterAPD, selectedCategory]);

  // Reset specific APD if category changes and APD doesn't match
  React.useEffect(() => {
    if (selectedApdCode !== 'ALL') {
      const found = apdDropdownOptions.some((a) => a.Kode_APD === selectedApdCode);
      if (!found) setSelectedApdCode('ALL');
    }
  }, [apdDropdownOptions, selectedApdCode]);

  const matchesScope = (
    kodeApd: string,
    kodeOk?: string,
    txDept?: string,
    txUnit?: string
  ): boolean => {
    if (selectedApdCode !== 'ALL' && kodeApd !== selectedApdCode) return false;
    if (selectedCategory !== 'ALL') {
      const apd = apdMap.get(kodeApd);
      if (getApdCategoryCode(kodeApd, apd?.Kategori) !== selectedCategory) return false;
    }
    const okMeta = kodeOk ? okMap.get(kodeOk) : undefined;
    const effDept = txDept || okMeta?.Departemen || '';
    const effUnit = txUnit || okMeta?.Unit_Kerja || '';
    if (dept && dept !== 'SEMUA' && effDept !== dept) return false;
    if (unit && unit !== 'SEMUA' && effUnit !== unit) return false;
    if (ok && ok !== 'SEMUA' && kodeOk !== ok) return false;
    return true;
  };

  // Monthly 12-month data: Dipesan P2B, Stok Masuk (Lulus/Datang), Stok Keluar, Kekurangan P2B
  const monthlyData = useMemo(() => {
    const buckets = MONTH_LABELS.map((label, idx) => ({
      monthIdx: idx + 1,
      yyyyMm: `${selectedYear}-${String(idx + 1).padStart(2, '0')}`,
      bulan: label,
      dipesanP2b: 0,
      stokMasuk: 0,
      stokKeluar: 0,
      kekuranganP2b: 0,
    }));

    dataset.masuk.forEach((m) => {
      const tgl = String(m.Tanggal_Masuk || '');
      if (!tgl.startsWith(`${selectedYear}-`)) return;
      if (!matchesScope(m.Kode_APD, m.Kode_OK, m.Departemen, m.Unit_Kerja)) return;
      const monthNum = parseInt(tgl.slice(5, 7), 10);
      if (monthNum < 1 || monthNum > 12) return;
      const b = buckets[monthNum - 1];
      b.dipesanP2b += getMasukOrderedQty(m);
      b.stokMasuk += getMasukArrivedQty(m);
      b.kekuranganP2b += getMasukShortageQty(m);
    });

    dataset.keluar.forEach((k) => {
      if (k.Jenis_Transaksi === 'PENARIKAN_LANGSUNG') return;
      const tgl = String(k.Tanggal_Keluar || '');
      if (!tgl.startsWith(`${selectedYear}-`)) return;
      if (!matchesScope(k.Kode_APD, k.Kode_OK, k.Departemen, k.Unit_Kerja)) return;
      const monthNum = parseInt(tgl.slice(5, 7), 10);
      if (monthNum < 1 || monthNum > 12) return;
      const b = buckets[monthNum - 1];
      b.stokKeluar += Number(k.Qty_Keluar) || 0;
    });

    return buckets;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset.masuk, dataset.keluar, selectedYear, selectedCategory, selectedApdCode, dept, unit, ok, apdMap, okMap]);

  const annualTotals = useMemo(
    () =>
      monthlyData.reduce(
        (acc, m) => ({
          dipesan: acc.dipesan + m.dipesanP2b,
          masuk: acc.masuk + m.stokMasuk,
          keluar: acc.keluar + m.stokKeluar,
          kurang: acc.kurang + m.kekuranganP2b,
        }),
        { dipesan: 0, masuk: 0, keluar: 0, kurang: 0 }
      ),
    [monthlyData]
  );

  // Per-Category A–G breakdown (Ready, Masuk, Keluar, Dipesan P2B, Kekurangan P2B)
  const categoryData = useMemo(() => {
    const order = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const map = new Map(
      order.map((cat) => [
        cat,
        {
          code: cat,
          label: APD_CATEGORY_LABELS[cat].short,
          fullName: APD_CATEGORY_LABELS[cat].full,
          stokReady: 0,
          masuk: 0,
          keluar: 0,
          dipesanP2b: 0,
          kurangP2b: 0,
          itemCount: 0,
        },
      ])
    );

    rekapRows.forEach((r) => {
      const apd = apdMap.get(r.kode_apd);
      const cat = getApdCategoryCode(r.kode_apd, apd?.Kategori);
      const entry = map.get(cat);
      if (!entry) return;
      entry.stokReady += Math.max(0, r.stok_akhir);
      entry.masuk += r.masuk_1_31;
      entry.keluar += r.keluar_1_31;
      entry.itemCount += 1;
    });

    dataset.masuk.forEach((m) => {
      const tgl = String(m.Tanggal_Masuk || '');
      if (selectedYear && !tgl.startsWith(`${selectedYear}-`)) return;
      const okMeta = m.Kode_OK ? okMap.get(m.Kode_OK) : undefined;
      const effDept = m.Departemen || okMeta?.Departemen || '';
      const effUnit = m.Unit_Kerja || okMeta?.Unit_Kerja || '';
      if (dept && dept !== 'SEMUA' && effDept !== dept) return;
      if (unit && unit !== 'SEMUA' && effUnit !== unit) return;
      if (ok && ok !== 'SEMUA' && m.Kode_OK !== ok) return;

      const apd = apdMap.get(m.Kode_APD);
      const cat = getApdCategoryCode(m.Kode_APD, apd?.Kategori);
      const entry = map.get(cat);
      if (!entry) return;
      entry.dipesanP2b += getMasukOrderedQty(m);
      entry.kurangP2b += getMasukShortageQty(m);
    });

    return order.map((cat) => map.get(cat)!);
  }, [rekapRows, dataset.masuk, selectedYear, dept, unit, ok, apdMap, okMap]);

  // Top 6 specific APD items for detailed visibility
  const topApdList = useMemo(() => {
    const p2bOrderedByApd = new Map<string, { ordered: number; shortage: number }>();
    dataset.masuk.forEach((m) => {
      if (!String(m.Tanggal_Masuk || '').startsWith(`${selectedYear}-`)) return;
      if (!matchesScope(m.Kode_APD, m.Kode_OK, m.Departemen, m.Unit_Kerja)) return;
      const cur = p2bOrderedByApd.get(m.Kode_APD) || { ordered: 0, shortage: 0 };
      cur.ordered += getMasukOrderedQty(m);
      cur.shortage += getMasukShortageQty(m);
      p2bOrderedByApd.set(m.Kode_APD, cur);
    });

    const rows = rekapRows
      .filter((r) => {
        if (selectedCategory === 'ALL') return true;
        const apd = apdMap.get(r.kode_apd);
        return getApdCategoryCode(r.kode_apd, apd?.Kategori) === selectedCategory;
      })
      .map((r) => {
        const p2b = p2bOrderedByApd.get(r.kode_apd) || { ordered: 0, shortage: 0 };
        return {
          kode_apd: r.kode_apd,
          nama: r.nama_product,
          satuan: r.satuan,
          ready: Math.max(0, r.stok_akhir),
          masuk: r.masuk_1_31,
          keluar: r.keluar_1_31,
          movement: r.masuk_1_31 + r.keluar_1_31,
          dipesanP2b: p2b.ordered,
          kurangP2b: p2b.shortage,
        };
      });

    rows.sort((a, b) => {
      if (topMetricMode === 'p2b') return b.dipesanP2b - a.dipesanP2b || b.kurangP2b - a.kurangP2b;
      if (topMetricMode === 'ready') return b.ready - a.ready;
      return b.movement - a.movement || b.ready - a.ready;
    });

    const top = rows.slice(0, 6);
    const maxVal = Math.max(
      1,
      ...top.map((item) =>
        topMetricMode === 'p2b'
          ? item.dipesanP2b
          : topMetricMode === 'ready'
            ? item.ready
            : item.movement
      )
    );
    return { items: top, maxVal };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rekapRows, dataset.masuk, selectedYear, selectedCategory, selectedApdCode, topMetricMode, dept, unit, ok, apdMap, okMap]);

  return (
    <div className="space-y-5">
      {/* Analytics Filter & Year Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B1F30] text-white">
            <TrendingUp className="h-4.5 w-4.5 text-[#38B6C4]" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#0B1F30]">
              Analitik ERP: Grafik Bulanan Masuk, Keluar & Pemesanan P2B
            </h2>
            <p className="text-xs text-slate-500">
              Visualisasi pergerakan 12 bulan & rincian per kategori jenis APD (A–G) secara real-time
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Tahun Grafik"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-slate-800 focus:border-[#087E8B] focus:outline-none"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                Tahun {yr}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Kategori APD"
            value={selectedCategory}
            onChange={(e) => onSelectCategory(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-[#087E8B] focus:outline-none"
          >
            <option value="ALL">Semua Kategori APD (A–G)</option>
            {Object.entries(APD_CATEGORY_LABELS).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.full}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Jenis Barang APD"
            value={selectedApdCode}
            onChange={(e) => setSelectedApdCode(e.target.value)}
            className="max-w-[220px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-[#087E8B] focus:outline-none"
          >
            <option value="ALL">Semua Jenis Barang ({apdDropdownOptions.length})</option>
            {apdDropdownOptions.map((a) => (
              <option key={a.Kode_APD} value={a.Kode_APD}>
                {a.Kode_APD} — {a.Nama_Product}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 2-Column Interactive Chart Row */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Chart 1: Monthly Movement & P2B Order Trend (7 cols) */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Pergerakan Stok & Pemesanan P2B per Bulan ({selectedYear})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Perbandingan jumlah dipesan P2B, barang masuk, distribusi keluar, dan kekurangan
                parsial
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <div className="text-[11px] text-slate-400">Dipesan P2B</div>
                <div className="font-mono font-bold tabular-nums text-[#0B1F30]">
                  {annualTotals.dipesan}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Stok Masuk</div>
                <div className="font-mono font-bold tabular-nums text-emerald-700">
                  +{annualTotals.masuk}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Stok Keluar</div>
                <div className="font-mono font-bold tabular-nums text-[#087E8B]">
                  -{annualTotals.keluar}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Kurang P2B</div>
                <div className="font-mono font-bold tabular-nums text-amber-700">
                  {annualTotals.kurang}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={monthlyData}
                margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                onClick={(state) => {
                  const idx = Number(state?.activeTooltipIndex);
                  if (onSelectMonth && Number.isInteger(idx) && monthlyData[idx]?.yyyyMm) {
                    onSelectMonth(monthlyData[idx].yyyyMm);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="bulan"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 6px 20px rgba(15, 23, 42, 0.08)',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                  iconType="square"
                />
                <Bar
                  dataKey="dipesanP2b"
                  name="Dipesan P2B"
                  fill="#0B1F30"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="stokMasuk"
                  name="Stok Masuk"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="stokKeluar"
                  name="Stok Keluar"
                  fill="#087E8B"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={20}
                />
                <Line
                  type="monotone"
                  dataKey="kekuranganP2b"
                  name="Kekurangan P2B"
                  stroke="#F59E0B"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#F59E0B', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          {onSelectMonth && (
            <div className="mt-2 text-[11px] text-slate-400">
              Tip: Klik batang bulan pada grafik untuk langsung mengganti periode cut-off dashboard.
            </div>
          )}
        </div>

        {/* Chart 2: Per-Category APD A-G Breakdown (5 cols) */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Layers className="h-4 w-4 text-[#087E8B]" />
                Rincian Stok & Arus per Kategori APD (A–G)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Klik kategori untuk memfilter kartu stok di bawah
              </p>
            </div>
            {selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => onSelectCategory('ALL')}
                className="text-xs font-semibold text-[#087E8B] hover:underline whitespace-nowrap"
              >
                Reset Filter ({selectedCategory})
              </button>
            )}
          </div>

          <div className="mt-4 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                onClick={(state) => {
                  const idx = Number(state?.activeTooltipIndex);
                  const row = Number.isInteger(idx) ? categoryData[idx] : undefined;
                  if (row?.code) {
                    onSelectCategory(selectedCategory === row.code ? 'ALL' : row.code);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={82}
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(8, 126, 139, 0.06)' }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 6px 20px rgba(15, 23, 42, 0.08)',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                  iconType="square"
                />
                <Bar
                  dataKey="stokReady"
                  name="Stok Ready"
                  fill="#0B1F30"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
                <Bar
                  dataKey="masuk"
                  name="Masuk Bln"
                  fill="#10B981"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
                <Bar
                  dataKey="keluar"
                  name="Keluar Bln"
                  fill="#087E8B"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
                <Bar
                  dataKey="kurangP2b"
                  name="Kurang P2B"
                  fill="#F59E0B"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            Mencakup 7 kategori standar APD: A (Kepala) s.d. G (Kaki).
          </div>
        </div>
      </div>

      {/* Compact Top-6 Individual APD Detail Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#087E8B]" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Sorotan Detail per Jenis Barang APD ({selectedCategory === 'ALL' ? 'Semua Kategori' : APD_CATEGORY_LABELS[selectedCategory]?.short || selectedCategory})
              </h3>
              <p className="text-xs text-slate-500">
                Peringkat 6 item APD teratas berdasarkan pergerakan, pemesanan P2B, atau ketersediaan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['movement', 'Pergerakan Aktif'],
                ['p2b', 'Pemesanan P2B'],
                ['ready', 'Stok Ready'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTopMetricMode(mode)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  topMetricMode === mode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {topApdList.items.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Belum ada data barang APD pada filter yang dipilih.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {topApdList.items.map((item) => {
              const primaryVal =
                topMetricMode === 'p2b'
                  ? item.dipesanP2b
                  : topMetricMode === 'ready'
                    ? item.ready
                    : item.movement;
              const pct = Math.min(100, Math.round((primaryVal / topApdList.maxVal) * 100));

              return (
                <div
                  key={item.kode_apd}
                  className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-semibold text-[#087E8B]">
                        {item.kode_apd}
                      </div>
                      <div className="truncate text-xs font-semibold text-slate-900" title={item.nama}>
                        {item.nama}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-base font-bold tabular-nums text-[#0B1F30]">
                        {primaryVal}
                      </div>
                      <div className="text-[10px] text-slate-500">{item.satuan}</div>
                    </div>
                  </div>

                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${
                        topMetricMode === 'p2b'
                          ? 'bg-[#0B1F30]'
                          : topMetricMode === 'ready'
                            ? 'bg-emerald-600'
                            : 'bg-[#087E8B]'
                      }`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span>
                      Ready:{' '}
                      <strong className="font-mono tabular-nums text-slate-900">{item.ready}</strong>
                    </span>
                    <span>
                      Masuk:{' '}
                      <strong className="font-mono tabular-nums text-emerald-700">+{item.masuk}</strong>
                    </span>
                    <span>
                      Keluar:{' '}
                      <strong className="font-mono tabular-nums text-[#087E8B]">-{item.keluar}</strong>
                    </span>
                    {item.kurangP2b > 0 && (
                      <span className="font-semibold text-amber-700">
                        Kurang: <strong className="font-mono tabular-nums">{item.kurangP2b}</strong>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
