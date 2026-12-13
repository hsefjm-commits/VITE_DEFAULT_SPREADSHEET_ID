import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Edit3,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { HseDataset, MasterAPD, MasterOK, StatusReferensi } from '../types/hse';

interface ReferensiTabProps {
  dataset: HseDataset;
  isBusy: boolean;
  onSaveMasterOK: (item: MasterOK, originalKode: string | null, onDone: () => void) => void;
  onDeleteMasterOK: (kodeOk: string) => void;
  onSaveMasterAPD: (item: MasterAPD, originalKode: string | null, onDone: () => void) => void;
  onDeleteMasterAPD: (kodeApd: string) => void;
  onResetReferensi: (scope: 'OK' | 'APD') => void;
  onOpenStokMasuk: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const APD_CATEGORY_PRESETS = [
  'A - Head Protection',
  'B - Eye & Face Protection',
  'C - Respiratory Protection',
  'D - Hearing Protection',
  'E - Hand & Arm Protection',
  'F - Body & Overall Protection',
  'G - Feet & Leg Protection',
  'Lainnya',
];

const EMPTY_OK_FORM: MasterOK = {
  Kode_OK: '',
  Departemen: '',
  Unit_Kerja: '',
  Mapping_Kode_APD_HIRADC: '',
  Nama_Pekerjaan: '',
  Area_Kerja: '',
  Jumlah_Tenaga: undefined,
  PIC_Pengawas: '',
  No_Badge_Pengawas: '',
  Bagian_Pengawas: '',
  Status: 'AKTIF',
  Kode_Pengganti: '',
  Catatan_Status: '',
};

const EMPTY_APD_FORM: MasterAPD = {
  Kode_APD: '',
  Nama_Product: '',
  Merk_Tipe: '',
  Satuan: 'Unit',
  Stok_Awal_Migrasi: 0,
  Stok_Minimum_Alert: 5,
  Kategori: 'A - Head Protection',
  Deskripsi_APD: '',
  Ukuran_Tipe_Warna: '',
  Status: 'AKTIF',
  Kode_Pengganti: '',
  Catatan_Status: '',
};

export const ReferensiTab: React.FC<ReferensiTabProps> = ({
  dataset,
  isBusy,
  onSaveMasterOK,
  onDeleteMasterOK,
  onSaveMasterAPD,
  onDeleteMasterAPD,
  onResetReferensi,
  onOpenStokMasuk,
  onNotify,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'OK' | 'APD'>('OK');

  // Filters
  const [okSearch, setOkSearch] = useState('');
  const [okUnitFilter, setOkUnitFilter] = useState('ALL');
  const [okStatusFilter, setOkStatusFilter] = useState<'ALL' | 'AKTIF' | 'USANG'>('ALL');
  const [apdSearch, setApdSearch] = useState('');
  const [apdCategoryFilter, setApdCategoryFilter] = useState('ALL');
  const [apdStatusFilter, setApdStatusFilter] = useState<'ALL' | 'AKTIF' | 'USANG'>('ALL');

  // OK Modal State
  const [okModalOpen, setOkModalOpen] = useState(false);
  const [okOriginalKode, setOkOriginalKode] = useState<string | null>(null);
  const [okForm, setOkForm] = useState<MasterOK>(EMPTY_OK_FORM);
  const [okTenagaInput, setOkTenagaInput] = useState('');

  // APD Modal State
  const [apdModalOpen, setApdModalOpen] = useState(false);
  const [apdOriginalKode, setApdOriginalKode] = useState<string | null>(null);
  const [apdForm, setApdForm] = useState<MasterAPD>(EMPTY_APD_FORM);

  // Derived collections
  const unitKerjaList = useMemo(
    () => Array.from(new Set(dataset.masterOK.map((o) => o.Unit_Kerja).filter(Boolean))).sort(),
    [dataset.masterOK]
  );

  const apdCategories = useMemo(() => {
    const existing = dataset.masterAPD.map((a) => a.Kategori).filter(Boolean) as string[];
    return Array.from(new Set([...APD_CATEGORY_PRESETS, ...existing]));
  }, [dataset.masterAPD]);

  const activeOkCount = useMemo(
    () => dataset.masterOK.filter((o) => o.Status !== 'USANG').length,
    [dataset.masterOK]
  );
  const obsoleteOkCount = dataset.masterOK.length - activeOkCount;

  const activeApdCount = useMemo(
    () => dataset.masterAPD.filter((a) => a.Status !== 'USANG').length,
    [dataset.masterAPD]
  );
  const obsoleteApdCount = dataset.masterAPD.length - activeApdCount;

  const filteredOK = useMemo(() => {
    const q = okSearch.trim().toLowerCase();
    return dataset.masterOK.filter((o) => {
      const isUsang = o.Status === 'USANG';
      if (okStatusFilter === 'AKTIF' && isUsang) return false;
      if (okStatusFilter === 'USANG' && !isUsang) return false;
      if (okUnitFilter !== 'ALL' && o.Unit_Kerja !== okUnitFilter) return false;
      if (!q) return true;
      return `${o.Kode_OK} ${o.Unit_Kerja} ${o.Departemen} ${o.Nama_Pekerjaan || ''} ${o.Area_Kerja || ''} ${o.PIC_Pengawas || ''} ${o.No_Badge_Pengawas || ''} ${o.Bagian_Pengawas || ''} ${o.Kode_Pengganti || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.masterOK, okSearch, okUnitFilter, okStatusFilter]);

  const filteredAPD = useMemo(() => {
    const q = apdSearch.trim().toLowerCase();
    return dataset.masterAPD.filter((a) => {
      const isUsang = a.Status === 'USANG';
      if (apdStatusFilter === 'AKTIF' && isUsang) return false;
      if (apdStatusFilter === 'USANG' && !isUsang) return false;
      if (apdCategoryFilter !== 'ALL' && (a.Kategori || 'Lainnya') !== apdCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return `${a.Kode_APD} ${a.Nama_Product} ${a.Deskripsi_APD || ''} ${a.Merk_Tipe || ''} ${a.Ukuran_Tipe_Warna || ''} ${a.Kategori || ''} ${a.Kode_Pengganti || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.masterAPD, apdSearch, apdCategoryFilter, apdStatusFilter]);

  const totalTenagaKerja = useMemo(
    () =>
      dataset.masterOK
        .filter((o) => o.Status !== 'USANG')
        .reduce((sum, o) => sum + (Number(o.Jumlah_Tenaga) || 0), 0),
    [dataset.masterOK]
  );

  // OK Modal handlers
  const openCreateOk = () => {
    setOkOriginalKode(null);
    setOkForm({ ...EMPTY_OK_FORM });
    setOkTenagaInput('');
    setOkModalOpen(true);
  };

  const openEditOk = (row: MasterOK) => {
    setOkOriginalKode(row.Kode_OK);
    setOkForm({
      Kode_OK: row.Kode_OK,
      Departemen: row.Departemen || row.Unit_Kerja || '',
      Unit_Kerja: row.Unit_Kerja || '',
      Mapping_Kode_APD_HIRADC: row.Mapping_Kode_APD_HIRADC || '',
      Nama_Pekerjaan: row.Nama_Pekerjaan || '',
      Area_Kerja: row.Area_Kerja || '',
      Jumlah_Tenaga: row.Jumlah_Tenaga,
      PIC_Pengawas: row.PIC_Pengawas || '',
      No_Badge_Pengawas: row.No_Badge_Pengawas || '',
      Bagian_Pengawas: row.Bagian_Pengawas || '',
      Status: row.Status === 'USANG' ? 'USANG' : 'AKTIF',
      Kode_Pengganti: row.Kode_Pengganti || '',
      Catatan_Status: row.Catatan_Status || '',
    });
    setOkTenagaInput(row.Jumlah_Tenaga !== undefined ? String(row.Jumlah_Tenaga) : '');
    setOkModalOpen(true);
  };

  const handleSubmitOk = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKode = okForm.Kode_OK.trim();
    const cleanUnit = okForm.Unit_Kerja.trim();
    if (!cleanKode || !cleanUnit) {
      onNotify('error', 'Kode OK dan Unit Kerja wajib diisi.');
      return;
    }

    const parsedTenaga =
      okTenagaInput.trim() !== '' && !Number.isNaN(Number(okTenagaInput))
        ? Math.max(0, Math.floor(Number(okTenagaInput)))
        : undefined;

    const payload: MasterOK = {
      Kode_OK: cleanKode,
      Unit_Kerja: cleanUnit,
      Departemen: okForm.Departemen.trim() || cleanUnit,
      Mapping_Kode_APD_HIRADC: okForm.Mapping_Kode_APD_HIRADC.trim(),
      Nama_Pekerjaan: okForm.Nama_Pekerjaan?.trim() || '',
      Area_Kerja: okForm.Area_Kerja?.trim() || '',
      Jumlah_Tenaga: parsedTenaga,
      PIC_Pengawas: okForm.PIC_Pengawas?.trim() || '',
      No_Badge_Pengawas: okForm.No_Badge_Pengawas?.trim() || '',
      Bagian_Pengawas: okForm.Bagian_Pengawas?.trim() || '',
      Status: okForm.Status === 'USANG' ? 'USANG' : 'AKTIF',
      Kode_Pengganti: okForm.Kode_Pengganti?.trim() || '',
      Catatan_Status: okForm.Catatan_Status?.trim() || '',
    };

    onSaveMasterOK(payload, okOriginalKode, () => {
      setOkModalOpen(false);
      setOkOriginalKode(null);
    });
  };

  const handleToggleOkStatus = (row: MasterOK) => {
    const nextStatus: StatusReferensi = row.Status === 'USANG' ? 'AKTIF' : 'USANG';
    onSaveMasterOK({ ...row, Status: nextStatus }, row.Kode_OK, () => {});
  };

  // APD Modal handlers
  const openCreateApd = () => {
    setApdOriginalKode(null);
    setApdForm({ ...EMPTY_APD_FORM });
    setApdModalOpen(true);
  };

  const openEditApd = (row: MasterAPD) => {
    setApdOriginalKode(row.Kode_APD);
    setApdForm({
      Kode_APD: row.Kode_APD,
      Nama_Product: row.Nama_Product,
      Merk_Tipe: row.Merk_Tipe || '',
      Satuan: row.Satuan || 'Unit',
      Stok_Awal_Migrasi: Number(row.Stok_Awal_Migrasi || 0),
      Stok_Minimum_Alert: Number(row.Stok_Minimum_Alert || 5),
      Kategori: row.Kategori || 'Lainnya',
      Deskripsi_APD: row.Deskripsi_APD || '',
      Ukuran_Tipe_Warna: row.Ukuran_Tipe_Warna || '',
      Status: row.Status === 'USANG' ? 'USANG' : 'AKTIF',
      Kode_Pengganti: row.Kode_Pengganti || '',
      Catatan_Status: row.Catatan_Status || '',
    });
    setApdModalOpen(true);
  };

  const handleComposeApdProductName = () => {
    const parts = [
      apdForm.Deskripsi_APD?.trim(),
      apdForm.Merk_Tipe?.trim(),
      apdForm.Ukuran_Tipe_Warna?.trim(),
    ].filter(Boolean);
    if (parts.length > 0) {
      setApdForm((prev) => ({ ...prev, Nama_Product: parts.join('_') }));
    }
  };

  const handleSubmitApd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKode = apdForm.Kode_APD.trim();
    const cleanNama = apdForm.Nama_Product.trim();
    if (!cleanKode || !cleanNama) {
      onNotify('error', 'Kode SKU APD dan Nama Produk wajib diisi.');
      return;
    }

    const payload: MasterAPD = {
      Kode_APD: cleanKode,
      Nama_Product: cleanNama,
      Merk_Tipe: apdForm.Merk_Tipe.trim() || '-',
      Satuan: apdForm.Satuan.trim() || 'Unit',
      Stok_Awal_Migrasi: Math.max(0, Number(apdForm.Stok_Awal_Migrasi || 0)),
      Stok_Minimum_Alert: Math.max(0, Number(apdForm.Stok_Minimum_Alert || 0)),
      Kategori: apdForm.Kategori?.trim() || 'Lainnya',
      Deskripsi_APD: apdForm.Deskripsi_APD?.trim() || '',
      Ukuran_Tipe_Warna: apdForm.Ukuran_Tipe_Warna?.trim() || '',
      Status: apdForm.Status === 'USANG' ? 'USANG' : 'AKTIF',
      Kode_Pengganti: apdForm.Kode_Pengganti?.trim() || '',
      Catatan_Status: apdForm.Catatan_Status?.trim() || '',
    };

    onSaveMasterAPD(payload, apdOriginalKode, () => {
      setApdModalOpen(false);
      setApdOriginalKode(null);
    });
  };

  const handleToggleApdStatus = (row: MasterAPD) => {
    const nextStatus: StatusReferensi = row.Status === 'USANG' ? 'AKTIF' : 'USANG';
    onSaveMasterAPD({ ...row, Status: nextStatus }, row.Kode_APD, () => {});
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Referensi Kode OK Aktif</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0B1F30]">
            {activeOkCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {obsoleteOkCount > 0
              ? `${obsoleteOkCount} nomor OK ditandai usang`
              : 'Seluruh Kode OK aktif di dropdown'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Unit Kerja Terdaftar</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#087E8B]">
            {unitKerjaList.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Filter unit kerja otomatis diperbarui
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Tenaga Kerja Aktif</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {new Intl.NumberFormat('id-ID').format(totalTenagaKerja)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Akumulasi seluruh kontrak & pengawas aktif
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Pengkodean SKU APD Aktif</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {activeApdCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {obsoleteApdCount > 0
              ? `${obsoleteApdCount} tipe APD ditandai usang`
              : 'Kategori A–G terhubung ke PP & Distribusi'}
          </div>
        </div>
      </div>

      {/* Main Reference Editor Card */}
      <div className="rounded-xl border border-slate-200 bg-white">
        {/* Card Header & Sub-Tab Switcher */}
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1F30]">
              Kelola & Edit Data Referensi (Kode OK, Unit Kerja, PIC & Kode Barang APD)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Setiap penambahan, perubahan, atau penghapusan data di sini akan{' '}
              <strong className="text-slate-700">otomatis langsung tampil</strong> pada dropdown
              menu Stok Masuk (PP & Riksama), Permintaan Stok, Distribusi, dan Penarikan APD.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveSubTab('OK')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeSubTab === 'OK'
                    ? 'bg-white text-[#0B1F30] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Referensi Kode OK ({dataset.masterOK.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('APD')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeSubTab === 'APD'
                    ? 'bg-white text-[#0B1F30] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Referensi Kode APD ({dataset.masterAPD.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenStokMasuk}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
            >
              Buka Stok Masuk
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* SUB-TAB 1: REFERENSI KODE OK */}
        {activeSubTab === 'OK' && (
          <div>
            {/* Filter & Action Toolbar */}
            <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative min-w-[220px] flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={okSearch}
                    onChange={(e) => setOkSearch(e.target.value)}
                    placeholder="Cari Kode OK, Unit Kerja, Pekerjaan, Area, atau PIC..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <select
                  value={okUnitFilter}
                  onChange={(e) => setOkUnitFilter(e.target.value)}
                  className="max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value="ALL">Semua Unit Kerja ({unitKerjaList.length})</option>
                  {unitKerjaList.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5">
                  {(
                    [
                      ['ALL', 'Semua'],
                      ['AKTIF', 'Aktif'],
                      ['USANG', 'Usang'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setOkStatusFilter(val)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        okStatusFilter === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {filteredOK.length} dari {dataset.masterOK.length} OK
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onResetReferensi('OK')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Standar PDF
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={openCreateOk}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-50 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Kode OK
                </button>
              </div>
            </div>

            {/* Table: Kode OK */}
            <div className="max-h-[580px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Kode OK</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Unit Kerja</th>
                    <th className="px-4 py-2.5 font-semibold">Nama Pekerjaan</th>
                    <th className="px-4 py-2.5 font-semibold">Area Kerja</th>
                    <th className="px-4 py-2.5 font-semibold">PIC Pengawas</th>
                    <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Tenaga
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOK.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                        <div>Tidak ada data Kode OK yang cocok dengan pencarian Anda.</div>
                        <button
                          type="button"
                          onClick={openCreateOk}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#066670]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tambah Kode OK Baru
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredOK.map((o) => {
                      const isUsang = o.Status === 'USANG';
                      return (
                        <tr
                          key={o.Kode_OK}
                          className={
                            isUsang ? 'bg-slate-50/70 text-slate-400' : 'hover:bg-slate-50/80'
                          }
                        >
                          <td
                            className={`px-4 py-2.5 font-mono font-bold whitespace-nowrap ${
                              isUsang ? 'line-through text-slate-400' : 'text-[#0B1F30]'
                            }`}
                          >
                            {o.Kode_OK}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {isUsang ? (
                              <div>
                                <span className="font-semibold text-amber-700">Usang</span>
                                {o.Kode_Pengganti && (
                                  <div className="font-mono text-[10px] text-slate-500">
                                    → OK {o.Kode_Pengganti}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="font-semibold text-emerald-700">Aktif</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <div
                              className={`font-medium ${
                                isUsang ? 'text-slate-500' : 'text-slate-900'
                              }`}
                            >
                              {o.Unit_Kerja}
                            </div>
                            {o.Departemen && o.Departemen !== o.Unit_Kerja && (
                              <div className="text-[11px] text-slate-500">{o.Departemen}</div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700 max-w-xs">
                            {o.Nama_Pekerjaan || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{o.Area_Kerja || '—'}</td>
                          <td className="px-4 py-2.5">
                            <div className="text-slate-800">{o.PIC_Pengawas || '—'}</div>
                            {(o.No_Badge_Pengawas || o.Bagian_Pengawas) && (
                              <div className="font-mono text-[10px] text-slate-500">
                                {[o.No_Badge_Pengawas, o.Bagian_Pengawas]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                            {o.Jumlah_Tenaga !== undefined ? o.Jumlah_Tenaga : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openEditOk(o)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#087E8B] transition-colors hover:border-[#087E8B]/50 hover:bg-[#087E8B]/5 disabled:opacity-50"
                              >
                                <Edit3 className="h-3 w-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleOkStatus(o)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                                  isUsang
                                    ? 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                                    : 'border-amber-200 bg-white text-amber-700 hover:bg-amber-50'
                                }`}
                              >
                                {isUsang ? (
                                  <>
                                    <RotateCcw className="h-3 w-3" />
                                    Aktifkan
                                  </>
                                ) : (
                                  <>
                                    <Archive className="h-3 w-3" />
                                    Usang
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onDeleteMasterOK(o.Kode_OK)}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                                aria-label={`Hapus OK ${o.Kode_OK}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-TAB 2: REFERENSI KODE APD */}
        {activeSubTab === 'APD' && (
          <div>
            {/* Filter & Action Toolbar */}
            <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative min-w-[220px] flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={apdSearch}
                    onChange={(e) => setApdSearch(e.target.value)}
                    placeholder="Cari Kode SKU, Nama Produk, Merk, Ukuran..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <select
                  value={apdCategoryFilter}
                  onChange={(e) => setApdCategoryFilter(e.target.value)}
                  className="max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value="ALL">Semua Kategori ({dataset.masterAPD.length})</option>
                  {apdCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5">
                  {(
                    [
                      ['ALL', 'Semua'],
                      ['AKTIF', 'Aktif'],
                      ['USANG', 'Usang'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setApdStatusFilter(val)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        apdStatusFilter === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {filteredAPD.length} dari {dataset.masterAPD.length} SKU
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onResetReferensi('APD')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Standar PDF
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={openCreateApd}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-50 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Barang APD
                </button>
              </div>
            </div>

            {/* Table: Kode APD */}
            <div className="max-h-[580px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">SKU / Kode APD</th>
                    <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Kategori</th>
                    <th className="px-4 py-2.5 font-semibold">Nama Produk & Deskripsi</th>
                    <th className="px-4 py-2.5 font-semibold">Merk / Tipe</th>
                    <th className="px-4 py-2.5 font-semibold">Ukuran / Warna</th>
                    <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                      Satuan / Min.
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAPD.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                        <div>Tidak ada barang APD yang cocok dengan pencarian Anda.</div>
                        <button
                          type="button"
                          onClick={openCreateApd}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#066670]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tambah Barang APD Baru
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredAPD.map((a) => {
                      const isUsang = a.Status === 'USANG';
                      return (
                        <tr
                          key={a.Kode_APD}
                          className={
                            isUsang ? 'bg-slate-50/70 text-slate-400' : 'hover:bg-slate-50/80'
                          }
                        >
                          <td
                            className={`px-4 py-2.5 font-mono font-bold whitespace-nowrap ${
                              isUsang ? 'line-through text-slate-400' : 'text-[#0B1F30]'
                            }`}
                          >
                            {a.Kode_APD}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {isUsang ? (
                              <div>
                                <span className="font-semibold text-amber-700">Usang</span>
                                {a.Kode_Pengganti && (
                                  <div className="font-mono text-[10px] text-slate-500">
                                    → {a.Kode_Pengganti}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="font-semibold text-emerald-700">Aktif</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                            {a.Kategori || 'Lainnya'}
                          </td>
                          <td className="px-4 py-2.5">
                            <div
                              className={`font-medium ${
                                isUsang ? 'text-slate-500' : 'text-slate-900'
                              }`}
                            >
                              {a.Nama_Product}
                            </div>
                            {a.Deskripsi_APD && (
                              <div className="text-[11px] text-slate-500">{a.Deskripsi_APD}</div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-700">{a.Merk_Tipe || '—'}</td>
                          <td className="px-4 py-2.5 font-mono text-slate-700 whitespace-nowrap">
                            {a.Ukuran_Tipe_Warna || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {a.Satuan} · min {a.Stok_Minimum_Alert}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openEditApd(a)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#087E8B] transition-colors hover:border-[#087E8B]/50 hover:bg-[#087E8B]/5 disabled:opacity-50"
                              >
                                <Edit3 className="h-3 w-3" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleApdStatus(a)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                                  isUsang
                                    ? 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                                    : 'border-amber-200 bg-white text-amber-700 hover:bg-amber-50'
                                }`}
                              >
                                {isUsang ? (
                                  <>
                                    <RotateCcw className="h-3 w-3" />
                                    Aktifkan
                                  </>
                                ) : (
                                  <>
                                    <Archive className="h-3 w-3" />
                                    Usang
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onDeleteMasterAPD(a.Kode_APD)}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                                aria-label={`Hapus ${a.Kode_APD}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: ADD / EDIT KODE OK */}
      {okModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0B1F30]">
                  {okOriginalKode
                    ? `Edit Referensi Kode OK (${okOriginalKode})`
                    : 'Tambah Referensi Kode OK Baru'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Perubahan langsung memperbarui dropdown Kode OK, Unit Kerja, Uraian Pekerjaan,
                  dan info PIC Pengawas di menu Stok Masuk.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOkModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitOk} className="overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kode OK <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={okForm.Kode_OK}
                    onChange={(e) => setOkForm((p) => ({ ...p, Kode_OK: e.target.value }))}
                    placeholder="Contoh: 34, 120, PCS14"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Unit Kerja <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    list="referensi-unit-kerja-list"
                    value={okForm.Unit_Kerja}
                    onChange={(e) => setOkForm((p) => ({ ...p, Unit_Kerja: e.target.value }))}
                    placeholder="Pilih atau ketik Unit Kerja"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                  <datalist id="referensi-unit-kerja-list">
                    {unitKerjaList.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Pekerjaan (Otomatis mengisi Uraian Pekerjaan di Stok Masuk)
                  </label>
                  <input
                    type="text"
                    value={okForm.Nama_Pekerjaan || ''}
                    onChange={(e) =>
                      setOkForm((p) => ({ ...p, Nama_Pekerjaan: e.target.value }))
                    }
                    placeholder="Contoh: Jasa Pemeliharaan Pabrik Area IIIA"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Area Kerja</label>
                  <input
                    type="text"
                    value={okForm.Area_Kerja || ''}
                    onChange={(e) => setOkForm((p) => ({ ...p, Area_Kerja: e.target.value }))}
                    placeholder="Contoh: Pabrik IIIA / Dep. Produksi IIIA"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Jumlah Tenaga Kerja (Orang)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={okTenagaInput}
                    onChange={(e) => setOkTenagaInput(e.target.value)}
                    placeholder="Contoh: 45"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">PIC Pengawas</label>
                  <input
                    type="text"
                    value={okForm.PIC_Pengawas || ''}
                    onChange={(e) => setOkForm((p) => ({ ...p, PIC_Pengawas: e.target.value }))}
                    placeholder="Nama PIC Pengawas"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    No. Badge Pengawas
                  </label>
                  <input
                    type="text"
                    value={okForm.No_Badge_Pengawas || ''}
                    onChange={(e) =>
                      setOkForm((p) => ({ ...p, No_Badge_Pengawas: e.target.value }))
                    }
                    placeholder="Contoh: T525120"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Bagian Pengawas
                  </label>
                  <input
                    type="text"
                    value={okForm.Bagian_Pengawas || ''}
                    onChange={(e) =>
                      setOkForm((p) => ({ ...p, Bagian_Pengawas: e.target.value }))
                    }
                    placeholder="Bagian / Departemen pengawas"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Departemen (Opsional, default sama dengan Unit Kerja)
                  </label>
                  <input
                    type="text"
                    value={okForm.Departemen}
                    onChange={(e) => setOkForm((p) => ({ ...p, Departemen: e.target.value }))}
                    placeholder="Nama Departemen"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Status Nomor OK
                  </label>
                  <select
                    value={okForm.Status || 'AKTIF'}
                    onChange={(e) =>
                      setOkForm((p) => ({ ...p, Status: e.target.value as StatusReferensi }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  >
                    <option value="AKTIF">Aktif (Tampil di Dropdown Stok Masuk)</option>
                    <option value="USANG">Usang / Nonaktif (Disembunyikan dari Input Baru)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor OK Pengganti (Opsional, jika usang/diganti)
                  </label>
                  <input
                    type="text"
                    value={okForm.Kode_Pengganti || ''}
                    onChange={(e) => setOkForm((p) => ({ ...p, Kode_Pengganti: e.target.value }))}
                    placeholder="Contoh: 148 atau PCS30"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Mapping Kode APD HIRADC (Opsional, pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    value={okForm.Mapping_Kode_APD_HIRADC}
                    onChange={(e) =>
                      setOkForm((p) => ({ ...p, Mapping_Kode_APD_HIRADC: e.target.value }))
                    }
                    placeholder="Contoh: APD-PG-OPR-A.2.1, APD-PG-OPR-G.6.1"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setOkModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#066670] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {okOriginalKode ? 'Simpan Perubahan OK' : 'Simpan Kode OK Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT KODE APD */}
      {apdModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0B1F30]">
                  {apdOriginalKode
                    ? `Edit Referensi Barang APD (${apdOriginalKode})`
                    : 'Tambah Referensi Barang APD Baru'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Perubahan langsung memperbarui dropdown barang APD (SKU, nama, merk, ukuran, &
                  kategori) di menu Stok Masuk dan seluruh menu lainnya.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApdModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitApd} className="overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    SKU / Kode APD <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={apdForm.Kode_APD}
                    onChange={(e) => setApdForm((p) => ({ ...p, Kode_APD: e.target.value }))}
                    placeholder="Contoh: APD-PG-OPR-A.2.5"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kategori Perlindungan (A–G)
                  </label>
                  <select
                    value={apdForm.Kategori || 'Lainnya'}
                    onChange={(e) => setApdForm((p) => ({ ...p, Kategori: e.target.value }))}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  >
                    {apdCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Deskripsi APD
                  </label>
                  <input
                    type="text"
                    value={apdForm.Deskripsi_APD || ''}
                    onChange={(e) =>
                      setApdForm((p) => ({ ...p, Deskripsi_APD: e.target.value }))
                    }
                    placeholder="Contoh: Safety Shoes Man For General Used"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Merk / Tipe</label>
                  <input
                    type="text"
                    value={apdForm.Merk_Tipe}
                    onChange={(e) => setApdForm((p) => ({ ...p, Merk_Tipe: e.target.value }))}
                    placeholder="Contoh: CHEETAH 7001 / NSA Front brim"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Ukuran / Tipe / Warna
                  </label>
                  <input
                    type="text"
                    value={apdForm.Ukuran_Tipe_Warna || ''}
                    onChange={(e) =>
                      setApdForm((p) => ({ ...p, Ukuran_Tipe_Warna: e.target.value }))
                    }
                    placeholder="Contoh: UK. 42 / Yellow / Clear"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Satuan</label>
                  <input
                    type="text"
                    value={apdForm.Satuan}
                    onChange={(e) => setApdForm((p) => ({ ...p, Satuan: e.target.value }))}
                    placeholder="Unit / Pasang / Pcs / Set"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Nama Produk (Tampil di Dropdown & Tabel PP){' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleComposeApdProductName}
                      className="text-[11px] font-semibold text-[#087E8B] hover:underline"
                    >
                      Susun otomatis dari Deskripsi + Merk + Ukuran
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={apdForm.Nama_Product}
                    onChange={(e) => setApdForm((p) => ({ ...p, Nama_Product: e.target.value }))}
                    placeholder="Contoh: Safety Shoes Man For General Used_CHEETAH 7001_UK. 42"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Stok Awal Migrasi
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={apdForm.Stok_Awal_Migrasi}
                    onChange={(e) =>
                      setApdForm((p) => ({
                        ...p,
                        Stok_Awal_Migrasi: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Ambang Minimum Alert (Stok Kritis)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={apdForm.Stok_Minimum_Alert}
                    onChange={(e) =>
                      setApdForm((p) => ({
                        ...p,
                        Stok_Minimum_Alert: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Status Kode & Tipe APD
                  </label>
                  <select
                    value={apdForm.Status || 'AKTIF'}
                    onChange={(e) =>
                      setApdForm((p) => ({ ...p, Status: e.target.value as StatusReferensi }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  >
                    <option value="AKTIF">Aktif (Tampil di Dropdown Stok Masuk)</option>
                    <option value="USANG">Usang / Nonaktif (Disembunyikan dari Input Baru)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Kode SKU Pengganti (Opsional, jika usang/diganti)
                  </label>
                  <input
                    type="text"
                    value={apdForm.Kode_Pengganti || ''}
                    onChange={(e) => setApdForm((p) => ({ ...p, Kode_Pengganti: e.target.value }))}
                    placeholder="Contoh: APD-PG-OPR-A.2.5"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setApdModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#066670] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {apdOriginalKode ? 'Simpan Perubahan APD' : 'Simpan Barang APD Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
