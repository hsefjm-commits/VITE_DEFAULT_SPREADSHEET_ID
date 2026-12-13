import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Columns2,
  Download,
  PackageCheck,
  PackageX,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Table2,
} from 'lucide-react';
import { HseDataset, UserRole } from '../types/hse';
import { getMasukKarantinaQty, getMasukReadyQty } from '../utils/hseCalculations';

interface KetersediaanStokTabProps {
  userRole: UserRole;
  dataset: HseDataset;
  onRequestStockForApd: (kodeApd: string) => void;
  onOpenStokMasukForApd: (kodeApd: string) => void;
  onOpenDistribusiTab: () => void;
}

interface LiveStockItem {
  kode_apd: string;
  nama_product: string;
  deskripsi_apd: string;
  merk_tipe: string;
  ukuran_tipe_warna: string;
  kategori: string;
  satuan: string;
  stok_awal: number;
  total_masuk: number;
  masuk_count: number;
  total_karantina: number;
  total_keluar: number;
  keluar_count: number;
  stok_ready: number;
  stok_minimum: number;
  availability: 'READY_AMAN' | 'READY_MENIPIS' | 'KOSONG';
  last_masuk?: { tanggal: string; qty: number; ref: string };
  last_keluar?: { tanggal: string; qty: number; pekerja: string };
}

