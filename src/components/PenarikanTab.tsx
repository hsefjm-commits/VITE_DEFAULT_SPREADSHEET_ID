import React, { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  Recycle,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  HseDataset,
  StatusApdLama,
  TransaksiKeluar,
  UserRole,
} from '../types/hse';
import { SearchableOption, SearchableSelect } from './SearchableSelect';

export interface AddPenarikanPesertaInput {
  nik: string;
  nama_peserta: string;
  kode_ok: string;
  departemen: string;
  unit_kerja: string;
  tanggal: string;
  kode_apd: string;
  qty: number;
  status_apd_lama: Exclude<StatusApdLama, 'TIDAK_BERLAKU'>;
  keterangan: string;
  fileFotoLama: File | null;
}

interface PenarikanTabProps {
  userRole: UserRole;
  dataset: HseDataset;
  bulan: string;
  dept: string;
  unit: string;
  ok: string;
  isConnectedDrive: boolean;
  isBusy: boolean;
  onAddPeserta: (input: AddPenarikanPesertaInput, onReset: () => void) => void;
  onDeletePeserta: (row: TransaksiKeluar) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const STATUS_LABELS: Record<Exclude<StatusApdLama, 'TIDAK_BERLAKU'>, string> = {
  DITARIK_DIMUSNAHKAN: 'Ditarik & Dimusnahkan',
  DITARIK_KARANTINA: 'Ditarik & Dikarantina',
  HILANG_TERCATAT: 'Hilang (Berita Acara)',
};

const JENIS_LABELS: Record<string, string> = {
  PENARIKAN_LANGSUNG: 'Penarikan & Pemusnahan',
  TUKAR_RUTIN: 'Tukar Rutin',
  RUSAK: 'Penggantian Rusak',
  BARU: 'Baru',
};

export const PenarikanTab: React.FC<PenarikanTabProps> = ({
  userRole,
  dataset,
  bulan,
  dept,
  unit,
  ok,
  isConnectedDrive,
  isBusy,
  onAddPeserta,
  onDeletePeserta,
  onNotify,
}) => {
  const isSafetyOfficer = userRole === 'SAFETY_OFFICER';
  const today = new Date().toISOString().slice(0, 10);

  const [scopePeriode, setScopePeriode] = useState<'BULAN' | 'SEMUA'>('SEMUA');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const activeMasterOK = useMemo(
    () => dataset.masterOK.filter((o) => o.Status !== 'USANG'),
    [dataset.masterOK]
  );
  const activeMasterAPD = useMemo(
    () => dataset.masterAPD.filter((a) => a.Status !== 'USANG'),
    [dataset.masterAPD]
  );

  // Add Participant Form State
  const [selectedWorkerNik, setSelectedWorkerNik] = useState('');
  const [nik, setNik] = useState('');
  const [namaPeserta, setNamaPeserta] = useState('');
  const [kodeOk, setKodeOk] = useState(activeMasterOK[0]?.Kode_OK || dataset.masterOK[0]?.Kode_OK || '');
  const [tanggal, setTanggal] = useState(today);
  const [kodeApd, setKodeApd] = useState(activeMasterAPD[0]?.Kode_APD || dataset.masterAPD[0]?.Kode_APD || '');
  const [qty, setQty] = useState(1);
  const [statusApdLama, setStatusApdLama] = useState<Exclude<StatusApdLama, 'TIDAK_BERLAKU'>>(
    'DITARIK_DIMUSNAHKAN'
  );
  const [keterangan, setKeterangan] = useState('');
  const [fileFotoLama, setFileFotoLama] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  useEffect(() => {
    if (
      activeMasterOK.length > 0 &&
      (!kodeOk || !activeMasterOK.some((o) => String(o.Kode_OK) === String(kodeOk)))
    ) {
      setKodeOk(activeMasterOK[0].Kode_OK);
    }
    if (
      activeMasterAPD.length > 0 &&
      (!kodeApd || !activeMasterAPD.some((a) => a.Kode_APD === kodeApd))
    ) {
      setKodeApd(activeMasterAPD[0].Kode_APD);
    }
  }, [activeMasterOK, activeMasterAPD, kodeOk, kodeApd]);

  const apdMap = useMemo(
    () => new Map(dataset.masterAPD.map((a) => [a.Kode_APD, a])),
    [dataset.masterAPD]
  );

  const selectedOkRecord = useMemo(
    () => dataset.masterOK.find((o) => String(o.Kode_OK) === String(kodeOk)) || null,
    [dataset.masterOK, kodeOk]
  );

  const okOptions = useMemo<SearchableOption[]>(
    () =>
      activeMasterOK.map((o) => ({
        value: o.Kode_OK,
        code: `OK ${o.Kode_OK}`,
        label: o.Unit_Kerja,
        sublabel: [o.Nama_Pekerjaan, o.PIC_Pengawas ? `PIC: ${o.PIC_Pengawas}` : '']
          .filter(Boolean)
          .join(' · '),
        meta: o.Jumlah_Tenaga ? `${o.Jumlah_Tenaga} org` : undefined,
        searchText: `${o.Kode_OK} ${o.Unit_Kerja} ${o.Departemen} ${o.Nama_Pekerjaan || ''} ${o.Area_Kerja || ''} ${o.PIC_Pengawas || ''}`,
      })),
    [activeMasterOK]
  );

  const apdOptions = useMemo<SearchableOption[]>(
    () =>
      activeMasterAPD.map((a) => ({
        value: a.Kode_APD,
        code: a.Kode_APD,
        label: a.Nama_Product,
        sublabel: [a.Merk_Tipe, a.Ukuran_Tipe_Warna].filter(Boolean).join(' · '),
        meta: a.Satuan,
        group: a.Kategori || 'Lainnya',
        searchText: `${a.Kode_APD} ${a.Nama_Product} ${a.Deskripsi_APD || ''} ${a.Merk_Tipe || ''} ${a.Ukuran_Tipe_Warna || ''} ${a.Kategori || ''}`,
      })),
    [activeMasterAPD]
  );

  const items = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.keluar
      .filter((k) => {
        if (!k.Status_APD_Lama || k.Status_APD_Lama === 'TIDAK_BERLAKU') return false;
        if (scopePeriode === 'BULAN' && !k.Tanggal_Keluar.startsWith(bulan)) return false;
        if (dept !== 'SEMUA' && k.Departemen !== dept) return false;
        if (unit !== 'SEMUA' && k.Unit_Kerja !== unit) return false;
        if (ok !== 'SEMUA' && String(k.Kode_OK) !== String(ok)) return false;
        if (q) {
          const apdName = apdMap.get(k.Kode_APD)?.Nama_Product || '';
          const match =
            k.NIK.toLowerCase().includes(q) ||
            k.Nama_Pekerja.toLowerCase().includes(q) ||
            k.Kode_APD.toLowerCase().includes(q) ||
            apdName.toLowerCase().includes(q) ||
            String(k.Kode_OK).toLowerCase().includes(q) ||
            k.Unit_Kerja.toLowerCase().includes(q) ||
            k.ID_Keluar.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .slice()
      .reverse();
  }, [dataset.keluar, scopePeriode, bulan, dept, unit, ok, searchQuery, apdMap]);

  const summary = useMemo(() => {
    let dimusnahkan = 0;
    let karantina = 0;
    let hilang = 0;
    const distinctParticipants = new Set<string>();
    items.forEach((item) => {
      const qtyItem = Number(item.Qty_Keluar || 0);
      if (item.Status_APD_Lama === 'DITARIK_DIMUSNAHKAN') dimusnahkan += qtyItem;
      else if (item.Status_APD_Lama === 'DITARIK_KARANTINA') karantina += qtyItem;
      else if (item.Status_APD_Lama === 'HILANG_TERCATAT') hilang += qtyItem;
      distinctParticipants.add(`${item.NIK}::${item.Nama_Pekerja}`);
    });
    return {
      DITARIK_DIMUSNAHKAN: dimusnahkan,
      DITARIK_KARANTINA: karantina,
      HILANG_TERCATAT: hilang,
      totalPeserta: items.length,
      distinctParticipants: distinctParticipants.size,
    };
  }, [items]);

  const handleSelectMasterWorker = (workerNik: string) => {
    setSelectedWorkerNik(workerNik);
    if (!workerNik) return;
    const found = dataset.pekerja.find((p) => String(p.NIK) === String(workerNik));
    if (found) {
      setNik(found.NIK);
      setNamaPeserta(found.Nama_Pekerja);
      if (found.Kode_OK) {
        setKodeOk(found.Kode_OK);
      }
    }
  };

  const resetForm = () => {
    setSelectedWorkerNik('');
    setNik('');
    setNamaPeserta('');
    setTanggal(today);
    setQty(1);
    setStatusApdLama('DITARIK_DIMUSNAHKAN');
    setKeterangan('');
    setFileFotoLama(null);
    setFileInputKey((k) => k + 1);
    setShowAddForm(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNik = nik.trim();
    const cleanNama = namaPeserta.trim();

    if (!cleanNik || !cleanNama) {
      onNotify('error', 'NIK dan Nama Peserta wajib diisi.');
      return;
    }
    if (!kodeApd) {
      onNotify('error', 'Pilih jenis APD lama yang ditarik atau dimusnahkan.');
      return;
    }
    if (!qty || qty < 1) {
      onNotify('error', 'Jumlah unit minimal 1.');
      return;
    }

    onAddPeserta(
      {
        nik: cleanNik,
        nama_peserta: cleanNama,
        kode_ok: selectedOkRecord?.Kode_OK || kodeOk || '-',
        departemen: selectedOkRecord?.Departemen || '-',
        unit_kerja: selectedOkRecord?.Unit_Kerja || '-',
        tanggal,
        kode_apd: kodeApd,
        qty: Number(qty),
        status_apd_lama: statusApdLama,
        keterangan: keterangan.trim(),
        fileFotoLama,
      },
      resetForm
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Peserta Tercatat</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary.totalPeserta}{' '}
            <span className="font-sans text-xs font-normal text-slate-500">catatan</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {summary.distinctParticipants} pekerja unik
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Ditarik & Dimusnahkan</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary.DITARIK_DIMUSNAHKAN}{' '}
            <span className="font-sans text-xs font-normal text-slate-500">unit</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Status pemusnahan selesai</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Ditarik & Dikarantina</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {summary.DITARIK_KARANTINA}{' '}
            <span className="font-sans text-xs font-normal text-slate-500">unit</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Menunggu jadwal pemusnahan</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Hilang (Berita Acara)</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-red-600">
            {summary.HILANG_TERCATAT}{' '}
            <span className="font-sans text-xs font-normal text-slate-500">unit</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Tercatat dengan keterangan</div>
        </div>
      </div>

      {/* Main Card: Header + Collapsible Tambah Peserta Form + Table with Hapus Peserta */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-2.5">
            <Recycle className="mt-0.5 h-4 w-4 shrink-0 text-[#087E8B]" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {isSafetyOfficer
                  ? 'Daftar Peserta Penarikan & Pemusnahan APD Lama'
                  : 'Rekapitulasi Peserta Penarikan & Pemusnahan APD Lama (SMK3 6.1.8)'}
              </h3>
              <p className="text-xs text-slate-500">
                Catat peserta penarikan/pemusnahan APD lama atau hapus data peserta yang tidak
                valid agar arsip tetap akurat.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari NIK, nama peserta, APD..."
                className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setScopePeriode('SEMUA')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  scopePeriode === 'SEMUA'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Periode
              </button>
              <button
                type="button"
                onClick={() => setScopePeriode('BULAN')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  scopePeriode === 'BULAN'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bulan {bulan}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                showAddForm
                  ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  : 'bg-[#087E8B] text-white hover:bg-[#066670]'
              }`}
            >
              {showAddForm ? (
                <>
                  <X className="h-3.5 w-3.5" />
                  Tutup Form
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" />
                  Tambah Peserta
                </>
              )}
            </button>
          </div>
        </div>

        {/* Inline Form: Tambah Peserta Penarikan & Pemusnahan */}
        {showAddForm && (
          <form
            onSubmit={handleSubmit}
            className="border-b border-slate-200 bg-slate-50/70 px-5 py-5"
          >
            <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-xs font-semibold text-slate-900">
                  Form Tambah Peserta Penarikan & Pemusnahan APD
                </h4>
                <p className="text-[11px] text-slate-500">
                  Pilih pekerja dari Master Pekerja atau isi NIK dan nama peserta secara manual.
                  Pencatatan ini tidak mengurangi stok APD baru.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Pilih dari Master Pekerja (Opsional)
                </label>
                <select
                  value={selectedWorkerNik}
                  onChange={(e) => handleSelectMasterWorker(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value="">— Input Peserta Manual —</option>
                  {dataset.pekerja.map((p) => (
                    <option key={p.NIK} value={p.NIK}>
                      [{p.NIK}] {p.Nama_Pekerja} — OK {p.Kode_OK}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">NIK Peserta</label>
                <input
                  type="text"
                  required
                  value={nik}
                  onChange={(e) => setNik(e.target.value)}
                  placeholder="Contoh: 100512"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-slate-700">Nama Peserta</label>
                <input
                  type="text"
                  required
                  value={namaPeserta}
                  onChange={(e) => setNamaPeserta(e.target.value)}
                  placeholder="Nama lengkap pekerja / peserta"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-4">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Unit Kerja / Nomor OK
                </label>
                <SearchableSelect
                  value={kodeOk}
                  options={okOptions}
                  onChange={setKodeOk}
                  placeholder="Pilih Kode OK / Unit Kerja..."
                  searchPlaceholder="Cari Kode OK, unit kerja, atau PIC..."
                  ariaLabel="Pilih Unit Kerja / Nomor OK"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Tanggal Penarikan
                </label>
                <input
                  type="date"
                  required
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Jenis APD Lama
                </label>
                <SearchableSelect
                  value={kodeApd}
                  options={apdOptions}
                  onChange={setKodeApd}
                  placeholder="Pilih kode / nama APD..."
                  searchPlaceholder="Cari SKU, nama, merk, ukuran..."
                  showGroupTabs
                  ariaLabel="Pilih Jenis APD Lama"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Qty</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Status Penarikan / Pemusnahan
                </label>
                <select
                  required
                  value={statusApdLama}
                  onChange={(e) =>
                    setStatusApdLama(e.target.value as Exclude<StatusApdLama, 'TIDAK_BERLAKU'>)
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value="DITARIK_DIMUSNAHKAN">Ditarik & Dimusnahkan</option>
                  <option value="DITARIK_KARANTINA">Ditarik & Dikarantina</option>
                  <option value="HILANG_TERCATAT">Hilang (Berita Acara)</option>
                </select>
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Keterangan / No. Berita Acara (Opsional)
                </label>
                <input
                  type="text"
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Contoh: Helm retak / BA Pemusnahan #04"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Foto Bukti APD Lama {isConnectedDrive ? '(Google Drive)' : '(Opsional)'}
                </label>
                <input
                  key={`penarikan-foto-${fileInputKey}`}
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFileFotoLama(e.target.files?.[0] || null)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700 file:mr-2 file:rounded file:border-0 file:bg-slate-100 file:px-2 file:py-1 file:text-xs file:font-medium"
                />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {isBusy ? 'Menyimpan...' : 'Simpan Peserta'}
              </button>
            </div>
          </form>
        )}

        {/* Table of Participants */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-3 font-semibold">ID</th>
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Peserta (NIK / Nama)</th>
                <th className="px-4 py-3 font-semibold">Unit / OK</th>
                <th className="px-4 py-3 font-semibold">APD</th>
                <th className="px-4 py-3 font-semibold">Jenis</th>
                <th className="px-4 py-3 text-right font-semibold">Qty</th>
                <th className="px-4 py-3 font-semibold">Status APD Lama</th>
                <th className="px-4 py-3 font-semibold">Bukti Foto</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center">
                    <div className="text-sm font-medium text-slate-700">
                      Belum ada data peserta penarikan atau pemusnahan APD pada filter ini.
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Klik tombol Tambah Peserta untuk mencatat pekerja yang menyerahkan APD lama
                      untuk ditarik atau dimusnahkan.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(true)}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Tambah Peserta Pertama
                    </button>
                  </td>
                </tr>
              ) : (
                items.map((r) => {
                  const apd = apdMap.get(r.Kode_APD);
                  const statusLabel =
                    r.Status_APD_Lama !== 'TIDAK_BERLAKU'
                      ? STATUS_LABELS[r.Status_APD_Lama]
                      : r.Status_APD_Lama;
                  const statusColorClass =
                    r.Status_APD_Lama === 'HILANG_TERCATAT'
                      ? 'text-red-700'
                      : r.Status_APD_Lama === 'DITARIK_KARANTINA'
                        ? 'text-amber-700'
                        : 'text-slate-900';

                  return (
                    <tr key={r.ID_Keluar} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {r.ID_Keluar}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                        {r.Tanggal_Keluar}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{r.Nama_Pekerja}</div>
                        <div className="font-mono text-[11px] text-slate-500">{r.NIK}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>{r.Unit_Kerja}</div>
                        <div className="text-[11px] text-slate-500">OK: {r.Kode_OK}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-900">{r.Kode_APD}</div>
                        <div className="text-[11px] text-slate-500">
                          {apd?.Nama_Product || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {JENIS_LABELS[r.Jenis_Transaksi] || r.Jenis_Transaksi}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {r.Qty_Keluar}
                      </td>
                      <td className="px-4 py-3">
                        <div className={`font-semibold whitespace-nowrap ${statusColorClass}`}>
                          {statusLabel}
                        </div>
                        {r.Jenis_Transaksi === 'PENARIKAN_LANGSUNG' && r.Override_HIRADC && (
                          <div className="mt-0.5 text-[11px] text-slate-500 max-w-[180px] truncate">
                            {r.Override_HIRADC}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {r.Link_Foto_APD_Lama ? (
                          <a
                            href={r.Link_Foto_APD_Lama}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#087E8B] hover:underline"
                          >
                            Lihat Foto
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDeletePeserta(r)}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
                          title={`Hapus peserta ${r.Nama_Pekerja}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      </td>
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
