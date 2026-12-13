import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  Building2,
  Edit3,
  Package,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { MasterAPD, MasterOK, StatusReferensi } from '../types/hse';

interface ReferenceDirectoryModalProps {
  open: boolean;
  initialTab?: 'OK' | 'APD';
  masterOK: MasterOK[];
  masterAPD: MasterAPD[];
  isBusy?: boolean;
  onClose: () => void;
  onSelectOk?: (okRow: MasterOK) => void;
  onSelectApd?: (apdRow: MasterAPD) => void;
  onSaveOk?: (item: MasterOK, originalKode: string | null, onDone: () => void) => void;
  onDeleteOk?: (kodeOk: string) => void;
  onSaveApd?: (item: MasterAPD, originalKode: string | null, onDone: () => void) => void;
  onDeleteApd?: (kodeApd: string) => void;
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

const EMPTY_OK: MasterOK = {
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

const EMPTY_APD: MasterAPD = {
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

export const ReferenceDirectoryModal: React.FC<ReferenceDirectoryModalProps> = ({
  open,
  initialTab = 'OK',
  masterOK,
  masterAPD,
  isBusy = false,
  onClose,
  onSelectOk,
  onSelectApd,
  onSaveOk,
  onDeleteOk,
  onSaveApd,
  onDeleteApd,
}) => {
  const [tab, setTab] = useState<'OK' | 'APD'>(initialTab);
  const [query, setQuery] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AKTIF' | 'USANG'>('ALL');

  // Inline Create / Edit / Replace Number panel state
  const [okEditorOpen, setOkEditorOpen] = useState(false);
  const [okOriginalKode, setOkOriginalKode] = useState<string | null>(null);
  const [okForm, setOkForm] = useState<MasterOK>(EMPTY_OK);
  const [okTenagaInput, setOkTenagaInput] = useState('');

  const [apdEditorOpen, setApdEditorOpen] = useState(false);
  const [apdOriginalKode, setApdOriginalKode] = useState<string | null>(null);
  const [apdForm, setApdForm] = useState<MasterAPD>(EMPTY_APD);

  const canEditOk = Boolean(onSaveOk);
  const canEditApd = Boolean(onSaveApd);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setQuery('');
      setOkEditorOpen(false);
      setApdEditorOpen(false);
    }
  }, [open, initialTab]);

  const unitList = useMemo(
    () => Array.from(new Set(masterOK.map((o) => o.Unit_Kerja).filter(Boolean))).sort(),
    [masterOK]
  );

  const categoryList = useMemo(() => {
    const existing = masterAPD.map((a) => a.Kategori).filter(Boolean) as string[];
    return Array.from(new Set([...APD_CATEGORY_PRESETS, ...existing]));
  }, [masterAPD]);

  const activeOkCount = useMemo(
    () => masterOK.filter((o) => o.Status !== 'USANG').length,
    [masterOK]
  );
  const obsoleteOkCount = masterOK.length - activeOkCount;

  const activeApdCount = useMemo(
    () => masterAPD.filter((a) => a.Status !== 'USANG').length,
    [masterAPD]
  );
  const obsoleteApdCount = masterAPD.length - activeApdCount;

  const filteredOK = useMemo(() => {
    const q = query.trim().toLowerCase();
    return masterOK.filter((o) => {
      const isUsang = o.Status === 'USANG';
      if (statusFilter === 'AKTIF' && isUsang) return false;
      if (statusFilter === 'USANG' && !isUsang) return false;
      if (selectedUnit !== 'ALL' && o.Unit_Kerja !== selectedUnit) return false;
      if (!q) return true;
      return (
        o.Kode_OK.toLowerCase().includes(q) ||
        o.Unit_Kerja.toLowerCase().includes(q) ||
        (o.Nama_Pekerjaan || '').toLowerCase().includes(q) ||
        (o.Area_Kerja || '').toLowerCase().includes(q) ||
        (o.PIC_Pengawas || '').toLowerCase().includes(q) ||
        (o.No_Badge_Pengawas || '').toLowerCase().includes(q) ||
        (o.Kode_Pengganti || '').toLowerCase().includes(q)
      );
    });
  }, [masterOK, query, selectedUnit, statusFilter]);