type AvailabilityViewMode = 'SPLIT' | 'READY' | 'KOSONG' | 'ALL';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const KetersediaanStokTab: React.FC<KetersediaanStokTabProps> = ({
  userRole,
  dataset,
  onRequestStockForApd,
  onOpenStokMasukForApd,
  onOpenDistribusiTab,
}) => {
  const isSafetyOfficer = userRole === 'SAFETY_OFFICER';
  const [viewMode, setViewMode] = useState<AvailabilityViewMode>('SPLIT');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState<'STOCK_DESC' | 'STOCK_ASC' | 'CODE_ASC' | 'MOVEMENT_DESC'>(
    'STOCK_DESC'
  );

  // Automatic live stock computation across ALL Transaksi Masuk & Transaksi Keluar
  const liveItems = useMemo<LiveStockItem[]>(() => {
    const masukAgg = new Map<
      string,
      {
        qtyApproved: number;
        countApproved: number;
        qtyKarantina: number;
        last?: { tanggal: string; qty: number; ref: string };
      }
    >();

    dataset.masuk.forEach((m) => {
      const code = m.Kode_APD;
      if (!code) return;
      const prev = masukAgg.get(code) || {
        qtyApproved: 0,
        countApproved: 0,
        qtyKarantina: 0,
      };
      const readyQty = getMasukReadyQty(m);
      const karantinaQty = getMasukKarantinaQty(m);
      if (readyQty > 0) {
        prev.qtyApproved += readyQty;
        prev.countApproved += 1;
        const latestApprovedDelivery = Array.isArray(m.Riwayat_Kedatangan)
          ? m.Riwayat_Kedatangan.filter((k) => k.lulus_riksama).sort((a, b) =>
              b.tanggal.localeCompare(a.tanggal)
            )[0]
          : undefined;
        const tanggal = String(latestApprovedDelivery?.tanggal || m.Tanggal_Masuk || '');
        if (!prev.last || tanggal >= prev.last.tanggal) {
          prev.last = {
            tanggal,
            qty: latestApprovedDelivery ? latestApprovedDelivery.qty_datang : readyQty,
            ref: m.No_PP || m.No_PO || (m.Kode_OK ? `OK ${m.Kode_OK}` : m.ID_Masuk),
          };
        }
      }
      if (karantinaQty > 0) {
        prev.qtyKarantina += karantinaQty;
      }
      masukAgg.set(code, prev);
    });

    const keluarAgg = new Map<
      string,
      {
        qtyOut: number;
        countOut: number;
        last?: { tanggal: string; qty: number; pekerja: string };
      }
    >();

    dataset.keluar.forEach((k) => {
      if (k.Jenis_Transaksi === 'PENARIKAN_LANGSUNG') return;
      const code = k.Kode_APD;
      if (!code) return;
      const prev = keluarAgg.get(code) || {
        qtyOut: 0,
        countOut: 0,
      };
      const qty = Math.max(0, Number(k.Qty_Keluar || 0));
      prev.qtyOut += qty;
      prev.countOut += 1;
      const tanggal = String(k.Tanggal_Keluar || '');
      if (!prev.last || tanggal >= prev.last.tanggal) {
        prev.last = {
          tanggal,
          qty,
          pekerja: k.Nama_Pekerja || k.Unit_Kerja || k.NIK,
        };
      }
      keluarAgg.set(code, prev);
    });

    return dataset.masterAPD
      .filter((apd) => {
        if (apd.Status !== 'USANG') return true;
        // Keep obsolete item only if it still has physical stock > 0
        const mInfo = masukAgg.get(apd.Kode_APD);
        const kInfo = keluarAgg.get(apd.Kode_APD);
        const bal =
          Number(apd.Stok_Awal_Migrasi || 0) +
          (mInfo?.qtyApproved || 0) -
          (kInfo?.qtyOut || 0);
        return bal > 0;
      })
      .map((apd) => {
        const mInfo = masukAgg.get(apd.Kode_APD);
        const kInfo = keluarAgg.get(apd.Kode_APD);
        const stokAwal = Number(apd.Stok_Awal_Migrasi || 0);
        const totalMasuk = mInfo?.qtyApproved || 0;
        const totalKarantina = mInfo?.qtyKarantina || 0;
        const totalKeluar = kInfo?.qtyOut || 0;
        const stokReady = Math.max(0, stokAwal + totalMasuk - totalKeluar);
        const stokMin = Number(apd.Stok_Minimum_Alert || 5);

        const availability: LiveStockItem['availability'] =
          stokReady <= 0
            ? 'KOSONG'
            : stokReady <= stokMin
              ? 'READY_MENIPIS'
              : 'READY_AMAN';

        return {
          kode_apd: apd.Kode_APD,
          nama_product: apd.Nama_Product,
          deskripsi_apd: apd.Deskripsi_APD || '',
          merk_tipe: apd.Merk_Tipe || '',
          ukuran_tipe_warna: apd.Ukuran_Tipe_Warna || '',
          kategori: apd.Kategori || 'Lainnya',
          satuan: apd.Satuan || 'Unit',
          stok_awal: stokAwal,
          total_masuk: totalMasuk,
          masuk_count: mInfo?.countApproved || 0,
          total_karantina: totalKarantina,
          total_keluar: totalKeluar,
          keluar_count: kInfo?.countOut || 0,
          stok_ready: stokReady,
          stok_minimum: stokMin,
          availability,
          last_masuk: mInfo?.last,
          last_keluar: kInfo?.last,
        };
      });
  }, [dataset.masterAPD, dataset.masuk, dataset.keluar]);

  const categories = useMemo(
    () => Array.from(new Set(liveItems.map((i) => i.kategori).filter(Boolean))).sort(),
    [liveItems]
  );

  // Global summary metrics (unfiltered by search so KPI stays anchored)
  const summary = useMemo(() => {
    return liveItems.reduce(
      (acc, item) => {
        acc.totalItems += 1;
        acc.totalMasuk += item.total_masuk;
        acc.totalMasukTx += item.masuk_count;
        acc.totalKarantina += item.total_karantina;
        acc.totalKeluar += item.total_keluar;
        acc.totalKeluarTx += item.keluar_count;
        acc.totalReadyUnits += item.stok_ready;
        if (item.stok_ready > 0) {
          acc.readyItems += 1;
          if (item.availability === 'READY_MENIPIS') acc.lowReadyItems += 1;
        } else {
          acc.emptyItems += 1;
          if (item.total_karantina > 0) acc.emptyWithKarantina += 1;
        }
        return acc;
      },
      {
        totalItems: 0,
        readyItems: 0,
        lowReadyItems: 0,
        emptyItems: 0,
        emptyWithKarantina: 0,
        totalReadyUnits: 0,
        totalMasuk: 0,
        totalMasukTx: 0,
        totalKarantina: 0,
        totalKeluar: 0,
        totalKeluarTx: 0,
      }
    );
  }, [liveItems]);

  const readinessPct =
    summary.totalItems > 0 ? Math.round((summary.readyItems / summary.totalItems) * 100) : 0;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = liveItems.filter((item) => {
      if (selectedCategory !== 'ALL' && item.kategori !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.kode_apd.toLowerCase().includes(q) ||
        item.nama_product.toLowerCase().includes(q) ||
        item.deskripsi_apd.toLowerCase().includes(q) ||
        item.merk_tipe.toLowerCase().includes(q) ||
        item.ukuran_tipe_warna.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q)
      );
    });

    return matched.slice().sort((a, b) => {
      if (sortBy === 'STOCK_DESC') {
        if (b.stok_ready !== a.stok_ready) return b.stok_ready - a.stok_ready;
        return a.kode_apd.localeCompare(b.kode_apd);
      }
      if (sortBy === 'STOCK_ASC') {
        if (a.stok_ready !== b.stok_ready) return a.stok_ready - b.stok_ready;
        return a.kode_apd.localeCompare(b.kode_apd);
      }
      if (sortBy === 'MOVEMENT_DESC') {
        const moveA = a.total_masuk + a.total_keluar;
        const moveB = b.total_masuk + b.total_keluar;
        if (moveB !== moveA) return moveB - moveA;
        return a.kode_apd.localeCompare(b.kode_apd);
      }
      return a.kode_apd.localeCompare(b.kode_apd);
    });
  }, [liveItems, searchQuery, selectedCategory, sortBy]);

  const readyList = useMemo(
    () => filteredItems.filter((i) => i.stok_ready > 0),
    [filteredItems]
  );

  const emptyList = useMemo(
    () => filteredItems.filter((i) => i.stok_ready <= 0),
    [filteredItems]
  );

  const tableRows = useMemo(() => {
    if (viewMode === 'READY') return readyList;
    if (viewMode === 'KOSONG') return emptyList;
    return filteredItems;
  }, [viewMode, readyList, emptyList, filteredItems]);

  const handleExportCsv = () => {
    const headers = [
      'Kode_APD',
      'Nama_Product',
      'Kategori',
      'Merk_Tipe',
      'Satuan',
      'Stok_Awal',
      'Total_Masuk_Lulus',
      'Total_Keluar',
      'Stok_Ready',
      'Karantina_Riksama',
      'Min_Alert',
      'Status_Ketersediaan',
    ];
    const rows = tableRows.map((item) => [
      item.kode_apd,
      item.nama_product,
      item.kategori,
      item.merk_tipe,
      item.satuan,
      item.stok_awal,
      item.total_masuk,
      item.total_keluar,
      item.stok_ready,
      item.total_karantina,
      item.stok_minimum,
      item.availability === 'KOSONG'
        ? 'TIDAK ADA (KOSONG)'
        : item.availability === 'READY_MENIPIS'
          ? 'READY (MENIPIS)'
          : 'READY',
    ]);
    const csvContent = [headers, ...rows]
      .map((line) => line.map(escapeCsvCell).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Ketersediaan-Stok-APD-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Stok Ready (Signature Dark Navy Hero Card) */}
        <button
          type="button"
          onClick={() => setViewMode((prev) => (prev === 'READY' ? 'SPLIT' : 'READY'))}
          className="flex flex-col justify-between rounded-xl bg-[#0B1F30] p-5 text-left text-white transition-colors hover:bg-[#112d45]"
        >
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-300">
              <span>Stok APD Ready (Tersedia)</span>
              <PackageCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-emerald-400">
                {summary.readyItems}
              </span>
              <span className="text-xs font-medium text-slate-300">
                dari {summary.totalItems} jenis
              </span>
            </div>
            <div className="mt-1.5 text-xs text-slate-300">
              Total{' '}
              <span className="font-mono font-semibold tabular-nums text-white">
                {summary.totalReadyUnits}
              </span>{' '}
              unit siap pakai · {summary.lowReadyItems} menipis
            </div>
          </div>

          <div className="mt-4 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Rasio Ketersediaan Katalog</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-300">
                {readinessPct}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-emerald-400"
                style={{ width: `${readinessPct}%` }}
              />
            </div>
          </div>
        </button>

        {/* Card 2: Stok Tidak Ada / Kosong */}
        <button
          type="button"
          onClick={() => setViewMode((prev) => (prev === 'KOSONG' ? 'SPLIT' : 'KOSONG'))}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-red-300"
        >
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Stok Tidak Ada (Kosong / 0)</span>
              <PackageX className="h-4 w-4 text-red-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-red-600">
                {summary.emptyItems}
              </span>
              <span className="text-xs font-medium text-slate-500">jenis APD</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500">
              {summary.emptyWithKarantina > 0
                ? `${summary.emptyWithKarantina} jenis menunggu lulus Riksama`
                : 'Belum ada stok tersedia di gudang'}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="text-slate-500">Perlu Pengadaan / PP</span>
            <span className="inline-flex items-center gap-1 font-semibold text-red-700">
              Lihat Daftar
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </button>

        {/* Card 3: Akumulasi Data Masuk */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Data Masuk (Lulus Riksama)</span>
              <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-emerald-700">
                +{summary.totalMasuk}
              </span>
              <span className="text-xs font-medium text-slate-500">unit</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500">
              Dari {summary.totalMasukTx} transaksi masuk terverifikasi K3
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="text-slate-500">Menunggu Riksama</span>
            <span className="font-mono font-semibold tabular-nums text-amber-700">
              {summary.totalKarantina} unit
            </span>
          </div>
        </div>

        {/* Card 4: Akumulasi Data Keluar */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Data Keluar (Distribusi)</span>
              <ArrowUpRight className="h-4 w-4 text-[#087E8B]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-[#087E8B]">
                -{summary.totalKeluar}
              </span>
              <span className="text-xs font-medium text-slate-500">unit</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500">
              Dari {summary.totalKeluarTx} kali pembagian APD ke pekerja
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
            <span className="text-slate-500">Rumus Otomatis</span>
            <span className="font-mono font-medium text-slate-700">Awal + Masuk − Keluar</span>
          </div>
        </div>
      </div>

      {/* Control Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Pantauan Ketersediaan Stok Otomatis (Ready vs Tidak Ada)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Saldo diperbarui otomatis setiap kali transaksi Stok Masuk (lulus Riksama) dan
              Distribusi Keluar dicatat.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented View Mode */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode('SPLIT')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'SPLIT'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                Berdampingan
              </button>
              <button
                type="button"
                onClick={() => setViewMode('READY')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'READY'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ready ({readyList.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('KOSONG')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'KOSONG'
                    ? 'bg-white text-red-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tidak Ada ({emptyList.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('ALL')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Semua ({filteredItems.length})
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Unduh CSV
            </button>
          </div>
        </div>

        {/* Search, Category & Sort Row */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode SKU, nama APD, merk, ukuran..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter Kategori APD"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            >
              <option value="ALL">Semua Kategori APD ({categories.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'STOCK_DESC' | 'STOCK_ASC' | 'CODE_ASC' | 'MOVEMENT_DESC'
                )
              }
              aria-label="Urutkan Daftar Stok"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            >
              <option value="STOCK_DESC">Urut: Stok Terbanyak</option>
              <option value="STOCK_ASC">Urut: Stok Terkecil</option>
              <option value="MOVEMENT_DESC">Urut: Pergerakan Terbanyak</option>
              <option value="CODE_ASC">Urut: Kode SKU (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Mode 1: Split Side-by-Side (Stok Ready vs Stok Tidak Ada) */}
      {viewMode === 'SPLIT' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Left Panel: STOK READY */}
          <div className="flex flex-col rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Daftar Stok Ready ({readyList.length} Jenis)
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Barang APD tersedia di gudang dan siap didistribusikan ke pekerja.
                </p>
              </div>
              <div className="text-right">
                <div className="font-mono text-lg font-bold tabular-nums text-emerald-700">
                  {readyList.reduce((sum, i) => sum + i.stok_ready, 0)}
                </div>
                <div className="text-[11px] text-slate-500">total unit ready</div>
              </div>
            </div>

            {readyList.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
                <PackageCheck className="h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Tidak ada item APD ready yang cocok dengan filter.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Catat transaksi Stok Masuk (lulus Riksama) agar barang muncul di daftar ini.
                </p>
              </div>
            ) : (
              <div className="max-h-[680px] divide-y divide-slate-100 overflow-y-auto">
                {readyList.map((item) => {
                  const isLow = item.availability === 'READY_MENIPIS';
                  return (
                    <div
                      key={item.kode_apd}
                      className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="font-mono font-semibold text-slate-700">
                            {item.kode_apd}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{item.kategori}</span>
                          {isLow && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-amber-700">
                                Menipis (Min. {item.stok_minimum})
                              </span>
                            </>
                          )}
                        </div>

                        <div className="mt-1 truncate text-xs font-semibold text-slate-900">
                          {item.nama_product}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                          <span>
                            Awal:{' '}
                            <span className="font-mono tabular-nums text-slate-700">
                              {item.stok_awal}
                            </span>
                          </span>
                          <span>
                            Masuk:{' '}
                            <span className="font-mono font-semibold tabular-nums text-emerald-700">
                              +{item.total_masuk}
                            </span>
                          </span>
                          <span>
                            Keluar:{' '}
                            <span className="font-mono font-semibold tabular-nums text-[#087E8B]">
                              -{item.total_keluar}
                            </span>
                          </span>
                          {item.total_karantina > 0 && (
                            <span className="font-medium text-amber-700">
                              Karantina: {item.total_karantina}
                            </span>
                          )}
                        </div>

                        {(item.last_masuk || item.last_keluar) && (
                          <div className="mt-1 truncate text-[11px] text-slate-400">
                            {item.last_masuk
                              ? `Masuk terakhir ${item.last_masuk.tanggal} (+${item.last_masuk.qty})`
                              : ''}
                            {item.last_masuk && item.last_keluar ? ' · ' : ''}
                            {item.last_keluar
                              ? `Keluar terakhir ${item.last_keluar.tanggal} (-${item.last_keluar.qty})`
                              : ''}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                        <div className="text-right">
                          <div
                            className={`font-mono text-2xl font-bold leading-none tabular-nums ${
                              isLow ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {item.stok_ready}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">{item.satuan}</div>
                        </div>

                        <button
                          type="button"
                          onClick={onOpenDistribusiTab}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          Bagikan
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Panel: STOK TIDAK ADA (KOSONG / 0) */}
          <div className="flex flex-col rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <PackageX className="h-4 w-4 text-red-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Daftar Stok Tidak Ada / Kosong ({emptyList.length} Jenis)
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Item APD bersaldo 0 yang belum memiliki stok ready di gudang.
                </p>
              </div>
              <div className="text-right">
                <div className="font-mono text-lg font-bold tabular-nums text-red-600">
                  {emptyList.length}
                </div>
                <div className="text-[11px] text-slate-500">item kosong</div>
              </div>
            </div>

            {emptyList.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                <p className="mt-2 text-sm font-medium text-slate-800">
                  Semua item APD pada filter ini memiliki stok ready.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Tidak ada barang yang kosong saat ini.
                </p>
              </div>
            ) : (
              <div className="max-h-[680px] divide-y divide-slate-100 overflow-y-auto">
                {emptyList.map((item) => (
                  <div
                    key={item.kode_apd}
                    className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-mono font-semibold text-slate-700">
                          {item.kode_apd}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.kategori}</span>
                        {item.total_karantina > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                              <ShieldAlert className="h-3 w-3" />+{item.total_karantina} Karantina
                            </span>
                          </>
                        )}
                      </div>

                      <div className="mt-1 truncate text-xs font-semibold text-slate-900">
                        {item.nama_product}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                        <span>
                          Masuk:{' '}
                          <span className="font-mono tabular-nums text-slate-700">
                            +{item.total_masuk}
                          </span>
                        </span>
                        <span>
                          Keluar:{' '}
                          <span className="font-mono tabular-nums text-slate-700">
                            -{item.total_keluar}
                          </span>
                        </span>
                        <span>
                          Min. Alert:{' '}
                          <span className="font-mono tabular-nums text-slate-700">
                            {item.stok_minimum} {item.satuan}
                          </span>
                        </span>
                      </div>

                      {item.last_keluar && (
                        <div className="mt-1 truncate text-[11px] text-slate-400">
                          Habis setelah distribusi {item.last_keluar.tanggal} (
                          {item.last_keluar.pekerja})
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                      <div className="text-right">
                        <div className="font-mono text-2xl font-bold leading-none tabular-nums text-red-600">
                          0
                        </div>
                        <div className="mt-0.5 text-[11px] font-medium text-red-600">
                          Tidak Ada
                        </div>
                      </div>

                      {isSafetyOfficer ? (
                        <button
                          type="button"
                          onClick={() => onRequestStockForApd(item.kode_apd)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#087E8B] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] whitespace-nowrap"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Minta Stok
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenStokMasukForApd(item.kode_apd)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#087E8B] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Stok Masuk
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Mode 2/3/4: Detailed Full-Width Ledger Table (READY / KOSONG / ALL) */
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
            <div className="text-xs font-semibold text-slate-800">
              {viewMode === 'READY'
                ? `Tabel Stok APD Ready (${tableRows.length} jenis)`
                : viewMode === 'KOSONG'
                  ? `Tabel Stok APD Tidak Ada / Kosong (${tableRows.length} jenis)`
                  : `Tabel Lengkap Ketersediaan Stok APD (${tableRows.length} jenis)`}
            </div>
            <div className="text-xs text-slate-500">
              Dihitung otomatis dari <span className="font-medium text-slate-700">Stok Awal</span> +{' '}
              <span className="font-medium text-emerald-700">Data Masuk</span> −{' '}
              <span className="font-medium text-[#087E8B]">Data Keluar</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">Kode SKU</th>
                  <th className="px-4 py-3 font-semibold">Nama Barang & Kategori</th>
                  <th className="px-4 py-3 text-right font-semibold">Stok Awal</th>
                  <th className="px-4 py-3 text-right font-semibold">Total Masuk</th>
                  <th className="px-4 py-3 text-right font-semibold">Total Keluar</th>
                  <th className="px-4 py-3 text-right font-semibold">Stok Ready</th>
                  <th className="px-4 py-3 text-right font-semibold">Karantina</th>
                  <th className="px-4 py-3 text-center font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tableRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                      Tidak ada data barang APD yang sesuai dengan filter pencarian.
                    </td>
                  </tr>
                ) : (
                  tableRows.map((item) => (
                    <tr key={item.kode_apd} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {item.kode_apd}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{item.nama_product}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {item.kategori}
                          {item.merk_tipe ? ` · ${item.merk_tipe}` : ''}
                          {item.satuan ? ` · ${item.satuan}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {item.stok_awal}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700">
                        +{item.total_masuk}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#087E8B]">
                        -{item.total_keluar}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono text-sm font-bold tabular-nums ${
                          item.availability === 'KOSONG'
                            ? 'text-red-600'
                            : item.availability === 'READY_MENIPIS'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {item.stok_ready}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700">
                        {item.total_karantina > 0 ? item.total_karantina : '—'}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {item.availability === 'KOSONG' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                            <PackageX className="h-3.5 w-3.5" />
                            Tidak Ada
                          </span>
                        ) : item.availability === 'READY_MENIPIS' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Ready (Menipis)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Ready
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {item.stok_ready > 0 ? (
                          <button
                            type="button"
                            onClick={onOpenDistribusiTab}
                            className="font-semibold text-[#087E8B] hover:underline"
                          >
                            Bagikan
                          </button>
                        ) : isSafetyOfficer ? (
                          <button
                            type="button"
                            onClick={() => onRequestStockForApd(item.kode_apd)}
                            className="font-semibold text-[#087E8B] hover:underline"
                          >
                            Minta Stok
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenStokMasukForApd(item.kode_apd)}
                            className="font-semibold text-[#087E8B] hover:underline"
                          >
                            + Stok Masuk
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
