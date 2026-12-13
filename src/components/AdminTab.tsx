import React, { useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Monitor,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import {
  getRoleLabel,
  HseDataset,
  KuotaScope,
  MasterAPD,
  MasterOK,
  MasterPekerja,
  UserRole,
} from '../types/hse';
import {
  compressCatalogImageFile,
  resolveApdVisualMeta,
} from '../utils/apdCatalogImages';
import { SearchableOption, SearchableSelect } from './SearchableSelect';

interface AdminTabProps {
  dataset: HseDataset;
  catalogImages: Record<string, string>;
  currentUsername: string;
  isBusy: boolean;
  onSaveKuota: (scope: KuotaScope, scopeId: string, tahun: number, kuota: number) => void;
  onAddMasterAPD: (apd: MasterAPD, onReset: () => void, customImageDataUrl?: string | null) => void;
  onUpdateApdImage: (kodeApd: string, imageDataUrl: string | null) => void;
  onOpenTvLobby: () => void;
  onAddMasterOK: (ok: MasterOK, onReset: () => void) => void;
  onAddMasterPekerja: (pekerja: MasterPekerja, onReset: () => void) => void;
  onCreateAccount: (
    input: { username: string; password: string; nama: string; role: UserRole },
    onReset: () => void
  ) => void;
  onResetAccountPassword: (username: string, newPassword: string, onDone: () => void) => void;
  onToggleAccountActive: (username: string) => void;
  onDeleteAccount: (username: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminTab: React.FC<AdminTabProps> = ({
  dataset,
  catalogImages,
  currentUsername,
  isBusy,
  onSaveKuota,
  onAddMasterAPD,
  onUpdateApdImage,
  onOpenTvLobby,
  onAddMasterOK,
  onAddMasterPekerja,
  onCreateAccount,
  onResetAccountPassword,
  onToggleAccountActive,
  onDeleteAccount,
  onNotify,
}) => {
  const currentYear = new Date().getFullYear();

  // IT Account management state
  const [accUsername, setAccUsername] = useState('');
  const [accNama, setAccNama] = useState('');
  const [accPassword, setAccPassword] = useState('');
  const [accRole, setAccRole] = useState<UserRole>('PIC_APD');
  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [maskedRows, setMaskedRows] = useState<Record<string, boolean>>({});

  const toggleMaskRow = (username: string) => {
    setMaskedRows((prev) => ({ ...prev, [username]: !prev[username] }));
  };

  // Quota form
  const [scope, setScope] = useState<KuotaScope>('GLOBAL');
  const [scopeId, setScopeId] = useState('ALL');
  const [tahun, setTahun] = useState(currentYear);
  const [kuota, setKuota] = useState(1);

  // Master data sub-selector
  const [masterSection, setMasterSection] = useState<'APD' | 'OK' | 'PEKERJA'>('APD');

  // Add APD state
  const [apdKode, setApdKode] = useState('');
  const [apdNama, setApdNama] = useState('');
  const [apdMerk, setApdMerk] = useState('');
  const [apdSatuan, setApdSatuan] = useState('Unit');
  const [apdAwal, setApdAwal] = useState(0);
  const [apdMin, setApdMin] = useState(5);
  const [apdNewImagePreview, setApdNewImagePreview] = useState<string | null>(null);
  const [newImgInputKey, setNewImgInputKey] = useState(0);
  const replaceImgInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceTargetKode, setReplaceTargetKode] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  // Add OK state
  const [okKode, setOkKode] = useState('');
  const [okDept, setOkDept] = useState('');
  const [okUnit, setOkUnit] = useState('');
  const [okHiradc, setOkHiradc] = useState('');

  // Add Pekerja state
  const [pekNik, setPekNik] = useState('');
  const [pekBadge, setPekBadge] = useState('');
  const [pekNikKtp, setPekNikKtp] = useState('');
  const [pekNama, setPekNama] = useState('');
  const [pekJabatan, setPekJabatan] = useState('');
  const [pekOk, setPekOk] = useState(dataset.masterOK[0]?.Kode_OK || '');
  const [pekHakApd, setPekHakApd] = useState('');

  // Master table search states
  const [apdTableSearch, setApdTableSearch] = useState('');
  const [apdCategoryFilter, setApdCategoryFilter] = useState('ALL');
  const [okTableSearch, setOkTableSearch] = useState('');

  const apdCategories = useMemo(
    () =>
      Array.from(
        new Set(dataset.masterAPD.map((a) => a.Kategori).filter(Boolean) as string[])
      ),
    [dataset.masterAPD]
  );

  const filteredMasterApd = useMemo(() => {
    const q = apdTableSearch.trim().toLowerCase();
    return dataset.masterAPD.filter((a) => {
      if (apdCategoryFilter !== 'ALL' && (a.Kategori || 'Lainnya') !== apdCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return `${a.Kode_APD} ${a.Nama_Product} ${a.Deskripsi_APD || ''} ${a.Merk_Tipe} ${a.Ukuran_Tipe_Warna || ''} ${a.Kategori || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [dataset.masterAPD, apdTableSearch, apdCategoryFilter]);

  const filteredMasterOk = useMemo(() => {
    const q = okTableSearch.trim().toLowerCase();
    if (!q) return dataset.masterOK;
    return dataset.masterOK.filter((o) =>
      `${o.Kode_OK} ${o.Unit_Kerja} ${o.Departemen} ${o.Nama_Pekerjaan || ''} ${o.Area_Kerja || ''} ${o.PIC_Pengawas || ''} ${o.No_Badge_Pengawas || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [dataset.masterOK, okTableSearch]);

  const okOptions = useMemo<SearchableOption[]>(
    () =>
      dataset.masterOK.map((o) => ({
        value: o.Kode_OK,
        code: `OK ${o.Kode_OK}`,
        label: o.Unit_Kerja,
        sublabel: [o.Nama_Pekerjaan, o.PIC_Pengawas ? `PIC: ${o.PIC_Pengawas}` : '']
          .filter(Boolean)
          .join(' · '),
        meta: o.Jumlah_Tenaga ? `${o.Jumlah_Tenaga} org` : undefined,
        searchText: `${o.Kode_OK} ${o.Unit_Kerja} ${o.Departemen} ${o.Nama_Pekerjaan || ''} ${o.Area_Kerja || ''} ${o.PIC_Pengawas || ''}`,
      })),
    [dataset.masterOK]
  );

  const handleCreateAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateAccount(
      {
        username: accUsername.trim(),
        password: accPassword,
        nama: accNama.trim(),
        role: accRole,
      },
      () => {
        setAccUsername('');
        setAccNama('');
        setAccPassword('');
        setAccRole('PIC_APD');
      }
    );
  };

  const handleResetPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !resetPasswordVal.trim()) return;
    onResetAccountPassword(resetTarget, resetPasswordVal, () => {
      setResetTarget(null);
      setResetPasswordVal('');
    });
  };

  const handleSaveQuotaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKuota(scope, scopeId.trim() || 'ALL', Number(tahun), Number(kuota));
  };

  const handleNewApdImageSelect = async (file: File | null) => {
    if (!file) {
      setApdNewImagePreview(null);
      return;
    }
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Pilih berkas gambar (JPG, PNG, atau WEBP).');
      return;
    }
    setIsProcessingImage(true);
    try {
      const compressed = await compressCatalogImageFile(file);
      setApdNewImagePreview(compressed);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleReplaceRowImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    const targetKode = replaceTargetKode;
    e.target.value = '';
    if (!file || !targetKode) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Pilih berkas gambar (JPG, PNG, atau WEBP).');
      return;
    }
    setIsProcessingImage(true);
    try {
      const compressed = await compressCatalogImageFile(file);
      onUpdateApdImage(targetKode, compressed);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      setIsProcessingImage(false);
      setReplaceTargetKode(null);
    }
  };

  const handleAddApdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddMasterAPD(
      {
        Kode_APD: apdKode.trim(),
        Nama_Product: apdNama.trim(),
        Merk_Tipe: apdMerk.trim(),
        Satuan: apdSatuan.trim() || 'Unit',
        Stok_Awal_Migrasi: Number(apdAwal),
        Stok_Minimum_Alert: Number(apdMin),
      },
      () => {
        setApdKode('');
        setApdNama('');
        setApdMerk('');
        setApdSatuan('Unit');
        setApdAwal(0);
        setApdMin(5);
        setApdNewImagePreview(null);
        setNewImgInputKey((k) => k + 1);
      },
      apdNewImagePreview
    );
  };

  const handleAddOkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddMasterOK(
      {
        Kode_OK: okKode.trim(),
        Departemen: okDept.trim(),
        Unit_Kerja: okUnit.trim(),
        Mapping_Kode_APD_HIRADC: okHiradc.trim(),
      },
      () => {
        setOkKode('');
        setOkDept('');
        setOkUnit('');
        setOkHiradc('');
      }
    );
  };

  const handleAddPekerjaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const okRow = dataset.masterOK.find((o) => String(o.Kode_OK) === String(pekOk));
    onAddMasterPekerja(
      {
        NIK: pekNik.trim() || pekBadge.trim(),
        No_Badge: pekBadge.trim(),
        NIK_KTP: pekNikKtp.trim(),
        Nama_Pekerja: pekNama.trim(),
        Jabatan: pekJabatan.trim(),
        Departemen: okRow?.Departemen || '',
        Unit_Kerja: okRow?.Unit_Kerja || '',
        Kode_OK: pekOk,
        Hak_APD: pekHakApd.trim(),
      },
      () => {
        setPekNik('');
        setPekBadge('');
        setPekNikKtp('');
        setPekNama('');
        setPekJabatan('');
        setPekHakApd('');
      }
    );
  };

  return (
    <div className="space-y-6">
      {/* Admin K3 Login Account Management */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 text-slate-900">
          <UserPlus className="h-4 w-4 text-[#087E8B]" />
          <h2 className="text-base font-semibold">
            Manajemen Akun Login — Username & Password (Admin K3)
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Buat, ubah password, atau nonaktifkan akun login untuk Safety Officer, PIC APD, dan Admin
          K3. Daftar akun otomatis disimpan dan disinkronkan ke tab Master_Akun di Google Sheets.
        </p>

        <form
          onSubmit={handleCreateAccountSubmit}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
        >
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Username</label>
            <input
              type="text"
              required
              value={accUsername}
              onChange={(e) => setAccUsername(e.target.value)}
              placeholder="pic.posko1"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">Nama Lengkap</label>
            <input
              type="text"
              required
              value={accNama}
              onChange={(e) => setAccNama(e.target.value)}
              placeholder="Joko Samudro"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">Password</label>
            <input
              type="password"
              required
              minLength={4}
              value={accPassword}
              onChange={(e) => setAccPassword(e.target.value)}
              placeholder="Minimal 4 karakter"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Peran</label>
            <select
              value={accRole}
              onChange={(e) => setAccRole(e.target.value as UserRole)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            >
              <option value="SAFETY_OFFICER">Safety Officer</option>
              <option value="PIC_APD">PIC APD</option>
              <option value="ADMIN_IT_K3">Admin K3</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#087E8B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Akun
            </button>
          </div>
        </form>

        {/* Inline password reset bar */}
        {resetTarget && (
          <form
            onSubmit={handleResetPasswordSubmit}
            className="mt-4 flex flex-wrap items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3"
          >
            <KeyRound className="h-4 w-4 text-amber-700 shrink-0" />
            <span className="text-xs font-semibold text-amber-900">
              Ubah password untuk <span className="font-mono">{resetTarget}</span>:
            </span>
            <input
              type="password"
              required
              minLength={4}
              value={resetPasswordVal}
              onChange={(e) => setResetPasswordVal(e.target.value)}
              placeholder="Password baru (min. 4 karakter)"
              className="w-56 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isBusy}
              className="rounded-lg bg-[#0B293C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#133d57] whitespace-nowrap"
            >
              Simpan Password
            </button>
            <button
              type="button"
              onClick={() => {
                setResetTarget(null);
                setResetPasswordVal('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Batal
            </button>
          </form>
        )}

        {/* Managed Accounts Table */}
        <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3.5 py-2.5 font-semibold">Username</th>
                <th className="px-3.5 py-2.5 font-semibold">Password</th>
                <th className="px-3.5 py-2.5 font-semibold">Nama Lengkap</th>
                <th className="px-3.5 py-2.5 font-semibold">Peran</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
                <th className="px-3.5 py-2.5 font-semibold">Diatur Oleh</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dataset.accounts.map((acc) => {
                const isSelf = acc.Username.toLowerCase() === currentUsername.toLowerCase();
                const isMasked = Boolean(maskedRows[acc.Username]);
                return (
                  <tr key={acc.Username} className="hover:bg-slate-50/80">
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {acc.Username}
                      {isSelf ? ' (Anda)' : ''}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      {acc.Password_Plain ? (
                        <div className="inline-flex items-center gap-1.5 font-mono text-slate-800">
                          <span>
                            {isMasked
                              ? '•'.repeat(Math.max(6, acc.Password_Plain.length))
                              : acc.Password_Plain}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleMaskRow(acc.Username)}
                            aria-label={isMasked ? 'Tampilkan password' : 'Sembunyikan password'}
                            className="rounded p-0.5 text-slate-400 transition-colors hover:text-slate-700"
                          >
                            {isMasked ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Tersandi (klik Ubah Password)
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-800">{acc.Nama_Lengkap}</td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-700 whitespace-nowrap">
                      {getRoleLabel(acc.Role)}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      {acc.Aktif ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <UserCheck className="h-3.5 w-3.5" />
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                          <UserX className="h-3.5 w-3.5" />
                          Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap">
                      {acc.Updated_By || 'SYSTEM'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(acc.Username);
                            setResetPasswordVal('');
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-[#087E8B] hover:underline"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Ubah Password
                        </button>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => onToggleAccountActive(acc.Username)}
                              className="font-medium text-slate-600 hover:text-slate-900 hover:underline"
                            >
                              {acc.Aktif ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteAccount(acc.Username)}
                              className="inline-flex items-center gap-1 font-medium text-red-600 hover:text-red-700 hover:underline"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quota Configuration */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 text-slate-900">
          <Settings2 className="h-4 w-4 text-[#087E8B]" />
          <h2 className="text-base font-semibold">
            Konfigurasi Kuota Penukaran APD (1x atau 2x dalam Setahun)
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Prioritas validasi kuota otomatis: Kode APD → Kode OK → Unit Kerja → Global.
        </p>

        <form
          onSubmit={handleSaveQuotaSubmit}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
        >
          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">Scope</label>
            <select
              value={scope}
              onChange={(e) => {
                const next = e.target.value as KuotaScope;
                setScope(next);
                if (next === 'GLOBAL') setScopeId('ALL');
                else if (scopeId === 'ALL') setScopeId('');
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            >
              <option value="GLOBAL">GLOBAL</option>
              <option value="UNIT_KERJA">UNIT_KERJA</option>
              <option value="KODE_OK">KODE_OK</option>
              <option value="KODE_APD">KODE_APD</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">Scope ID</label>
            <input
              type="text"
              required
              value={scopeId}
              onChange={(e) => setScopeId(e.target.value)}
              placeholder={scope === 'GLOBAL' ? 'ALL' : 'Contoh: 34 atau APD-PG-OPR-A.2.1'}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Tahun</label>
            <input
              type="number"
              required
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Kuota / Tahun</label>
            <select
              value={kuota}
              onChange={(e) => setKuota(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            >
              <option value={1}>1x / Tahun</option>
              <option value={2}>2x / Tahun</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={isBusy}
              className="w-full rounded-lg bg-[#087E8B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
            >
              Simpan Kuota
            </button>
          </div>
        </form>

        {/* Active Quota Table */}
        <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3.5 py-2.5 font-semibold">Scope</th>
                <th className="px-3.5 py-2.5 font-semibold">Scope ID</th>
                <th className="px-3.5 py-2.5 font-semibold">Tahun</th>
                <th className="px-3.5 py-2.5 font-semibold">Kuota / Tahun</th>
                <th className="px-3.5 py-2.5 font-semibold">Diperbarui Oleh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dataset.kuotaConfig.map((c) => (
                <tr key={c.ID_Config} className="hover:bg-slate-50/80">
                  <td className="px-3.5 py-2.5 font-semibold text-slate-800">{c.Scope}</td>
                  <td className="px-3.5 py-2.5 font-mono text-slate-700">{c.Scope_ID}</td>
                  <td className="px-3.5 py-2.5 font-mono text-slate-700">{c.Tahun}</td>
                  <td className="px-3.5 py-2.5 font-mono font-semibold text-[#087E8B]">
                    {c.Kuota_Per_Tahun}x / Tahun
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-500">{c.Updated_By}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Master Data Quick Management (Synced directly to Sheets) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tambah Master Data (Tersinkronisasi ke Google Sheets)
            </h3>
            <p className="text-xs text-slate-500">
              Tambahkan jenis APD baru, unit Kode OK + matriks HIRADC, atau pekerja baru.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
            {(
              [
                ['APD', 'Master APD & Gambar Katalog'],
                ['OK', 'Master OK & HIRADC'],
                ['PEKERJA', 'Master Pekerja'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMasterSection(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  masterSection === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {masterSection === 'APD' && (
          <div className="mt-4 space-y-6">
            <form onSubmit={handleAddApdSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">Kode APD</label>
                <input
                  type="text"
                  required
                  value={apdKode}
                  onChange={(e) => setApdKode(e.target.value)}
                  placeholder="APD-PG-OPR-H.1.1"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">Nama Produk APD</label>
                <input
                  type="text"
                  required
                  value={apdNama}
                  onChange={(e) => setApdNama(e.target.value)}
                  placeholder="Full Body Harness Double Lanyard"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Merk / Tipe</label>
                <input
                  type="text"
                  value={apdMerk}
                  onChange={(e) => setApdMerk(e.target.value)}
                  placeholder="3M Protecta"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-700">Satuan</label>
                <input
                  type="text"
                  value={apdSatuan}
                  onChange={(e) => setApdSatuan(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-xs font-semibold text-slate-700">Stok Awal</label>
                <input
                  type="number"
                  min={0}
                  value={apdAwal}
                  onChange={(e) => setApdAwal(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Min. Alert</label>
                <input
                  type="number"
                  min={0}
                  value={apdMin}
                  onChange={(e) => setApdMin(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                />
              </div>

              <div className="md:col-span-9">
                <label className="block text-xs font-semibold text-slate-700">
                  Foto Katalog Layar TV (Opsional — JPG/PNG/WEBP)
                </label>
                <div className="mt-1 flex items-center gap-3">
                  <input
                    key={`new-apd-img-${newImgInputKey}`}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleNewApdImageSelect(e.target.files?.[0] || null)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 file:mr-2 file:rounded file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-medium"
                  />
                  {apdNewImagePreview && (
                    <img
                      src={apdNewImagePreview}
                      alt="Pratinjau foto APD baru"
                      className="h-9 w-12 shrink-0 rounded border border-slate-200 object-cover"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-end md:col-span-3">
                <button
                  type="submit"
                  disabled={isBusy || isProcessingImage}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B293C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#133d57] disabled:opacity-60 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Master APD
                </button>
              </div>
            </form>

            {/* Catalog Image Manager Table */}
            <div className="border-t border-slate-200 pt-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900">
                    Pengaturan Gambar Katalog APD — Layar TV Lobby ({dataset.masterAPD.length} Produk)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Klik <strong>Ganti Gambar</strong> pada produk APD untuk mengunggah foto asli
                    gudang K3. Perubahan langsung tampil pada Layar TV Lobby.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenTvLobby}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:self-auto whitespace-nowrap"
                >
                  <Monitor className="h-3.5 w-3.5 text-[#087E8B]" />
                  Pratinjau Layar TV
                </button>
              </div>

              {/* Hidden file input reused for row image replacement */}
              <input
                ref={replaceImgInputRef}
                type="file"
                accept="image/*"
                onChange={handleReplaceRowImageChange}
                className="hidden"
              />

              {/* Quick search + category filter for 94 APD SKUs */}
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={apdTableSearch}
                    onChange={(e) => setApdTableSearch(e.target.value)}
                    placeholder="Cari SKU, nama produk, merk, atau ukuran..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={apdCategoryFilter}
                    onChange={(e) => setApdCategoryFilter(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#087E8B] focus:outline-none"
                  >
                    <option value="ALL">Semua Kategori ({dataset.masterAPD.length})</option>
                    {apdCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <span className="font-mono text-[11px] text-slate-500">
                    {filteredMasterApd.length} item
                  </span>
                </div>
              </div>

              <div className="mt-3 max-h-[460px] overflow-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3.5 py-2.5 font-semibold">Gambar Katalog</th>
                      <th className="px-3.5 py-2.5 font-semibold">Kode & Produk APD</th>
                      <th className="px-3.5 py-2.5 font-semibold">Merk / Tipe</th>
                      <th className="px-3.5 py-2.5 font-semibold">Sumber Gambar</th>
                      <th className="px-3.5 py-2.5 text-right font-semibold">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMasterApd.map((apd) => {
                      const visual = resolveApdVisualMeta(
                        apd.Kode_APD,
                        apd.Nama_Product,
                        catalogImages
                      );
                      return (
                        <tr key={apd.Kode_APD} className="hover:bg-slate-50/80">
                          <td className="px-3.5 py-2.5">
                            <div className="h-12 w-16 overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                              <img
                                src={visual.imageSrc}
                                alt={apd.Nama_Product}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="font-semibold text-slate-900">{apd.Nama_Product}</div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {apd.Kode_APD} · Min. {apd.Stok_Minimum_Alert} {apd.Satuan}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-700">{apd.Merk_Tipe || '-'}</td>
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            {visual.isCustom ? (
                              <span className="font-semibold text-[#087E8B]">
                                Foto Kustom Admin K3
                              </span>
                            ) : (
                              <span className="text-slate-500">Standar Katalog Sistem</span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isProcessingImage}
                                onClick={() => {
                                  setReplaceTargetKode(apd.Kode_APD);
                                  replaceImgInputRef.current?.click();
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-[#087E8B]/40 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#087E8B] transition-colors hover:bg-[#087E8B]/5 disabled:opacity-50"
                              >
                                <ImagePlus className="h-3.5 w-3.5" />
                                Ganti Gambar
                              </button>
                              {visual.isCustom && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateApdImage(apd.Kode_APD, null)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                                  title="Kembalikan ke gambar standar"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Reset
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {masterSection === 'OK' && (
          <div className="mt-4 space-y-5">
            <form onSubmit={handleAddOkSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Kode OK</label>
                <input
                  type="text"
                  required
                  value={okKode}
                  onChange={(e) => setOkKode(e.target.value)}
                  placeholder="105"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">Departemen</label>
                <input
                  type="text"
                  required
                  value={okDept}
                  onChange={(e) => setOkDept(e.target.value)}
                  placeholder="Pemeliharaan Pabrik II"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">Unit Kerja</label>
                <input
                  type="text"
                  required
                  value={okUnit}
                  onChange={(e) => setOkUnit(e.target.value)}
                  placeholder="Instrumentasi & Listrik"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-4 flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Mapping Kode APD HIRADC (pisahkan koma)
                  </label>
                  <input
                    type="text"
                    value={okHiradc}
                    onChange={(e) => setOkHiradc(e.target.value)}
                    placeholder="APD-PG-OPR-A.2.1, APD-PG-OPR-E.3.1"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0B293C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#133d57] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </div>
            </form>

            {/* Directory of all Master OK references */}
            <div className="border-t border-slate-200 pt-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900">
                    Daftar Referensi Master Kode OK ({dataset.masterOK.length} Kode OK)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Memuat Unit Kerja, Nama Pekerjaan, Area Kerja, PIC Pengawas, dan Jumlah Tenaga.
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={okTableSearch}
                    onChange={(e) => setOkTableSearch(e.target.value)}
                    placeholder="Cari Kode OK, unit, pekerjaan, PIC..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-3 max-h-[420px] overflow-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2 font-semibold">Kode OK</th>
                      <th className="px-3 py-2 font-semibold">Unit Kerja</th>
                      <th className="px-3 py-2 font-semibold">Nama Pekerjaan</th>
                      <th className="px-3 py-2 font-semibold">Area Kerja</th>
                      <th className="px-3 py-2 font-semibold">PIC Pengawas</th>
                      <th className="px-3 py-2 text-right font-semibold">Tenaga</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMasterOk.map((o) => (
                      <tr key={o.Kode_OK} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2 font-mono font-bold text-[#0B1F30] whitespace-nowrap">
                          {o.Kode_OK}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800">{o.Unit_Kerja}</td>
                        <td className="px-3 py-2 text-slate-700">{o.Nama_Pekerjaan || '-'}</td>
                        <td className="px-3 py-2 text-slate-600">{o.Area_Kerja || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">
                          <div>{o.PIC_Pengawas || '-'}</div>
                          {o.No_Badge_Pengawas && (
                            <div className="font-mono text-[10px] text-slate-400">
                              {o.No_Badge_Pengawas}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                          {o.Jumlah_Tenaga ?? '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {masterSection === 'PEKERJA' && (
          <div className="mt-4 space-y-4">
            <form
              onSubmit={handleAddPekerjaSubmit}
              className="grid grid-cols-1 gap-3 md:grid-cols-12"
            >
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">No. Badge</label>
                <input
                  type="text"
                  required
                  value={pekBadge}
                  onChange={(e) => setPekBadge(e.target.value)}
                  placeholder="T.20520"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">
                  NIK KTP (16 Digit)
                </label>
                <input
                  type="text"
                  value={pekNikKtp}
                  onChange={(e) => setPekNikKtp(e.target.value)}
                  placeholder="3525161204920001"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">NIK Karyawan</label>
                <input
                  type="text"
                  required
                  value={pekNik}
                  onChange={(e) => setPekNik(e.target.value)}
                  placeholder="100520"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={pekNama}
                  onChange={(e) => setPekNama(e.target.value)}
                  placeholder="Ahmad Fauzan"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Jabatan</label>
                <input
                  type="text"
                  value={pekJabatan}
                  onChange={(e) => setPekJabatan(e.target.value)}
                  placeholder="Operator / Welder"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Penempatan Unit / Kode OK
                </label>
                <SearchableSelect
                  value={pekOk}
                  options={okOptions}
                  onChange={setPekOk}
                  placeholder="Pilih Kode OK / Unit Kerja..."
                  searchPlaceholder="Cari Kode OK, unit kerja, atau PIC..."
                  ariaLabel="Pilih Penempatan Unit / Kode OK"
                />
              </div>
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-slate-700">
                  Hak APD Khusus (Opsional, pisahkan koma)
                </label>
                <input
                  type="text"
                  value={pekHakApd}
                  onChange={(e) => setPekHakApd(e.target.value)}
                  placeholder="Kosongkan agar mengikuti Matriks HIRADC Kode OK"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#0B293C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#133d57] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </div>
            </form>

            {/* Registered Workers Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2 font-semibold">No. Badge</th>
                    <th className="px-3 py-2 font-semibold">NIK KTP</th>
                    <th className="px-3 py-2 font-semibold">Nama & Jabatan</th>
                    <th className="px-3 py-2 font-semibold">Departemen & Unit</th>
                    <th className="px-3 py-2 font-semibold">Kode OK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dataset.pekerja.map((p) => (
                    <tr key={p.NIK} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2 font-mono font-semibold text-[#087E8B] whitespace-nowrap">
                        {p.No_Badge || p.NIK}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                        {p.NIK_KTP || '—'}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900">{p.Nama_Pekerja}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.Jabatan || '—'} · NIK {p.NIK}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="text-slate-800">{p.Departemen}</div>
                        <div className="text-[11px] text-slate-500">{p.Unit_Kerja}</div>
                      </td>
                      <td className="px-3 py-2 font-mono font-bold text-[#0B1F30] whitespace-nowrap">
                        OK {p.Kode_OK}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Audit Log */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <ShieldCheck className="h-4 w-4 text-[#087E8B]" />
          <h3 className="text-sm font-semibold text-slate-900">
            Audit Log Sistem ({dataset.auditLog.length} catatan)
          </h3>
        </div>

        <div className="max-h-80 overflow-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-2.5 font-semibold">Waktu</th>
                <th className="px-4 py-2.5 font-semibold">Pengguna</th>
                <th className="px-4 py-2.5 font-semibold">Peran</th>
                <th className="px-4 py-2.5 font-semibold">Aksi</th>
                <th className="px-4 py-2.5 font-semibold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dataset.auditLog
                .slice()
                .reverse()
                .map((log, i) => (
                  <tr key={`${log.Timestamp}-${i}`} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                      {log.Timestamp
                        ? new Date(log.Timestamp).toLocaleString('id-ID')
                        : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      {log.User_Email}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-700 whitespace-nowrap">
                      {log.Role}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {log.Aksi}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">
                      {log.Detail_JSON}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
