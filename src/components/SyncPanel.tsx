import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Cloud,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  FolderPlus,
  FolderTree,
  GitBranch,
  Layers,
  Link2,
  LogOut,
  Radio,
  RefreshCw,
  Share2,
  UploadCloud,
} from 'lucide-react';
import {
  ConfirmDialogRequest,
  DriveItemSummary,
  UserRole,
  WorkspaceSyncConfig,
} from '../types/hse';
import {
  extractGoogleId,
  listDriveFolders,
  listDriveSpreadsheets,
} from '../services/googleWorkspace';
import { generateGoogleAppsScriptCode } from '../utils/googleAppsScriptTemplate';
import { DEFAULT_DRIVE_FOLDER_NAME, DEFAULT_SPREADSHEET_NAME } from './LoginPortal';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SyncPanelProps {
  userRole: UserRole;
  user: User | null;
  accessToken: string | null;
  isLoggingIn: boolean;
  syncConfig: WorkspaceSyncConfig;
  isSyncing: boolean;
  onLogin: () => void;
  onLogout: () => void;
  onAutoCreateWorkspace: (
    includeSeedData: boolean,
    spreadsheetTitle: string,
    driveFolderTitle: string
  ) => Promise<void>;
  onConnectExisting: (spreadsheetId: string, driveFolderId: string) => Promise<void>;
  onBidirectionalSync: () => Promise<void>;
  onFormatErpSpreadsheet: () => Promise<void>;
  onProvisionDriveFolders: () => Promise<void>;
  onPullFromSheets: () => Promise<void>;
  onPushLocalToSheets: () => Promise<void>;
  onUpdateAutoSync: (enabled: boolean, intervalSec?: number) => void;
  onRequestConfirm: (req: ConfirmDialogRequest) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SyncPanel: React.FC<SyncPanelProps> = ({
  userRole,
  user,
  accessToken,
  isLoggingIn,
  syncConfig,
  isSyncing,
  onLogin,
  onLogout,
  onAutoCreateWorkspace,
  onConnectExisting,
  onBidirectionalSync,
  onFormatErpSpreadsheet,
  onProvisionDriveFolders,
  onPullFromSheets,
  onPushLocalToSheets,
  onUpdateAutoSync,
  onRequestConfirm,
  onNotify,
}) => {
  const isAdmin = userRole === 'ADMIN_IT_K3';
  const [spreadsheets, setSpreadsheets] = useState<DriveItemSummary[]>([]);
  const [folders, setFolders] = useState<DriveItemSummary[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);

  const [manualSheetInput, setManualSheetInput] = useState(syncConfig.spreadsheetId || '');
  const [manualFolderInput, setManualFolderInput] = useState(syncConfig.driveFolderId || '');
  const [newSheetName, setNewSheetName] = useState(DEFAULT_SPREADSHEET_NAME);
  const [newFolderName, setNewFolderName] = useState(DEFAULT_DRIVE_FOLDER_NAME);
  const [includeSeed, setIncludeSeed] = useState(true);

  const [copiedScript, setCopiedScript] = useState(false);
  const [showFullScript, setShowFullScript] = useState(false);

  useEffect(() => {
    setManualSheetInput(syncConfig.spreadsheetId || '');
    setManualFolderInput(syncConfig.driveFolderId || '');
  }, [syncConfig.spreadsheetId, syncConfig.driveFolderId]);

  const appsScriptCode = useMemo(
    () =>
      generateGoogleAppsScriptCode(
        syncConfig.spreadsheetId || undefined,
        syncConfig.driveFolderId || undefined
      ),
    [syncConfig.spreadsheetId, syncConfig.driveFolderId]
  );

  const loadDriveCatalog = async () => {
    if (!accessToken) return;
    setLoadingLists(true);
    try {
      const [sheetsList, foldersList] = await Promise.all([
        listDriveSpreadsheets(accessToken),
        listDriveFolders(accessToken),
      ]);
      setSpreadsheets(sheetsList);
      setFolders(foldersList);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat daftar file Google Drive.';
      onNotify('error', msg);
    } finally {
      setLoadingLists(false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      loadDriveCatalog();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const handleCreateAuto = () => {
    const sheetTitle = newSheetName.trim() || DEFAULT_SPREADSHEET_NAME;
    const folderTitle = newFolderName.trim() || DEFAULT_DRIVE_FOLDER_NAME;

    onRequestConfirm({
      title: 'Buat Spreadsheet ERP (12 Tab) & Folder Drive Terstruktur?',
      description:
        'Sistem akan membuat 1 Google Spreadsheet ERP lengkap dengan 3 tab eksekutif berformula live (00_DASHBOARD_ERP_STOK, 01_REKAP_PEMBELIAN_P2B, 02_AUDIT_SMK3_ISO45001) + 9 tab database operasional, serta pohon folder Google Drive per kategori & Tahun/Bulan.',
      details: [
        `Folder Drive: ${folderTitle} (01_Dokumen_PP_P2B · 02_BA_Riksama_K3 · 03_Dokumen_PDF_Resmi · 04_Bukti_Distribusi_Tukar · 05_Penarikan_Pemusnahan_SMK3)`,
        `Spreadsheet ERP: ${sheetTitle}`,
        includeSeed
          ? 'Termasuk data referensi resmi (Master OK & Master APD) serta data transaksi aktif'
          : 'Hanya struktur 12 tab & formula siap pakai',
      ],
      confirmLabel: 'Buat & Hubungkan',
      onConfirm: () => onAutoCreateWorkspace(includeSeed, sheetTitle, folderTitle),
    });
  };

  const handleConnectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sheetId = extractGoogleId(manualSheetInput);
    const folderId = extractGoogleId(manualFolderInput);
    if (!sheetId) {
      onNotify('error', 'Pilih atau masukkan ID / URL Google Spreadsheet terlebih dahulu.');
      return;
    }

    onRequestConfirm({
      title: 'Hubungkan ke Google Spreadsheet & Folder Drive?',
      description:
        'Aplikasi akan memeriksa struktur 12 tab ERP HSE K3 pada spreadsheet yang dipilih, melengkapi tab standar yang belum tersedia, lalu menyinkronkan data dari Google Sheets.',
      details: [
        `Spreadsheet ID: ${sheetId}`,
        folderId
          ? `Folder Drive ID: ${folderId}`
          : 'Folder Drive belum ditentukan (upload berkas akan disimpan di root Drive)',
      ],
      confirmLabel: 'Hubungkan & Tarik Data',
      onConfirm: () => onConnectExisting(sheetId, folderId),
    });
  };

  const handleBidirectionalConfirm = () => {
    onRequestConfirm({
      title: 'Update & Sinkronkan 2-Arah (Web App ⇄ Google Sheets)?',
      description:
        'Sistem akan menarik perubahan terbaru yang diedit manual di Google Spreadsheet, menggabungkannya dengan perubahan dari Web App secara aman, menulis kembali seluruh 9 tab data, lalu memperbarui 3 tab Dashboard ERP berformula otomatis.',
      details: [
        `Target Spreadsheet: ${syncConfig.spreadsheetName || syncConfig.spreadsheetId}`,
        'Edit manual di Google Sheets tetap terjaga & otomatis masuk ke Web App',
        '3 Tab Eksekutif (Dashboard Stok, Rekap P2B, Audit SMK3) diperbarui otomatis',
      ],
      confirmLabel: 'Update & Sinkronkan Sekarang',
      onConfirm: onBidirectionalSync,
    });
  };

  const handleFormatErpConfirm = () => {
    onRequestConfirm({
      title: 'Bangun & Perbarui 3 Tab Dashboard ERP + Formula Live?',
      description:
        'Menyusun ulang dan memformat tab 00_DASHBOARD_ERP_STOK, 01_REKAP_PEMBELIAN_P2B, dan 02_AUDIT_SMK3_ISO45001 dengan formula SUMIFS/COUNTIF/IF serta pewarnaan standar audit tanpa menghapus data transaksi.',
      details: [
        `Target Spreadsheet: ${syncConfig.spreadsheetName || syncConfig.spreadsheetId}`,
        'Formula live langsung menghitung ulang otomatis saat Anda mengedit di Google Sheets',
      ],
      confirmLabel: 'Perbarui Format & Formula ERP',
      onConfirm: onFormatErpSpreadsheet,
    });
  };

  const handleProvisionFoldersConfirm = () => {
    onRequestConfirm({
      title: 'Susun Struktur Folder Arsip Google Drive (Kategori / Tahun / Bulan)?',
      description:
        'Membuat dan merapikan 5 folder kategori dokumen K3 beserta subfolder tahun dan bulan aktif di Google Drive agar seluruh foto kamera PP/Riksama (PDF) tertata rapi.',
      details: [
        `Folder Induk: ${syncConfig.driveFolderName || syncConfig.driveFolderId || 'Google Drive'}`,
        '01_Dokumen_PP_P2B · 02_BA_Riksama_K3 · 03_Dokumen_PDF_Resmi · 04_Bukti_Distribusi_Tukar · 05_Penarikan_Pemusnahan_SMK3',
      ],
      confirmLabel: 'Susun Folder Drive',
      onConfirm: onProvisionDriveFolders,
    });
  };

  const handlePushConfirm = () => {
    onRequestConfirm({
      title: 'Timpa Total Google Spreadsheet dengan Data Web App?',
      description:
        'Tindakan ini akan menulis ulang seluruh tab data pada Google Spreadsheet menggunakan data lokal saat ini dan menyegarkan 3 tab formula ERP. Gunakan "Update & Sinkronkan 2-Arah" jika ingin mempertahankan edit manual di Sheets.',
      details: [
        `Target Spreadsheet: ${syncConfig.spreadsheetName || syncConfig.spreadsheetId}`,
        '9 Tab Data + 3 Tab Eksekutif ERP akan diperbarui',
      ],
      confirmLabel: 'Timpa & Sinkronkan',
      variant: 'danger',
      onConfirm: onPushLocalToSheets,
    });
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptCode);
      setCopiedScript(true);
      onNotify('success', 'Script Google Apps Script berhasil disalin ke clipboard.');
      setTimeout(() => setCopiedScript(false), 3000);
    } catch {
      onNotify('error', 'Gagal menyalin otomatis. Gunakan tombol Unduh File .gs di sebelahnya.');
    }
  };

  const handleDownloadAppsScript = () => {
    const blob = new Blob([appsScriptCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'HSE_K3_ERP_Sync.gs';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('success', 'File HSE_K3_ERP_Sync.gs berhasil diunduh.');
  };

  const isConnected = Boolean(accessToken && syncConfig.spreadsheetId);

  return (
    <div className="space-y-6">
      {/* Header & Google Auth Connection */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0B1F30]">
              Sinkronisasi 2-Arah ERP Google Spreadsheet & Arsip Google Drive
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Terhubung penuh 2-arah antara Web App dan Google Spreadsheet (12 tab ERP berformula
              live) serta arsip PDF otomatis tertata per folder kategori, tahun, dan bulan di Google
              Drive.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {accessToken && user ? (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-sm font-semibold text-slate-900">
                    {user.displayName || 'Akun Google'}
                  </div>
                  <div className="text-xs text-slate-500">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            ) : (
              <GoogleSignInButton
                onClick={onLogin}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Menghubungkan...' : 'Sign in with Google'}
              />
            )}
          </div>
        </div>

        {/* Active connection summary */}
        {isConnected && (
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 md:grid-cols-2">
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                  <FileSpreadsheet className="h-4 w-4" />
                  Google Spreadsheet ERP Terhubung (12 Tab)
                </div>
                {syncConfig.spreadsheetUrl && (
                  <a
                    href={syncConfig.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#087E8B] hover:underline"
                  >
                    Buka Sheets
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <div className="mt-1.5 truncate text-sm font-semibold text-slate-900">
                {syncConfig.spreadsheetName || 'HSE K3 Spreadsheet'}
              </div>
              <div className="mt-0.5 truncate font-mono text-xs text-slate-500">
                ID: {syncConfig.spreadsheetId}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <FolderOpen className="h-4 w-4 text-[#087E8B]" />
                  Folder Arsip Terstruktur Google Drive
                </div>
                {syncConfig.driveFolderUrl && (
                  <a
                    href={syncConfig.driveFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#087E8B] hover:underline"
                  >
                    Buka Drive
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <div className="mt-1.5 truncate text-sm font-semibold text-slate-900">
                {syncConfig.driveFolderName || 'Root Google Drive'}
              </div>
              <div className="mt-0.5 truncate font-mono text-xs text-slate-500">
                {syncConfig.driveFolderId
                  ? `ID: ${syncConfig.driveFolderId}`
                  : 'Menggunakan direktori utama'}
              </div>
            </div>
          </div>
        )}

        {/* 1-Click ERP Bidirectional Sync Bar */}
        {isConnected && (
          <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>
                  Koneksi 2-Arah Siap
                  {syncConfig.lastSyncedAt
                    ? ` · Sinkronisasi terakhir: ${new Date(syncConfig.lastSyncedAt).toLocaleString('id-ID')}`
                    : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleBidirectionalConfirm}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#087E8B] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#066670] disabled:opacity-50 whitespace-nowrap"
                >
                  <ArrowLeftRight className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Menyinkronkan...' : 'Update & Sinkronkan 2-Arah'}
                </button>

                <button
                  type="button"
                  onClick={onPullFromSheets}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  Tarik dari Sheets
                </button>

                <button
                  type="button"
                  onClick={handleFormatErpConfirm}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0B1F30] hover:text-[#0B1F30] disabled:opacity-50 whitespace-nowrap"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Perbarui 12 Tab ERP + Formula
                </button>

                {syncConfig.driveFolderId && (
                  <button
                    type="button"
                    onClick={handleProvisionFoldersConfirm}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] disabled:opacity-50 whitespace-nowrap"
                  >
                    <FolderTree className="h-3.5 w-3.5" />
                    Susun Folder Drive
                  </button>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={handlePushConfirm}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F30] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#13324d] disabled:opacity-50 whitespace-nowrap"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    Timpa Sheets (Full)
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Radio
                  className={`h-4 w-4 shrink-0 ${
                    syncConfig.autoSyncEnabled !== false ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
                <span>
                  <strong className="text-slate-900">Sinkronisasi Real-Time Otomatis:</strong>{' '}
                  {syncConfig.autoSyncEnabled !== false
                    ? `Aktif setiap ${syncConfig.autoSyncIntervalSec || 30} detik & langsung menarik edit dari Google Sheets saat Anda kembali ke tab ini.`
                    : 'Nonaktif (sinkronisasi hanya saat tombol ditekan).'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Interval sinkronisasi real-time"
                  value={syncConfig.autoSyncIntervalSec || 30}
                  onChange={(e) =>
                    onUpdateAutoSync(syncConfig.autoSyncEnabled !== false, Number(e.target.value))
                  }
                  disabled={syncConfig.autoSyncEnabled === false}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-800 disabled:opacity-50 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value={15}>15 detik</option>
                  <option value={30}>30 detik</option>
                  <option value={60}>60 detik</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAutoSync(
                      syncConfig.autoSyncEnabled === false,
                      syncConfig.autoSyncIntervalSec || 30
                    )
                  }
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    syncConfig.autoSyncEnabled !== false
                      ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {syncConfig.autoSyncEnabled !== false ? 'Real-Time Aktif' : 'Aktifkan Real-Time'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Setup options once signed in */}
      {accessToken ? (
        <div className={`grid grid-cols-1 gap-6 ${isAdmin ? 'lg:grid-cols-2' : ''}`}>
          {/* Option 1: One-click setup (Admin K3 only) */}
          {isAdmin && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2.5 text-slate-900">
                <FolderPlus className="h-5 w-5 text-[#087E8B]" />
                <h3 className="text-base font-semibold">
                  Opsi 1: Buat Spreadsheet ERP (12 Tab) & Folder Drive Otomatis
                </h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Khusus Admin K3: buat 1 folder induk Drive terstruktur (per kategori & Tahun/Bulan)
                beserta Spreadsheet ERP dengan 3 tab Dashboard/Rekap P2B/Audit SMK3 berformula live
                + 9 tab database operasional.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Google Spreadsheet ERP
                  </label>
                  <input
                    type="text"
                    value={newSheetName}
                    onChange={(e) => setNewSheetName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Folder Induk Google Drive
                  </label>
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <div className="font-semibold text-slate-800">Struktur ERP otomatis (SMK3 & ISO 45001):</div>
                <div>
                  <strong>3 Tab Eksekutif Formula:</strong> 00_DASHBOARD_ERP_STOK ·
                  01_REKAP_PEMBELIAN_P2B · 02_AUDIT_SMK3_ISO45001
                </div>
                <div>
                  <strong>9 Tab Data:</strong> Master_OK · Master_APD · Master_Pekerja ·
                  Transaksi_Masuk · Transaksi_Keluar · Kuota_Config · Audit_Log · Master_Akun ·
                  Permintaan_Stok
                </div>
                <div>
                  <strong>5 Folder Drive (+ YYYY/YYYY-MM):</strong> 01_Dokumen_PP_P2B ·
                  02_BA_Riksama_K3 · 03_Dokumen_PDF_Resmi · 04_Bukti_Distribusi_Tukar ·
                  05_Penarikan_Pemusnahan_SMK3
                </div>
              </div>

              <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={includeSeed}
                  onChange={(e) => setIncludeSeed(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#087E8B] focus:ring-[#087E8B]"
                />
                <span>Sertakan seluruh data referensi resmi (Master OK & Master APD)</span>
              </label>

              <button
                type="button"
                onClick={handleCreateAuto}
                disabled={isSyncing}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#087E8B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60"
              >
                <Cloud className="h-4 w-4" />
                Buat Spreadsheet ERP & Folder Drive Baru
              </button>
            </div>
          )}

          {/* Option 2: Connect existing Spreadsheet & Drive folder */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-slate-900">
                <Link2 className="h-5 w-5 text-[#087E8B]" />
                <h3 className="text-base font-semibold">
                  {isAdmin
                    ? 'Opsi 2: Hubungkan Spreadsheet & Folder yang Ada'
                    : 'Hubungkan ke Spreadsheet & Folder HSE K3'}
                </h3>
              </div>
              <button
                type="button"
                onClick={loadDriveCatalog}
                disabled={loadingLists}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#087E8B] hover:underline whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingLists ? 'animate-spin' : ''}`} />
                Muat Ulang
              </button>
            </div>

            <form onSubmit={handleConnectSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Pilih dari Google Drive Anda (Spreadsheet)
                </label>
                <select
                  value={spreadsheets.some((s) => s.id === manualSheetInput) ? manualSheetInput : ''}
                  onChange={(e) => {
                    if (e.target.value) setManualSheetInput(e.target.value);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value="">
                    {loadingLists
                      ? 'Memuat daftar spreadsheet...'
                      : `— Pilih Spreadsheet (${spreadsheets.length} ditemukan) —`}
                  </option>
                  {spreadsheets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={manualSheetInput}
                  onChange={(e) => setManualSheetInput(e.target.value)}
                  placeholder="Atau tempel URL / ID Google Spreadsheet"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Pilih Folder Arsip Google Drive (Bukti PP, Riksama & PDF)
                </label>
                <select
                  value={folders.some((f) => f.id === manualFolderInput) ? manualFolderInput : ''}
                  onChange={(e) => {
                    if (e.target.value) setManualFolderInput(e.target.value);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value="">
                    {loadingLists
                      ? 'Memuat daftar folder...'
                      : `— Pilih Folder Drive (${folders.length} ditemukan) —`}
                  </option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={manualFolderInput}
                  onChange={(e) => setManualFolderInput(e.target.value)}
                  placeholder="Atau tempel URL / ID Folder Google Drive (opsional)"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSyncing}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B1F30] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#13324d] disabled:opacity-60"
              >
                <Link2 className="h-4 w-4" />
                Hubungkan & Sinkronkan Spreadsheet
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <Cloud className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            Masuk dengan Google untuk Mengaktifkan Sinkronisasi Langsung
          </h3>
          <p className="mx-auto mt-1.5 max-w-xl text-sm text-slate-600">
            Klik tombol <strong>Sign in with Google</strong> di atas untuk menghubungkan Google
            Spreadsheet dan Google Drive Anda secara langsung dari Web App. Anda juga dapat langsung
            menyalin Google Apps Script di bawah untuk dipasang pada Google Spreadsheet Anda.
          </p>
        </div>
      )}

      {/* Publish via GitHub Pages & Real-Time Auto-Connection Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B1F30] text-white">
              <GitBranch className="h-5 w-5 text-[#38B6C4]" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1F30]">
                Publish via GitHub Pages & Koneksi Otomatis Real-Time
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Workflow otomatis{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-[#0B1F30]">
                  .github/workflows/deploy-github-pages.yml
                </code>{' '}
                sudah disiapkan agar aplikasi dapat langsung di-publish melalui GitHub dan otomatis
                tersambung ke Google Spreadsheet & Google Drive Anda secara real-time.
              </p>
            </div>
          </div>

          {syncConfig.spreadsheetId && (
            <button
              type="button"
              onClick={async () => {
                const origin =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}${window.location.pathname}`
                    : '';
                const params = new URLSearchParams();
                params.set('sheet', syncConfig.spreadsheetId);
                if (syncConfig.driveFolderId) params.set('folder', syncConfig.driveFolderId);
                const shareUrl = `${origin}?${params.toString()}`;
                try {
                  await navigator.clipboard.writeText(shareUrl);
                  onNotify(
                    'success',
                    'Tautan koneksi otomatis (?sheet=...&folder=...) berhasil disalin.'
                  );
                } catch {
                  onNotify('error', 'Gagal menyalin tautan.');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap shrink-0"
            >
              <Share2 className="h-3.5 w-3.5" />
              Salin Tautan Auto-Connect
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          {[
            {
              step: '1',
              title: 'Push ke GitHub & Aktifkan Pages',
              desc: 'Push proyek ke repository GitHub (branch main), lalu buka Settings → Pages → ubah Source menjadi GitHub Actions.',
            },
            {
              step: '2',
              title: 'Isi Repository Variables',
              desc: 'Buka Settings → Secrets and variables → Actions → tab Variables, lalu tambahkan ID Spreadsheet & Folder Drive di bawah.',
            },
            {
              step: '3',
              title: 'Daftarkan Domain GitHub',
              desc: 'Tambahkan domain <username>.github.io di Firebase Console → Authentication → Settings → Authorized domains agar login Google aktif.',
            },
            {
              step: '4',
              title: 'Auto-Connect Real-Time',
              desc: 'Buka URL GitHub Pages Anda, klik Sign in with Google — data Sheets & arsip Drive langsung terhubung dan sinkron real-time.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#087E8B] font-mono text-[11px] font-bold text-white">
                  {item.step}
                </span>
                <span className="text-xs font-semibold text-slate-900">{item.title}</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Copyable GitHub Actions Repository Variables */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="font-mono text-[11px] font-bold text-[#0B1F30]">
                VITE_DEFAULT_SPREADSHEET_ID
              </div>
              <div className="truncate font-mono text-xs text-slate-600">
                {syncConfig.spreadsheetId || '(Hubungkan Spreadsheet di atas agar terisi otomatis)'}
              </div>
            </div>
            {syncConfig.spreadsheetId && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(syncConfig.spreadsheetId);
                    onNotify('success', 'VITE_DEFAULT_SPREADSHEET_ID berhasil disalin.');
                  } catch {
                    onNotify('error', 'Gagal menyalin ID Spreadsheet.');
                  }
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
              >
                <Copy className="h-3 w-3" />
                Salin ID
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="font-mono text-[11px] font-bold text-[#0B1F30]">
                VITE_DEFAULT_DRIVE_FOLDER_ID
              </div>
              <div className="truncate font-mono text-xs text-slate-600">
                {syncConfig.driveFolderId || '(Pilih Folder Drive di atas agar terisi otomatis)'}
              </div>
            </div>
            {syncConfig.driveFolderId && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(syncConfig.driveFolderId);
                    onNotify('success', 'VITE_DEFAULT_DRIVE_FOLDER_ID berhasil disalin.');
                  } catch {
                    onNotify('error', 'Gagal menyalin ID Folder Drive.');
                  }
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
              >
                <Copy className="h-3 w-3" />
                Salin ID
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Google Apps Script Studio (Always available to copy/download) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B1F30] text-white">
              <Code2 className="h-5 w-5 text-[#38B6C4]" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1F30]">
                Google Apps Script Siap Pakai (HSE_K3_ERP_Sync.gs)
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Pasang script ini pada Google Spreadsheet Anda untuk menambahkan menu otomatis{' '}
                <strong>HSE K3 ERP</strong>: pembangun 12 tab berformula, penata folder Google Drive
                (Tahun/Bulan), pewarnaan status otomatis, dan pencatat audit saat data diedit manual
                di Google Sheets.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyAppsScript}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] whitespace-nowrap"
            >
              {copiedScript ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Tersalin!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Salin Script
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadAppsScript}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0B1F30] hover:text-[#0B1F30] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Unduh .gs
            </button>
          </div>
        </div>

        {/* 4-Step Installation Guide */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          {[
            {
              step: '1',
              title: 'Buka Apps Script',
              desc: 'Di Google Spreadsheet Anda, buka menu Ekstensi (Extensions) → Apps Script.',
            },
            {
              step: '2',
              title: 'Tempel & Simpan',
              desc: 'Hapus isi Code.gs lama, tempel script di bawah (ID Sheet & Drive sudah terisi otomatis jika terhubung), lalu Simpan.',
            },
            {
              step: '3',
              title: 'Muat Ulang Sheets',
              desc: 'Refresh tab Google Spreadsheet. Akan muncul menu baru "HSE K3 ERP" di baris menu atas.',
            },
            {
              step: '4',
              title: 'Jalankan Setup & Trigger',
              desc: 'Klik menu HSE K3 ERP → Bangun 12 Tab ERP + Formula, Susun Folder Drive, dan Aktifkan Pencatat Edit Manual.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#0B1F30] font-mono text-[11px] font-bold text-white">
                  {item.step}
                </span>
                <span className="text-xs font-semibold text-slate-900">{item.title}</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Code Preview Container */}
        <div className="mt-4 overflow-hidden rounded-lg border border-slate-800 bg-[#0B1F30]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-slate-300">
            <span className="font-mono font-semibold text-[#38B6C4]">
              HSE_K3_ERP_Sync.gs
              {syncConfig.spreadsheetId ? ` · Bound to ${syncConfig.spreadsheetId.slice(0, 14)}…` : ''}
            </span>
            <button
              type="button"
              onClick={() => setShowFullScript((prev) => !prev)}
              className="text-[11px] font-semibold text-slate-300 hover:text-white"
            >
              {showFullScript ? 'Ringkas Tampilan' : 'Tampilkan Semua Baris'}
            </button>
          </div>
          <pre
            className={`overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-slate-200 ${
              showFullScript ? 'max-h-[680px]' : 'max-h-[260px]'
            } overflow-y-auto`}
          >
            <code>{appsScriptCode}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