  const filteredAPD = useMemo(() => {
    const q = query.trim().toLowerCase();
    return masterAPD.filter((a) => {
      const isUsang = a.Status === 'USANG';
      if (statusFilter === 'AKTIF' && isUsang) return false;
      if (statusFilter === 'USANG' && !isUsang) return false;
      if (selectedCategory !== 'ALL' && (a.Kategori || 'Lainnya') !== selectedCategory) return false;
      if (!q) return true;
      return (
        a.Kode_APD.toLowerCase().includes(q) ||
        a.Nama_Product.toLowerCase().includes(q) ||
        a.Merk_Tipe.toLowerCase().includes(q) ||
        (a.Deskripsi_APD || '').toLowerCase().includes(q) ||
        (a.Ukuran_Tipe_Warna || '').toLowerCase().includes(q) ||
        (a.Kategori || '').toLowerCase().includes(q) ||
        (a.Kode_Pengganti || '').toLowerCase().includes(q)
      );
    });
  }, [masterAPD, query, selectedCategory, statusFilter]);

  const totalWorkersFiltered = useMemo(
    () =>
      filteredOK
        .filter((o) => o.Status !== 'USANG')
        .reduce((sum, o) => sum + (Number(o.Jumlah_Tenaga) || 0), 0),
    [filteredOK]
  );

  // OK inline editor actions
  const openCreateOk = () => {
    setOkOriginalKode(null);
    setOkForm({ ...EMPTY_OK });
    setOkTenagaInput('');
    setOkEditorOpen(true);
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
    setOkEditorOpen(true);
  };

  const handleSubmitOk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveOk) return;
    const cleanKode = okForm.Kode_OK.trim();
    const cleanUnit = okForm.Unit_Kerja.trim();
    if (!cleanKode || !cleanUnit) return;

    const parsedTenaga =
      okTenagaInput.trim() !== '' && !Number.isNaN(Number(okTenagaInput))
        ? Math.max(0, Math.floor(Number(okTenagaInput)))
        : undefined;

    onSaveOk(
      {
        ...okForm,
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
      },
      okOriginalKode,
      () => {
        setOkEditorOpen(false);
        setOkOriginalKode(null);
      }
    );
  };

  const handleToggleOkStatus = (row: MasterOK) => {
    if (!onSaveOk) return;
    const nextStatus: StatusReferensi = row.Status === 'USANG' ? 'AKTIF' : 'USANG';
    onSaveOk(
      {
        ...row,
        Status: nextStatus,
      },
      row.Kode_OK,
      () => {}
    );
  };

  // APD inline editor actions
  const openCreateApd = () => {
    setApdOriginalKode(null);
    setApdForm({ ...EMPTY_APD });
    setApdEditorOpen(true);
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
    setApdEditorOpen(true);
  };

  const handleComposeApdName = () => {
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
    if (!onSaveApd) return;
    const cleanKode = apdForm.Kode_APD.trim();
    const cleanNama = apdForm.Nama_Product.trim();
    if (!cleanKode || !cleanNama) return;

    onSaveApd(
      {
        ...apdForm,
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
      },
      apdOriginalKode,
      () => {
        setApdEditorOpen(false);
        setApdOriginalKode(null);
      }
    );
  };

  const handleToggleApdStatus = (row: MasterAPD) => {
    if (!onSaveApd) return;
    const nextStatus: StatusReferensi = row.Status === 'USANG' ? 'AKTIF' : 'USANG';
    onSaveApd(
      {
        ...row,
        Status: nextStatus,
      },
      row.Kode_APD,
      () => {}
    );
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-[#0B1F30] px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#FBBF24]" />
            <div>
              <h3 className="font-display text-sm font-bold">
                Referensi Kode OK & Referensi Kode & Tipe APD
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-300">
                {activeOkCount} Kode OK aktif
                {obsoleteOkCount > 0 ? ` (${obsoleteOkCount} usang)` : ''} · {activeApdCount} SKU
                APD aktif{obsoleteApdCount > 0 ? ` (${obsoleteApdCount} usang)` : ''} — perubahan
                langsung berlaku di Stok Masuk
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Tutup referensi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs, Filters & Add Controls */}
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-6 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => {
                  setTab('OK');
                  setQuery('');
                  setApdEditorOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'OK'
                    ? 'bg-white text-[#0B1F30] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Referensi Kode OK ({masterOK.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('APD');
                  setQuery('');
                  setOkEditorOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === 'APD'
                    ? 'bg-white text-[#0B1F30] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                Referensi Kode & Tipe APD ({masterAPD.length})
              </button>
            </div>

            {tab === 'OK' && canEditOk && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => (okEditorOpen ? setOkEditorOpen(false) : openCreateOk())}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  okEditorOpen
                    ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    : 'bg-[#087E8B] text-white hover:bg-[#066670]'
                }`}
              >
                {okEditorOpen ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    Tutup Form
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Kode OK
                  </>
                )}
              </button>
            )}

            {tab === 'APD' && canEditApd && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => (apdEditorOpen ? setApdEditorOpen(false) : openCreateApd())}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  apdEditorOpen
                    ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    : 'bg-[#087E8B] text-white hover:bg-[#066670]'
                }`}
              >
                {apdEditorOpen ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    Tutup Form
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Kode & Tipe APD
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[210px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  tab === 'OK'
                    ? 'Cari Kode OK, PIC, Unit Kerja, Pekerjaan, Pengganti...'
                    : 'Cari Kode SKU, Tipe, Nama APD, Merk, Ukuran...'
                }
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            {tab === 'OK' ? (
              <select
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                className="max-w-[230px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              >
                <option value="ALL">Semua Unit Kerja ({unitList.length})</option>
                {unitList.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="max-w-[230px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              >
                <option value="ALL">Semua Kategori (A–G)</option>
                {categoryList.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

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
                  onClick={() => setStatusFilter(val)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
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
        </div>

        {/* INLINE FORM: TAMBAH / EDIT / GANTI NOMOR OK */}
        {tab === 'OK' && okEditorOpen && canEditOk && (
          <form
            onSubmit={handleSubmitOk}
            className="border-b border-slate-200 bg-slate-50/90 px-6 py-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#0B1F30]">
                  {okOriginalKode
                    ? `Edit / Ganti Nomor Kode OK (${okOriginalKode})`
                    : 'Tambah Data Referensi Kode OK Baru'}
                </h4>
                <p className="text-[11px] text-slate-500">
                  Ubah Nomor OK langsung untuk pergantian nomor, atau ubah status menjadi{' '}
                  <strong>Usang</strong> agar otomatis tidak muncul di dropdown input aktif.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOkEditorOpen(false)}
                className="text-slate-400 hover:text-slate-700"
                aria-label="Tutup form OK"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Nomor / Kode OK <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={okForm.Kode_OK}
                  onChange={(e) => setOkForm((p) => ({ ...p, Kode_OK: e.target.value }))}
                  placeholder="Mis. 34 / PCS14"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Unit Kerja <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  list="modal-ok-unit-list"
                  value={okForm.Unit_Kerja}
                  onChange={(e) => setOkForm((p) => ({ ...p, Unit_Kerja: e.target.value }))}
                  placeholder="Nama Unit Kerja"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
                <datalist id="modal-ok-unit-list">
                  {unitList.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </div>

              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Nama Pekerjaan
                </label>
                <input
                  type="text"
                  value={okForm.Nama_Pekerjaan || ''}
                  onChange={(e) => setOkForm((p) => ({ ...p, Nama_Pekerjaan: e.target.value }))}
                  placeholder="Uraian pekerjaan otomatis"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700">Area Kerja</label>
                <input
                  type="text"
                  value={okForm.Area_Kerja || ''}
                  onChange={(e) => setOkForm((p) => ({ ...p, Area_Kerja: e.target.value }))}
                  placeholder="Lokasi / Pabrik"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700">
                  PIC Pengawas
                </label>
                <input
                  type="text"
                  value={okForm.PIC_Pengawas || ''}
                  onChange={(e) => setOkForm((p) => ({ ...p, PIC_Pengawas: e.target.value }))}
                  placeholder="Nama PIC Pengawas"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700">No. Badge</label>
                <input
                  type="text"
                  value={okForm.No_Badge_Pengawas || ''}
                  onChange={(e) =>
                    setOkForm((p) => ({ ...p, No_Badge_Pengawas: e.target.value }))
                  }
                  placeholder="Mis. T525120"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-1">
                <label className="block text-[11px] font-semibold text-slate-700">Tenaga</label>
                <input
                  type="number"
                  min={0}
                  value={okTenagaInput}
                  onChange={(e) => setOkTenagaInput(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700">Status OK</label>
                <select
                  value={okForm.Status || 'AKTIF'}
                  onChange={(e) =>
                    setOkForm((p) => ({ ...p, Status: e.target.value as StatusReferensi }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value="AKTIF">Aktif (Dipakai)</option>
                  <option value="USANG">Usang / Nonaktif</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700">
                  OK Pengganti (Jika Usang)
                </label>
                <input
                  type="text"
                  value={okForm.Kode_Pengganti || ''}
                  onChange={(e) => setOkForm((p) => ({ ...p, Kode_Pengganti: e.target.value }))}
                  placeholder="Mis. OK Baru"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="flex items-end justify-end gap-2 md:col-span-2">
                <button
                  type="button"
                  onClick={() => setOkEditorOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#087E8B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan
                </button>
              </div>
            </div>
          </form>
        )}

        {/* INLINE FORM: TAMBAH / EDIT / GANTI KODE & TIPE APD */}
        {tab === 'APD' && apdEditorOpen && canEditApd && (
          <form
            onSubmit={handleSubmitApd}
            className="border-b border-slate-200 bg-slate-50/90 px-6 py-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#0B1F30]">
                  {apdOriginalKode
                    ? `Edit / Ganti Kode & Tipe APD (${apdOriginalKode})`
                    : 'Tambah Data Referensi Kode & Tipe APD Baru'}
                </h4>
                <p className="text-[11px] text-slate-500">
                  Ubah Kode SKU, Tipe, Merk, atau Ukuran secara langsung, atau tandai{' '}
                  <strong>Usang</strong> jika tipe APD sudah tidak digunakan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApdEditorOpen(false)}
                className="text-slate-400 hover:text-slate-700"
                aria-label="Tutup form APD"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Kode SKU APD <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={apdForm.Kode_APD}
                  onChange={(e) => setApdForm((p) => ({ ...p, Kode_APD: e.target.value }))}
                  placeholder="APD-PG-OPR-A.2.5"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Kategori (A–G)
                </label>
                <select
                  value={apdForm.Kategori || 'Lainnya'}
                  onChange={(e) => setApdForm((p) => ({ ...p, Kategori: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                >
                  {categoryList.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Deskripsi / Jenis APD
                </label>
                <input
                  type="text"
                  value={apdForm.Deskripsi_APD || ''}
                  onChange={(e) => setApdForm((p) => ({ ...p, Deskripsi_APD: e.target.value }))}
                  placeholder="Mis. Helmet / Safety Shoes"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Merk / Tipe
                </label>
                <input
                  type="text"
                  value={apdForm.Merk_Tipe}
                  onChange={(e) => setApdForm((p) => ({ ...p, Merk_Tipe: e.target.value }))}
                  placeholder="Mis. NSA Front brim / CHEETAH 7001"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Ukuran / Warna
                </label>
                <input
                  type="text"
                  value={apdForm.Ukuran_Tipe_Warna || ''}
                  onChange={(e) =>
                    setApdForm((p) => ({ ...p, Ukuran_Tipe_Warna: e.target.value }))
                  }
                  placeholder="UK. 42 / Yellow"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-4">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold text-slate-700">
                    Name Product <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleComposeApdName}
                    className="text-[10px] font-semibold text-[#087E8B] hover:underline"
                  >
                    Susun otomatis
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={apdForm.Nama_Product}
                  onChange={(e) => setApdForm((p) => ({ ...p, Nama_Product: e.target.value }))}
                  placeholder="Deskripsi_Merk_Ukuran"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-1">
                <label className="block text-[11px] font-semibold text-slate-700">Satuan</label>
                <input
                  type="text"
                  value={apdForm.Satuan}
                  onChange={(e) => setApdForm((p) => ({ ...p, Satuan: e.target.value }))}
                  placeholder="Unit"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700">Status APD</label>
                <select
                  value={apdForm.Status || 'AKTIF'}
                  onChange={(e) =>
                    setApdForm((p) => ({ ...p, Status: e.target.value as StatusReferensi }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value="AKTIF">Aktif (Dipakai)</option>
                  <option value="USANG">Usang / Nonaktif</option>
                </select>
              </div>

              <div className="md:col-span-1">
                <label className="block text-[11px] font-semibold text-slate-700">Pengganti</label>
                <input
                  type="text"
                  value={apdForm.Kode_Pengganti || ''}
                  onChange={(e) => setApdForm((p) => ({ ...p, Kode_Pengganti: e.target.value }))}
                  placeholder="SKU"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="flex items-end justify-end gap-2 md:col-span-2">
                <button
                  type="button"
                  onClick={() => setApdEditorOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#087E8B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Scrollable Table Body */}
        <div className="flex-1 overflow-auto">
          {tab === 'OK' ? (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] font-bold uppercase text-slate-700">
                <tr className="border-b border-slate-200">
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Kode OK</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Status</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Unit Kerja</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Nama Pekerjaan</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Area & PIC Pengawas</th>
                  <th className="px-3.5 py-2.5 text-right whitespace-nowrap">Tenaga</th>
                  <th className="px-3.5 py-2.5 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOK.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada referensi Kode OK yang sesuai filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredOK.map((o) => {
                    const isUsang = o.Status === 'USANG';
                    return (
                      <tr
                        key={o.Kode_OK}
                        className={isUsang ? 'bg-slate-50/70 text-slate-400' : 'hover:bg-slate-50'}
                      >
                        <td
                          className={`px-3.5 py-2.5 font-mono font-bold whitespace-nowrap ${
                            isUsang ? 'line-through text-slate-400' : 'text-[#0B1F30]'
                          }`}
                        >
                          {o.Kode_OK}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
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
                        <td
                          className={`px-3.5 py-2.5 font-medium ${
                            isUsang ? 'text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {o.Unit_Kerja}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">{o.Nama_Pekerjaan || '—'}</td>
                        <td className="px-3.5 py-2.5 text-slate-600">
                          <div className="font-medium text-slate-800">{o.PIC_Pengawas || '—'}</div>
                          <div className="text-[10px] text-slate-400">
                            {[o.Area_Kerja || o.Departemen, o.No_Badge_Pengawas]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                          {o.Jumlah_Tenaga ?? '—'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {onSelectOk && !isUsang && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectOk(o);
                                  onClose();
                                }}
                                className="rounded border border-[#087E8B] px-2 py-1 text-[11px] font-semibold text-[#087E8B] transition-colors hover:bg-[#087E8B] hover:text-white"
                              >
                                Pakai OK
                              </button>
                            )}
                            {canEditOk && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openEditOk(o)}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] disabled:opacity-50"
                                  title="Edit atau ganti nomor OK"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleOkStatus(o)}
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                                    isUsang
                                      ? 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                                      : 'border-amber-200 bg-white text-amber-700 hover:bg-amber-50'
                                  }`}
                                  title={
                                    isUsang
                                      ? 'Aktifkan kembali Nomor OK ini'
                                      : 'Tandai Nomor OK ini sebagai Usang'
                                  }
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
                                {onDeleteOk && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => onDeleteOk(o.Kode_OK)}
                                    className="rounded border border-red-200 bg-white p-1 text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                                    title={`Hapus permanen OK ${o.Kode_OK}`}
                                    aria-label={`Hapus OK ${o.Kode_OK}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] font-bold uppercase text-slate-700">
                <tr className="border-b border-slate-200">
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Kode SKU</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Status</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Kategori</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Deskripsi & Name Product</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Merk / Tipe / Ukuran</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Satuan</th>
                  <th className="px-3.5 py-2.5 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAPD.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Tidak ada referensi Kode & Tipe APD yang sesuai filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredAPD.map((a) => {
                    const isUsang = a.Status === 'USANG';
                    return (
                      <tr
                        key={a.Kode_APD}
                        className={isUsang ? 'bg-slate-50/70 text-slate-400' : 'hover:bg-slate-50'}
                      >
                        <td
                          className={`px-3.5 py-2.5 font-mono font-bold whitespace-nowrap ${
                            isUsang ? 'line-through text-slate-400' : 'text-[#0B1F30]'
                          }`}
                        >
                          {a.Kode_APD}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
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
                        <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">
                          {a.Kategori || '—'}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div
                            className={`font-medium ${
                              isUsang ? 'text-slate-500' : 'text-slate-900'
                            }`}
                          >
                            {a.Nama_Product}
                          </div>
                          {a.Deskripsi_APD && (
                            <div className="text-[10px] text-slate-400">{a.Deskripsi_APD}</div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700 whitespace-nowrap">
                          <div>{a.Merk_Tipe}</div>
                          {a.Ukuran_Tipe_Warna && (
                            <div className="font-mono text-[10px] text-slate-400">
                              {a.Ukuran_Tipe_Warna}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 whitespace-nowrap">
                          {a.Satuan}
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {onSelectApd && !isUsang && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectApd(a);
                                  onClose();
                                }}
                                className="rounded border border-[#087E8B] px-2 py-1 text-[11px] font-semibold text-[#087E8B] transition-colors hover:bg-[#087E8B] hover:text-white"
                              >
                                + ke PP
                              </button>
                            )}
                            {canEditApd && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openEditApd(a)}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] disabled:opacity-50"
                                  title="Edit atau ganti kode & tipe APD"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleApdStatus(a)}
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                                    isUsang
                                      ? 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                                      : 'border-amber-200 bg-white text-amber-700 hover:bg-amber-50'
                                  }`}
                                  title={
                                    isUsang
                                      ? 'Aktifkan kembali APD ini'
                                      : 'Tandai tipe APD ini sebagai Usang'
                                  }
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
                                {onDeleteApd && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => onDeleteApd(a.Kode_APD)}
                                    className="rounded border border-red-200 bg-white p-1 text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                                    title={`Hapus permanen ${a.Kode_APD}`}
                                    aria-label={`Hapus ${a.Kode_APD}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3 text-xs text-slate-600">
          {tab === 'OK' ? (
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#087E8B]" />
              Menampilkan <strong className="font-mono">{filteredOK.length}</strong> Kode OK · Total{' '}
              <strong className="font-mono">{totalWorkersFiltered}</strong> tenaga kerja aktif
            </span>
          ) : (
            <span>
              Menampilkan <strong className="font-mono">{filteredAPD.length}</strong> dari{' '}
              <strong className="font-mono">{masterAPD.length}</strong> SKU barang APD
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
