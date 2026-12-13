import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Cloud,
  Database,
  FileText,
  LogOut,
  Menu,
  Monitor,
  PackageCheck,
  Recycle,
  Settings,
  ShieldCheck,
  Truck,
  X,
  AlertCircle,
} from 'lucide-react';
import { createInitialDataset, SHEET_TABS } from './data/initialData';
import { OFFICIAL_MASTER_APD, OFFICIAL_MASTER_OK } from './data/masterReferenceData';
import {
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './services/googleAuth';
import {
  appendRowsToSheet,
  buildArchiveDrivePath,
  createDriveFolder,
  createHseSpreadsheet,
  ensureHseSpreadsheetStructure,
  getDriveFolderMetadata,
  GoogleApiError,
  mergeDatasetsBidirectional,
  provisionStructuredDriveTree,
  pullAllFromSheets,
  pushFullDatasetToSheets,
  replaceTabRowsInSheet,
  serializeAccount,
  serializeAudit,
  serializeKeluar,
  serializeKuota,
  serializeMasterAPD,
  serializeMasterOK,
  serializeMasuk,
  serializePekerja,
  serializePermintaanStok,
  syncEnterpriseErpSheets,
  updateRowByIdInSheet,
  uploadFileToDrive,
} from './services/googleWorkspace';
import {
  generateBaRiksamaPdf,
  generateBastDistribusiPdf,
  generateRekapCutoffPdf,
  generateSmk3AuditReportPdf,
  triggerBlobDownload,
} from './services/pdfGenerator';
import {
  AppSession,
  AppTab,
  AuditLogEntry,
  ConfirmDialogRequest,
  getRoleLabel,
  HseDataset,
  KedatanganParsial,
  KuotaConfig,
  KuotaScope,
  MasterAPD,
  MasterOK,
  MasterPekerja,
  normalizeUserRole,
  PermintaanStok,
  StatusPermintaanStok,
  StatusRiksama,
  TransaksiKeluar,
  TransaksiMasuk,
  UserAccount,
  UserRole,
  WorkspaceSyncConfig,
} from './types/hse';
import {
  createDefaultAccounts,
  hashPassword,
  hydrateStoredAccounts,
  loadStoredAccounts,
  saveStoredAccounts,
  verifyPassword,
} from './utils/authCrypto';
import {
  computeRekapCutoff,
  formatTimestampId,
  getMasukArrivedQty,
  getMasukOrderedQty,
  getMasukShortageQty,
} from './utils/hseCalculations';
import { loadCatalogImages, saveCatalogImages } from './utils/apdCatalogImages';
import { convertImagesToStampedPdfFile, isImageFile } from './utils/cameraToPdf';
import { evaluateSmk3Compliance } from './utils/smk3Compliance';
import { AdminTab } from './components/AdminTab';
import { AuditSmk3Tab } from './components/AuditSmk3Tab';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardTab } from './components/DashboardTab';
import { DistribusiSubmitInput, DistribusiTab } from './components/DistribusiTab';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import {
  DEFAULT_DRIVE_FOLDER_NAME,
  DEFAULT_SPREADSHEET_NAME,
  LoginPortal,
} from './components/LoginPortal';
import { PdfTab } from './components/PdfTab';
import { AddPenarikanPesertaInput, PenarikanTab } from './components/PenarikanTab';
import { CreatePermintaanInput, PermintaanStokTab } from './components/PermintaanStokTab';
import {
  RecordPartialDeliveryInput,
  RekapPembelianP2bTab,
} from './components/RekapPembelianP2bTab';
import {
  StokMasukSubmitInput,
  StokMasukTab,
  UpdatePpGroupInput,
} from './components/StokMasukTab';
import { KetersediaanStokTab } from './components/KetersediaanStokTab';
import { ReferensiTab } from './components/ReferensiTab';
import { SyncPanel } from './components/SyncPanel';
import { TvLobbyView } from './components/TvLobbyView';

const SYNC_PREFS_KEY = 'hse_k3_workspace_sync_prefs_v1';
const APP_SESSION_KEY = 'hse_k3_active_session_v1';
const ACTIVE_TAB_KEY = 'hse_k3_active_tab_v1';
const PERMINTAAN_STORAGE_KEY = 'hse_k3_permintaan_stok_v1';
const KELUAR_STORAGE_KEY = 'hse_k3_transaksi_keluar_v1';
const MASUK_STORAGE_KEY = 'hse_k3_transaksi_masuk_v1';
const MASTER_OK_STORAGE_KEY = 'hse_k3_master_ok_v1';
const MASTER_APD_STORAGE_KEY = 'hse_k3_master_apd_v1';
const MASTER_PEKERJA_STORAGE_KEY = 'hse_k3_master_pekerja_v1';

function loadStoredPermintaan(): PermintaanStok[] | null {
  try {
    const raw = localStorage.getItem(PERMINTAAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PermintaanStok[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredPermintaan(items: PermintaanStok[]): void {
  try {
    localStorage.setItem(PERMINTAAN_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function loadStoredKeluar(): TransaksiKeluar[] | null {
  try {
    const raw = localStorage.getItem(KELUAR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TransaksiKeluar[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredKeluar(items: TransaksiKeluar[]): void {
  try {
    localStorage.setItem(KELUAR_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function loadStoredMasuk(): TransaksiMasuk[] | null {
  try {
    const raw = localStorage.getItem(MASUK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TransaksiMasuk[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredMasuk(items: TransaksiMasuk[]): void {
  try {
    localStorage.setItem(MASUK_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function loadStoredMasterOK(): MasterOK[] | null {
  try {
    const raw = localStorage.getItem(MASTER_OK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MasterOK[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredMasterOK(items: MasterOK[]): void {
  try {
    localStorage.setItem(MASTER_OK_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function loadStoredMasterAPD(): MasterAPD[] | null {
  try {
    const raw = localStorage.getItem(MASTER_APD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MasterAPD[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredMasterAPD(items: MasterAPD[]): void {
  try {
    localStorage.setItem(MASTER_APD_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function loadStoredMasterPekerja(): MasterPekerja[] | null {
  try {
    const raw = localStorage.getItem(MASTER_PEKERJA_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MasterPekerja[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredMasterPekerja(items: MasterPekerja[]): void {
  try {
    localStorage.setItem(MASTER_PEKERJA_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function fileToLocalViewUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    if (file.size <= 350 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          resolve(URL.createObjectURL(file));
        }
      };
      reader.onerror = () => resolve(URL.createObjectURL(file));
      reader.readAsDataURL(file);
    } else {
      resolve(URL.createObjectURL(file));
    }
  });
}

const ENV_DEFAULT_SPREADSHEET_ID = String(
  import.meta.env.VITE_DEFAULT_SPREADSHEET_ID || ''
).trim();
const ENV_DEFAULT_DRIVE_FOLDER_ID = String(
  import.meta.env.VITE_DEFAULT_DRIVE_FOLDER_ID || ''
).trim();
const ENV_REALTIME_SYNC_SECONDS = Math.max(
  15,
  Number(import.meta.env.VITE_REALTIME_SYNC_SECONDS) || 30
);

const EMPTY_SYNC_CONFIG: WorkspaceSyncConfig = {
  spreadsheetId: ENV_DEFAULT_SPREADSHEET_ID,
  spreadsheetName: ENV_DEFAULT_SPREADSHEET_ID ? 'HSE K3 ERP Spreadsheet' : '',
  spreadsheetUrl: ENV_DEFAULT_SPREADSHEET_ID
    ? `https://docs.google.com/spreadsheets/d/${ENV_DEFAULT_SPREADSHEET_ID}/edit`
    : '',
  driveFolderId: ENV_DEFAULT_DRIVE_FOLDER_ID,
  driveFolderName: ENV_DEFAULT_DRIVE_FOLDER_ID ? 'Arsip HSE K3 Google Drive' : '',
  driveFolderUrl: ENV_DEFAULT_DRIVE_FOLDER_ID
    ? `https://drive.google.com/drive/folders/${ENV_DEFAULT_DRIVE_FOLDER_ID}`
    : '',
  lastSyncedAt: null,
  autoSyncEnabled: true,
  autoSyncIntervalSec: ENV_REALTIME_SYNC_SECONDS,
};

function loadSavedSyncConfig(): WorkspaceSyncConfig {
  let base: WorkspaceSyncConfig = { ...EMPTY_SYNC_CONFIG };
  try {
    const raw = localStorage.getItem(SYNC_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorkspaceSyncConfig>;
      base = {
        ...EMPTY_SYNC_CONFIG,
        ...parsed,
        spreadsheetId: parsed.spreadsheetId || ENV_DEFAULT_SPREADSHEET_ID,
        driveFolderId: parsed.driveFolderId || ENV_DEFAULT_DRIVE_FOLDER_ID,
        autoSyncEnabled: parsed.autoSyncEnabled ?? true,
        autoSyncIntervalSec: parsed.autoSyncIntervalSec || ENV_REALTIME_SYNC_SECONDS,
      };
    }
  } catch {
    // ignore storage errors
  }

  // Optional share-link auto-binding (?sheet=<id>&folder=<id>) for GitHub Pages team links
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const qSheet = (params.get('sheet') || '').trim();
      const qFolder = (params.get('folder') || '').trim();
      if (qSheet && qSheet !== base.spreadsheetId) {
        base = {
          ...base,
          spreadsheetId: qSheet,
          spreadsheetName: 'HSE K3 ERP Spreadsheet',
          spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${qSheet}/edit`,
        };
      }
      if (qFolder && qFolder !== base.driveFolderId) {
        base = {
          ...base,
          driveFolderId: qFolder,
          driveFolderName: 'Arsip HSE K3 Google Drive',
          driveFolderUrl: `https://drive.google.com/drive/folders/${qFolder}`,
        };
      }
    }
  } catch {
    // ignore URL parse errors
  }

  return base;
}

function loadSavedSession(): AppSession | null {
  try {
    const raw = localStorage.getItem(APP_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppSession>;
    if (!parsed.username || !parsed.role || !parsed.displayName) return null;
    return {
      username: parsed.username,
      role: normalizeUserRole(parsed.role),
      displayName: parsed.displayName,
      email: parsed.email || `${parsed.username}@hse-k3.local`,
      mode: parsed.mode === 'google' ? 'google' : 'local',
    };
  } catch {
    return null;
  }
}

function saveSession(next: AppSession | null): void {
  try {
    if (next) {
      localStorage.setItem(APP_SESSION_KEY, JSON.stringify(next));
    } else {
      localStorage.removeItem(APP_SESSION_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

function loadSavedTab(): AppTab {
  try {
    const raw = localStorage.getItem(ACTIVE_TAB_KEY) as AppTab | null;
    const allowed: AppTab[] = [
      'dashboard',
      'ketersediaan',
      'audit_smk3',
      'permintaan',
      'pembelian_p2b',
      'masuk',
      'keluar',
      'penarikan',
      'pdf',
      'referensi',
      'admin',
      'sync',
    ];
    return raw && allowed.includes(raw) ? raw : 'dashboard';
  } catch {
    return 'dashboard';
  }
}

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  group: 'Pemantauan & Audit' | 'Operasional Posko APD' | 'Tata Kelola & Integrasi';
  label: string;
  sectionTitle: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles?: UserRole[];
}> = [
  {
    id: 'dashboard',
    group: 'Pemantauan & Audit',
    label: 'Stok Ready & Cut-Off',
    sectionTitle: 'Stok APD Ready, Nomor OK & Rekap Cut-Off (Tgl 1–31)',
    icon: BarChart3,
  },
  {
    id: 'ketersediaan',
    group: 'Pemantauan & Audit',
    label: 'Cek Stok Ready & Kosong',
    sectionTitle: 'Ketersediaan Stok APD Otomatis (Ready vs Tidak Ada)',
    icon: PackageCheck,
  },
  {
    id: 'audit_smk3',
    group: 'Pemantauan & Audit',
    label: 'Audit SMK3 (166)',
    sectionTitle: 'Kepatuhan Audit SMK3 — Tingkat Lanjutan (166 Kriteria)',
    icon: ClipboardCheck,
    allowedRoles: ['PIC_APD', 'ADMIN_IT_K3'],
  },
  {
    id: 'permintaan',
    group: 'Operasional Posko APD',
    label: 'Permintaan Stok',
    sectionTitle: 'Permintaan Stok APD (Safety Officer → PIC APD)',
    icon: ClipboardList,
  },
  {
    id: 'pembelian_p2b',
    group: 'Operasional Posko APD',
    label: 'Rekap Pembelian P2B',
    sectionTitle: 'Rekapan Pembelian P2B, Kedatangan Parsial & Kekurangan Barang',
    icon: Truck,
  },
  {
    id: 'masuk',
    group: 'Operasional Posko APD',
    label: 'Stok Masuk (PP & Riksama)',
    sectionTitle: 'Pembelian PP ke P2B, Stok Masuk & Riksama (SMK3 6.1.6)',
    icon: ArrowDownToLine,
    allowedRoles: ['PIC_APD', 'ADMIN_IT_K3'],
  },
  {
    id: 'keluar',
    group: 'Operasional Posko APD',
    label: 'Penukaran & Distribusi',
    sectionTitle: 'Sistem Penukaran & Distribusi APD — Cek Badge / NIK KTP (SMK3 6.1.7–6.1.8)',
    icon: ArrowUpFromLine,
  },
  {
    id: 'penarikan',
    group: 'Operasional Posko APD',
    label: 'Penarikan APD Lama',
    sectionTitle: 'Penarikan & Pemusnahan APD Lama (6.1.8)',
    icon: Recycle,
  },
  {
    id: 'pdf',
    group: 'Operasional Posko APD',
    label: 'Cetak PDF Resmi',
    sectionTitle: 'Dokumen PDF Resmi Audit SMK3',
    icon: FileText,
  },
  {
    id: 'referensi',
    group: 'Tata Kelola & Integrasi',
    label: 'Edit Data Referensi',
    sectionTitle: 'Edit Data Referensi — Kode OK, Unit Kerja, PIC & Kode Barang APD',
    icon: Database,
    allowedRoles: ['PIC_APD', 'ADMIN_IT_K3'],
  },
  {
    id: 'admin',
    group: 'Tata Kelola & Integrasi',
    label: 'Akun, Kuota & Master',
    sectionTitle: 'Akun Login, Kuota (1x/2x), Master Data & Audit Log',
    icon: Settings,
    allowedRoles: ['ADMIN_IT_K3'],
  },
  {
    id: 'sync',
    group: 'Tata Kelola & Integrasi',
    label: 'Sinkronisasi Google',
    sectionTitle: 'Sinkronisasi Google Sheets & Drive',
    icon: Cloud,
  },
];

export default function App() {
  const [session, setSessionState] = useState<AppSession | null>(() => loadSavedSession());
  const [activeTab, setActiveTabState] = useState<AppTab>(() => loadSavedTab());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [lobbyMode, setLobbyMode] = useState(false);

  const setSession = useCallback(
    (updater: AppSession | null | ((prev: AppSession | null) => AppSession | null)) => {
      setSessionState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        saveSession(next);
        return next;
      });
    },
    []
  );

  const setActiveTab = useCallback((tab: AppTab) => {
    setActiveTabState(tab);
    try {
      localStorage.setItem(ACTIVE_TAB_KEY, tab);
    } catch {
      // ignore
    }
  }, []);

  // Google Auth state (access token kept strictly in memory via googleAuth.ts + React state)
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Google Workspace Sync configuration
  const [syncConfig, setSyncConfig] = useState<WorkspaceSyncConfig>(() => loadSavedSyncConfig());
  const [isSyncing, setIsSyncing] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  // Main HSE Dataset (hydrates persisted local master references, stock requests, masuk PP, & keluar logs)
  const [dataset, setDataset] = useState<HseDataset>(() => {
    const initial = createInitialDataset();
    const storedRequests = loadStoredPermintaan();
    const storedKeluar = loadStoredKeluar();
    const storedMasuk = loadStoredMasuk();
    const storedMasterOK = loadStoredMasterOK();
    const storedMasterAPD = loadStoredMasterAPD();
    const storedPekerja = loadStoredMasterPekerja();
    return {
      ...initial,
      ...(storedMasterOK ? { masterOK: storedMasterOK } : {}),
      ...(storedMasterAPD ? { masterAPD: storedMasterAPD } : {}),
      ...(storedPekerja ? { pekerja: storedPekerja } : {}),
      ...(storedRequests ? { permintaanStok: storedRequests } : {}),
      ...(storedKeluar ? { keluar: storedKeluar } : {}),
      ...(storedMasuk ? { masuk: storedMasuk } : {}),
    };
  });

  // Cross-tab prefill states
  const [prefillRequestApd, setPrefillRequestApd] = useState<string | null>(null);
  const [prefillMasukRequest, setPrefillMasukRequest] = useState<PermintaanStok | null>(null);
  const [prefillMasukApd, setPrefillMasukApd] = useState<string | null>(null);
  const [initialArrivalPp, setInitialArrivalPp] = useState<string | null>(null);

  // Admin K3 custom APD catalog images (persisted locally for TV Lobby Catalog)
  const [catalogImages, setCatalogImages] = useState<Record<string, string>>(() =>
    loadCatalogImages()
  );

  // Global Dashboard & Penarikan filters
  const [bulan, setBulan] = useState(() => new Date().toISOString().slice(0, 7));
  const [dept, setDept] = useState('SEMUA');
  const [unit, setUnit] = useState('SEMUA');
  const [ok, setOk] = useState('SEMUA');

  // Last generated Rekap PDF link
  const [lastRekapPdf, setLastRekapPdf] = useState<{ fileName: string; url?: string } | null>(null);

  // Confirmation modal & toast notifications
  const [confirmRequest, setConfirmRequest] = useState<ConfirmDialogRequest | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const persistSyncConfig = useCallback((next: WorkspaceSyncConfig) => {
    setSyncConfig(next);
    try {
      localStorage.setItem(SYNC_PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota issues
    }
  }, []);

  const handleApiError = useCallback(
    (err: unknown, fallbackMsg: string) => {
      if (err instanceof GoogleApiError && err.status === 401) {
        setAccessToken(null);
        notify('error', 'Sesi akses Google berakhir. Silakan klik Sign in with Google kembali.');
        return;
      }
      const msg = err instanceof Error ? err.message : fallbackMsg;
      notify('error', msg);
    },
    [notify]
  );

  // Initialize IT-managed login accounts from localStorage or defaults
  useEffect(() => {
    let active = true;
    const initAccounts = async () => {
      const stored = loadStoredAccounts();
      const loadedAccounts =
        stored && stored.length > 0
          ? await hydrateStoredAccounts(stored)
          : await createDefaultAccounts();

      saveStoredAccounts(loadedAccounts);
      if (!active) return;

      setDataset((prev) => ({ ...prev, accounts: loadedAccounts }));

      // Validate persisted session is still active in managed accounts
      const saved = loadSavedSession();
      if (saved) {
        const matched = loadedAccounts.find(
          (a) => a.Username.toLowerCase() === saved.username.toLowerCase()
        );
        if (!matched || !matched.Aktif) {
          setSession(null);
        } else {
          // Guard restricted tabs on refresh based on role
          const savedTab = loadSavedTab();
          if (matched.Role !== 'ADMIN_IT_K3' && savedTab === 'admin') {
            setActiveTab('dashboard');
          } else if (
            matched.Role === 'SAFETY_OFFICER' &&
            (savedTab === 'masuk' || savedTab === 'audit_smk3' || savedTab === 'referensi')
          ) {
            setActiveTab('dashboard');
          }
        }
      }
    };
    initAccounts();
    return () => {
      active = false;
    };
  }, [setSession, setActiveTab]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setAccessToken(token);
      },
      (maybeUser) => {
        setUser(maybeUser);
        setAccessToken(null);
      }
    );
    return unsubscribe;
  }, []);

  const isSheetsConnected = Boolean(accessToken && syncConfig.spreadsheetId);
  const isDriveConnected = Boolean(accessToken);
  const activeRole: UserRole = session?.role || 'PIC_APD';
  const currentUserEmail = user?.email || session?.email || 'petugas@hse-k3.local';

  const lastRealtimePullRef = useRef<number>(0);

  // Pull data from connected Google Spreadsheet (safe non-destructive merge when running in real-time background mode)
  const pullFromSheets = useCallback(
    async (tokenOverride?: string, sheetIdOverride?: string, silent = false) => {
      const token = tokenOverride || accessToken;
      const sheetId = sheetIdOverride || syncConfig.spreadsheetId;
      if (!token || !sheetId) return;

      lastRealtimePullRef.current = Date.now();
      if (!silent) {
        setIsSyncing(true);
      }
      try {
        const pulled = await pullAllFromSheets(token, sheetId);
        setDataset((prev) => {
          if (silent) {
            const { merged } = mergeDatasetsBidirectional(prev, pulled);
            const finalMasterOK = merged.masterOK.length > 0 ? merged.masterOK : prev.masterOK;
            const finalMasterAPD = merged.masterAPD.length > 0 ? merged.masterAPD : prev.masterAPD;
            const finalAccounts = merged.accounts.length > 0 ? merged.accounts : prev.accounts;
            if (finalAccounts.length > 0) saveStoredAccounts(finalAccounts);
            saveStoredMasterOK(finalMasterOK);
            saveStoredMasterAPD(finalMasterAPD);
            saveStoredMasterPekerja(merged.pekerja);
            saveStoredPermintaan(merged.permintaanStok);
            saveStoredKeluar(merged.keluar);
            saveStoredMasuk(merged.masuk);
            return {
              ...merged,
              masterOK: finalMasterOK,
              masterAPD: finalMasterAPD,
              accounts: finalAccounts,
            };
          }

          const mergedAccounts =
            pulled.accounts && pulled.accounts.length > 0 ? pulled.accounts : prev.accounts;
          const mergedPermintaan =
            pulled.permintaanStok && pulled.permintaanStok.length > 0
              ? pulled.permintaanStok
              : prev.permintaanStok;
          const mergedMasterOK =
            pulled.masterOK && pulled.masterOK.length > 0 ? pulled.masterOK : prev.masterOK;
          const mergedMasterAPD =
            pulled.masterAPD && pulled.masterAPD.length > 0 ? pulled.masterAPD : prev.masterAPD;
          if (mergedAccounts.length > 0) {
            saveStoredAccounts(mergedAccounts);
          }
          saveStoredMasterOK(mergedMasterOK);
          saveStoredMasterAPD(mergedMasterAPD);
          saveStoredMasterPekerja(pulled.pekerja);
          saveStoredPermintaan(mergedPermintaan);
          saveStoredKeluar(pulled.keluar);
          saveStoredMasuk(pulled.masuk);
          return {
            ...pulled,
            masterOK: mergedMasterOK,
            masterAPD: mergedMasterAPD,
            accounts: mergedAccounts,
            permintaanStok: mergedPermintaan,
          };
        });
        const nowIso = new Date().toISOString();
        setSyncConfig((prev) => {
          const updated = { ...prev, lastSyncedAt: nowIso };
          try {
            localStorage.setItem(SYNC_PREFS_KEY, JSON.stringify(updated));
          } catch {
            // ignore
          }
          return updated;
        });
        if (!silent) {
          notify('success', 'Data berhasil disinkronkan dari Google Spreadsheet.');
        }
      } catch (err) {
        if (!silent || (err instanceof GoogleApiError && err.status === 401)) {
          handleApiError(err, 'Gagal menarik data dari Google Spreadsheet.');
        }
      } finally {
        if (!silent) {
          setIsSyncing(false);
        }
      }
    },
    [accessToken, syncConfig.spreadsheetId, notify, handleApiError]
  );

  // Real-time background sync engine: polls Google Sheets periodically + refreshes immediately when returning to the tab
  useEffect(() => {
    const autoEnabled = syncConfig.autoSyncEnabled !== false;
    if (!accessToken || !syncConfig.spreadsheetId || !autoEnabled) return;

    const intervalMs = Math.max(15, syncConfig.autoSyncIntervalSec || 30) * 1000;

    const runSilentSync = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (isSyncing || isMutating) return;
      if (Date.now() - lastRealtimePullRef.current < 8000) return;
      void pullFromSheets(accessToken, syncConfig.spreadsheetId, true);
    };

    const timer = window.setInterval(runSilentSync, intervalMs);
    const onFocusOrVisible = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        runSilentSync();
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [
    accessToken,
    syncConfig.spreadsheetId,
    syncConfig.autoSyncEnabled,
    syncConfig.autoSyncIntervalSec,
    isSyncing,
    isMutating,
    pullFromSheets,
  ]);

  const handleUpdateAutoSync = useCallback(
    (enabled: boolean, intervalSec?: number) => {
      persistSyncConfig({
        ...syncConfig,
        autoSyncEnabled: enabled,
        autoSyncIntervalSec: intervalSec ?? syncConfig.autoSyncIntervalSec ?? 30,
      });
      notify(
        'info',
        enabled
          ? `Sinkronisasi real-time aktif (otomatis setiap ${intervalSec ?? syncConfig.autoSyncIntervalSec ?? 30} detik & saat kembali ke tab).`
          : 'Sinkronisasi otomatis real-time dijeda. Anda tetap dapat sinkronisasi manual kapan saja.'
      );
    },
    [syncConfig, persistSyncConfig, notify]
  );

  // Connect Google Workspace from inside the logged-in workspace
  const handleGoogleLogin = async (roleOverride?: UserRole) => {
    const targetRole: UserRole = roleOverride || session?.role || 'ADMIN_IT_K3';
    setIsLoggingIn(true);
    try {
      const { user: authedUser, accessToken: token } = await googleSignIn();
      setUser(authedUser);
      setAccessToken(token);
      setSession((prev) =>
        prev
          ? { ...prev, email: authedUser.email || prev.email, mode: 'google' }
          : {
              username: authedUser.email || 'google.user',
              role: targetRole,
              displayName: authedUser.displayName || getRoleLabel(targetRole),
              email: authedUser.email || 'user@google.com',
              mode: 'google',
            }
      );
      notify('success', `Terhubung ke Google Workspace (${authedUser.email}).`);

      if (syncConfig.spreadsheetId) {
        try {
          const sheetMeta = await ensureHseSpreadsheetStructure(token, syncConfig.spreadsheetId);
          let folderName = syncConfig.driveFolderName;
          let folderUrl = syncConfig.driveFolderUrl;
          if (syncConfig.driveFolderId) {
            try {
              const folderMeta = await getDriveFolderMetadata(token, syncConfig.driveFolderId);
              folderName = folderMeta.name;
              folderUrl =
                folderMeta.webViewLink ||
                `https://drive.google.com/drive/folders/${syncConfig.driveFolderId}`;
            } catch {
              // keep existing metadata if folder lookup fails
            }
          }
          persistSyncConfig({
            ...syncConfig,
            spreadsheetName: sheetMeta.title,
            spreadsheetUrl: sheetMeta.spreadsheetUrl,
            driveFolderName: folderName,
            driveFolderUrl: folderUrl,
            lastSyncedAt: new Date().toISOString(),
          });
          await pullFromSheets(token, syncConfig.spreadsheetId, true);
          notify(
            'info',
            `Terkoneksi otomatis & real-time ke "${sheetMeta.title}".`
          );
        } catch {
          await pullFromSheets(token, syncConfig.spreadsheetId, true);
          notify(
            'info',
            `Data otomatis disinkronkan dari "${syncConfig.spreadsheetName || 'Google Spreadsheet'}".`
          );
        }
      } else if (targetRole === 'ADMIN_IT_K3') {
        setActiveTab('sync');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.';
      notify('error', msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Front Login Portal authentication using IT-managed Username & Password
  const handleCredentialsLogin = async (
    role: UserRole,
    username: string,
    password: string
  ): Promise<string | null> => {
    const accounts =
      dataset.accounts.length > 0
        ? dataset.accounts
        : loadStoredAccounts() || (await createDefaultAccounts());

    const found = accounts.find(
      (a) => a.Username.toLowerCase() === username.toLowerCase()
    );

    if (!found) {
      return 'Username tidak ditemukan. Periksa kembali atau hubungi Admin K3.';
    }
    if (!found.Aktif) {
      return 'Akun ini sedang dinonaktifkan oleh Admin K3.';
    }
    if (found.Role !== role) {
      return `Akun "${found.Username}" terdaftar sebagai ${getRoleLabel(found.Role)}. Pilih peran yang sesuai.`;
    }

    const valid = await verifyPassword(password, found.Password_Hash);
    if (!valid) {
      return 'Password salah. Hubungi Admin K3 jika perlu reset password.';
    }

    setSession({
      username: found.Username,
      role: found.Role,
      displayName: found.Nama_Lengkap,
      email: user?.email || `${found.Username}@hse-k3.local`,
      mode: accessToken ? 'google' : 'local',
    });
    setActiveTab('dashboard');
    notify(
      'success',
      `Selamat datang, ${found.Nama_Lengkap} (${getRoleLabel(found.Role)}).`
    );
    return null;
  };

  const handleGoogleLogout = async () => {
    await logoutGoogle();
    setUser(null);
    setAccessToken(null);
    notify('info', 'Koneksi akun Google Workspace telah diputus.');
  };

  const handleSessionExit = async () => {
    if (accessToken || user) {
      await logoutGoogle();
      setUser(null);
      setAccessToken(null);
    }
    setSession(null);
    setActiveTab('dashboard');
    setMobileNavOpen(false);
  };

  // 1-Click Auto Create ERP Spreadsheet (12 Tabs) + Organized Drive Folder Tree (Category/Year/Month)
  const handleAutoCreateWorkspace = async (
    includeSeedData: boolean,
    spreadsheetTitle = DEFAULT_SPREADSHEET_NAME,
    driveFolderTitle = DEFAULT_DRIVE_FOLDER_NAME
  ) => {
    if (!accessToken) {
      notify('error', 'Silakan masuk dengan Google terlebih dahulu.');
      return;
    }
    setIsSyncing(true);
    try {
      const rootFolder = await createDriveFolder(accessToken, driveFolderTitle);
      await provisionStructuredDriveTree(accessToken, rootFolder.id);

      const seedData = includeSeedData
        ? {
            ...createInitialDataset(currentUserEmail),
            masterOK: dataset.masterOK,
            masterAPD: dataset.masterAPD,
            pekerja: dataset.pekerja,
            masuk: dataset.masuk,
            keluar: dataset.keluar,
            accounts: dataset.accounts,
            permintaanStok: dataset.permintaanStok,
          }
        : {
            masterOK: [],
            masterAPD: [],
            pekerja: [],
            masuk: [],
            keluar: [],
            kuotaConfig: [],
            auditLog: [],
            accounts: dataset.accounts,
            permintaanStok: dataset.permintaanStok,
          };
      const createdSheet = await createHseSpreadsheet(
        accessToken,
        spreadsheetTitle,
        seedData,
        rootFolder.id
      );

      const nextConfig: WorkspaceSyncConfig = {
        spreadsheetId: createdSheet.spreadsheetId,
        spreadsheetName: createdSheet.title,
        spreadsheetUrl: createdSheet.spreadsheetUrl,
        driveFolderId: rootFolder.id,
        driveFolderName: rootFolder.name,
        driveFolderUrl:
          rootFolder.webViewLink || `https://drive.google.com/drive/folders/${rootFolder.id}`,
        lastSyncedAt: new Date().toISOString(),
      };
      persistSyncConfig(nextConfig);

      const fresh = await pullAllFromSheets(accessToken, createdSheet.spreadsheetId);
      setDataset(fresh);
      notify(
        'success',
        'Spreadsheet ERP (12 tab + formula live) dan folder Google Drive terstruktur (Tahun/Bulan) berhasil dibuat dan terhubung.'
      );
    } catch (err) {
      handleApiError(err, 'Gagal membuat Google Spreadsheet dan folder Drive.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Connect Existing Spreadsheet & Drive Folder
  const handleConnectExisting = async (spreadsheetId: string, driveFolderId: string) => {
    if (!accessToken) {
      notify('error', 'Silakan masuk dengan Google terlebih dahulu.');
      return;
    }
    setIsSyncing(true);
    try {
      const sheetMeta = await ensureHseSpreadsheetStructure(accessToken, spreadsheetId);
      let folderName = '';
      let folderUrl = '';
      if (driveFolderId) {
        const folderMeta = await getDriveFolderMetadata(accessToken, driveFolderId);
        folderName = folderMeta.name;
        folderUrl =
          folderMeta.webViewLink || `https://drive.google.com/drive/folders/${driveFolderId}`;
        await provisionStructuredDriveTree(accessToken, driveFolderId);
      }

      const nextConfig: WorkspaceSyncConfig = {
        spreadsheetId,
        spreadsheetName: sheetMeta.title,
        spreadsheetUrl: sheetMeta.spreadsheetUrl,
        driveFolderId,
        driveFolderName: folderName,
        driveFolderUrl: folderUrl,
        lastSyncedAt: new Date().toISOString(),
      };
      persistSyncConfig(nextConfig);

      const pulled = await pullAllFromSheets(accessToken, spreadsheetId);
      setDataset(pulled);
      notify(
        'success',
        sheetMeta.createdTabs.length > 0
          ? `Terhubung ke "${sheetMeta.title}". Ditambahkan ${sheetMeta.createdTabs.length} tab standar ERP HSE K3.`
          : `Terhubung dan disinkronkan dengan "${sheetMeta.title}".`
      );
    } catch (err) {
      handleApiError(err, 'Gagal menghubungkan ke Spreadsheet atau folder Google Drive.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Push full local dataset to connected Google Spreadsheet + refresh 3 live ERP formula tabs
  const handlePushLocalToSheets = async () => {
    if (!accessToken || !syncConfig.spreadsheetId) return;
    setIsSyncing(true);
    try {
      await ensureHseSpreadsheetStructure(accessToken, syncConfig.spreadsheetId);
      await pushFullDatasetToSheets(accessToken, syncConfig.spreadsheetId, dataset);
      await syncEnterpriseErpSheets(accessToken, syncConfig.spreadsheetId, dataset);
      persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
      notify('success', 'Seluruh 9 tab data dan 3 tab Dashboard ERP berformula di Google Spreadsheet berhasil diperbarui.');
    } catch (err) {
      handleApiError(err, 'Gagal mengirim data ke Google Spreadsheet.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Helper to create audit entry
  const buildAuditEntry = useCallback(
    (aksi: string, detail: Record<string, unknown>): AuditLogEntry => ({
      Timestamp: new Date().toISOString(),
      User_Email: currentUserEmail,
      Role: activeRole,
      Aksi: aksi,
      Detail_JSON: JSON.stringify(detail),
    }),
    [currentUserEmail, activeRole]
  );

  // 1-Click Bidirectional Sync (Pull edits from Sheets + Merge with Web App + Push 9 data tabs + Refresh 3 ERP formula tabs)
  const handleBidirectionalSync = async () => {
    if (!accessToken || !syncConfig.spreadsheetId) {
      notify('error', 'Hubungkan Google Spreadsheet terlebih dahulu pada menu Sinkronisasi Google.');
      return;
    }
    setIsSyncing(true);
    try {
      await ensureHseSpreadsheetStructure(accessToken, syncConfig.spreadsheetId);
      const remote = await pullAllFromSheets(accessToken, syncConfig.spreadsheetId);
      const { merged, stats } = mergeDatasetsBidirectional(dataset, remote);
      const syncAudit = buildAuditEntry('SYNC_BIDIRECTIONAL_ERP', {
        pulled_from_sheets: stats.pulledFromSheets,
        pushed_from_web: stats.pushedFromWeb,
        spreadsheet: syncConfig.spreadsheetName || syncConfig.spreadsheetId,
      });
      const finalDataset: HseDataset = {
        ...merged,
        auditLog: [...merged.auditLog, syncAudit],
      };

      await pushFullDatasetToSheets(accessToken, syncConfig.spreadsheetId, finalDataset);
      await syncEnterpriseErpSheets(accessToken, syncConfig.spreadsheetId, finalDataset);

      saveStoredMasterOK(finalDataset.masterOK);
      saveStoredMasterAPD(finalDataset.masterAPD);
      saveStoredMasterPekerja(finalDataset.pekerja);
      saveStoredPermintaan(finalDataset.permintaanStok);
      saveStoredMasuk(finalDataset.masuk);
      saveStoredKeluar(finalDataset.keluar);
      if (finalDataset.accounts.length > 0) {
        saveStoredAccounts(finalDataset.accounts);
      }

      setDataset(finalDataset);
      persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
      notify(
        'success',
        `Sinkronisasi 2-Arah selesai! ${stats.pulledFromSheets} data ditarik dari Sheets, ${stats.pushedFromWeb} data dikirim dari Web App, dan 3 tab Dashboard ERP diperbarui.`
      );
    } catch (err) {
      handleApiError(err, 'Gagal menjalankan sinkronisasi 2-arah dengan Google Spreadsheet.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Refresh & Format the 3 Executive ERP Formula Tabs in Google Sheets
  const handleFormatErpSpreadsheet = async () => {
    if (!accessToken || !syncConfig.spreadsheetId) return;
    setIsSyncing(true);
    try {
      await ensureHseSpreadsheetStructure(accessToken, syncConfig.spreadsheetId);
      await syncEnterpriseErpSheets(accessToken, syncConfig.spreadsheetId, dataset);
      persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
      notify(
        'success',
        '3 Tab Eksekutif ERP (Dashboard Stok, Rekap P2B, Audit SMK3) beserta formula live & tata warna profesional berhasil diperbarui.'
      );
    } catch (err) {
      handleApiError(err, 'Gagal memperbarui format & formula ERP Spreadsheet.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Provision structured Year/Month Google Drive archive folders
  const handleProvisionDriveFolders = async () => {
    if (!accessToken || !syncConfig.driveFolderId) {
      notify('error', 'Pilih Folder Induk Google Drive terlebih dahulu.');
      return;
    }
    setIsSyncing(true);
    try {
      await provisionStructuredDriveTree(accessToken, syncConfig.driveFolderId);
      notify(
        'success',
        'Struktur 5 folder arsip Google Drive (01_Dokumen_PP_P2B s.d. 05_Penarikan_Pemusnahan_SMK3 + Tahun/Bulan) berhasil ditata rapi.'
      );
    } catch (err) {
      handleApiError(err, 'Gagal menata struktur folder Google Drive.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Confirmation wrapper for Top Header 1-Click Update Sheets button
  const requestBidirectionalSyncConfirm = () => {
    setConfirmRequest({
      title: 'Update & Sinkronkan 2-Arah (Web App ⇄ Google Sheets)?',
      description:
        'Sistem akan menarik perubahan manual dari Google Spreadsheet, menggabungkannya dengan data Web App tanpa saling menimpa, lalu memperbarui seluruh 9 tab data dan 3 tab Dashboard ERP berformula live.',
      details: [
        `Spreadsheet: ${syncConfig.spreadsheetName || syncConfig.spreadsheetId}`,
        'Edit manual dari Google Sheets otomatis masuk ke Web App',
        'Update dari Web App & formula 00_DASHBOARD_ERP_STOK / 01_REKAP_PEMBELIAN_P2B / 02_AUDIT_SMK3_ISO45001 langsung tersinkron',
      ],
      confirmLabel: 'Update & Sinkronkan',
      onConfirm: handleBidirectionalSync,
    });
  };

  // Rekap Cut-Off calculation
  const rekapRows = useMemo(
    () => computeRekapCutoff(dataset, bulan, dept, unit, ok),
    [dataset, bulan, dept, unit, ok]
  );

  // Live SMK3 166-Criteria & ISO 45001 compliance evaluation
  const smk3Summary = useMemo(
    () =>
      evaluateSmk3Compliance(dataset, rekapRows, {
        isSheetsConnected,
        isDriveConnected,
      }),
    [dataset, rekapRows, isSheetsConnected, isDriveConnected]
  );

  // Submit Multi-Item PP Procurement & BA Riksama (gated by Confirmation Modal)
  const handleSubmitMasuk = (input: StokMasukSubmitInput, onReset: () => void) => {
    const batchBaseId = formatTimestampId('IN');
    const safePpTag = (input.no_pp || batchBaseId).replace(/[^a-zA-Z0-9-_]/g, '-');
    const statusRiksama: StatusRiksama = input.verified_hse
      ? 'LULUS_RIKSAMA'
      : 'KARANTINA_BELUM_VERIF';
    const totalBatchOrdered = input.items.reduce(
      (sum, item) => sum + (item.qty_dipesan ?? item.qty_masuk),
      0
    );
    const totalBatchQty = input.items.reduce((sum, item) => sum + item.qty_masuk, 0);
    const totalBatchShortage = Math.max(0, totalBatchOrdered - totalBatchQty);

    const executeSave = async () => {
      setIsMutating(true);
      try {
        let linkPP = '';
        let namaFilePP = input.filePP ? input.filePP.name : '';
        let linkRiksama = '';
        let namaFileRiksama = input.fileRiksama ? input.fileRiksama.name : '';

        if (input.filePP) {
          const ppFile = isImageFile(input.filePP)
            ? await convertImagesToStampedPdfFile([input.filePP], {
                docType: 'PP',
                docNumber: input.no_pp || batchBaseId,
                tanggal: input.tanggal_masuk,
                kodeOk: input.kode_ok,
                unitKerja: input.unit_kerja,
              })
            : input.filePP;
          namaFilePP = ppFile.name;
          if (accessToken) {
            const uploaded = await uploadFileToDrive(
              accessToken,
              ppFile,
              ppFile.name.startsWith('PP_') ? ppFile.name : `PP_${safePpTag}_${ppFile.name}`,
              syncConfig.driveFolderId || undefined,
              syncConfig.driveFolderId
                ? buildArchiveDrivePath('01_Dokumen_PP_P2B', input.tanggal_masuk)
                : undefined
            );
            linkPP = uploaded.webViewLink;
          } else {
            linkPP = await fileToLocalViewUrl(ppFile);
          }
        }

        if (input.fileRiksama) {
          const rikFile = isImageFile(input.fileRiksama)
            ? await convertImagesToStampedPdfFile([input.fileRiksama], {
                docType: 'RIKSAMA',
                docNumber: input.no_pp || batchBaseId,
                tanggal: input.tanggal_masuk,
                kodeOk: input.kode_ok,
                unitKerja: input.unit_kerja,
              })
            : input.fileRiksama;
          namaFileRiksama = rikFile.name;
          if (accessToken) {
            const uploaded = await uploadFileToDrive(
              accessToken,
              rikFile,
              rikFile.name.startsWith('RIKSAMA_')
                ? rikFile.name
                : `RIKSAMA_${safePpTag}_${rikFile.name}`,
              syncConfig.driveFolderId || undefined,
              syncConfig.driveFolderId
                ? buildArchiveDrivePath('02_BA_Riksama_K3', input.tanggal_masuk)
                : undefined
            );
            linkRiksama = uploaded.webViewLink;
          } else {
            linkRiksama = await fileToLocalViewUrl(rikFile);
          }
        }

        const newRows: TransaksiMasuk[] = input.items.map((item, idx) => {
          const orderedQty = Math.max(1, item.qty_dipesan ?? item.qty_masuk);
          const arrivedQty = Math.max(0, item.qty_masuk);
          const rowVerified = Boolean(input.verified_hse && arrivedQty > 0);
          const rowStatus: StatusRiksama = rowVerified
            ? 'LULUS_RIKSAMA'
            : 'KARANTINA_BELUM_VERIF';
          const initialHistory: KedatanganParsial[] | undefined =
            arrivedQty > 0
              ? [
                  {
                    id: `${formatTimestampId('DTG')}-${String(idx + 1).padStart(2, '0')}`,
                    tanggal: input.tanggal_masuk,
                    qty_datang: arrivedQty,
                    no_surat_jalan: '',
                    keterangan:
                      arrivedQty < orderedQty
                        ? 'Kedatangan awal (sampai sebagian)'
                        : 'Kedatangan awal lengkap',
                    lulus_riksama: rowVerified,
                    nama_file_riksama: namaFileRiksama || undefined,
                    link_riksama: linkRiksama || undefined,
                    input_by: currentUserEmail,
                  },
                ]
              : undefined;

          return {
            ID_Masuk:
              input.items.length > 1
                ? `${batchBaseId}-${String(idx + 1).padStart(2, '0')}`
                : batchBaseId,
            Tanggal_Masuk: input.tanggal_masuk,
            No_PP: input.no_pp,
            No_PO: input.no_po,
            Kode_OK: input.kode_ok,
            Departemen: input.departemen,
            Unit_Kerja: input.unit_kerja,
            Kode_APD: item.kode_apd,
            Qty_Masuk: arrivedQty,
            Qty_Dipesan: orderedQty,
            Vendor_P2B: input.vendor_p2b || '',
            Riwayat_Kedatangan: initialHistory,
            Verified_HSE: rowVerified,
            Status_Riksama: rowStatus,
            Link_Bukti_Beli: linkPP,
            Link_BA_Riksama: linkRiksama,
            Link_PDF: '',
            Input_By: currentUserEmail,
            Uraian_Pekerjaan: input.uraian_pekerjaan,
            Estimasi_Bulan: input.estimasi_bulan,
            Point: input.point || '',
            Nama_File_PP: namaFilePP,
            Nama_File_Riksama: namaFileRiksama,
          };
        });

        const audit = buildAuditEntry('STOK_MASUK_PP_BATCH', {
          no_pp: input.no_pp,
          no_po: input.no_po,
          vendor_p2b: input.vendor_p2b || '',
          item_count: newRows.length,
          total_dipesan: totalBatchOrdered,
          total_datang: totalBatchQty,
          total_kurang: totalBatchShortage,
          status: statusRiksama,
        });

        let updatedLinkedRequest: PermintaanStok | null = null;
        if (input.linked_request_id) {
          const foundReq = dataset.permintaanStok.find(
            (r) => r.ID_Permintaan === input.linked_request_id
          );
          if (foundReq) {
            updatedLinkedRequest = {
              ...foundReq,
              Status: 'SELESAI_MASUK',
              No_PP: input.no_pp || foundReq.No_PP,
              No_PO: input.no_po || foundReq.No_PO,
              Diproses_Oleh: session?.displayName || currentUserEmail,
              Updated_At: new Date().toISOString(),
            };
          }
        }

        if (accessToken && syncConfig.spreadsheetId) {
          await appendRowsToSheet(
            accessToken,
            syncConfig.spreadsheetId,
            SHEET_TABS.TRANSAKSI_MASUK,
            newRows.map(serializeMasuk)
          );
          if (updatedLinkedRequest) {
            const didUpdate = await updateRowByIdInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.PERMINTAAN_STOK,
              updatedLinkedRequest.ID_Permintaan,
              serializePermintaanStok(updatedLinkedRequest)
            );
            if (!didUpdate) {
              await appendRowsToSheet(
                accessToken,
                syncConfig.spreadsheetId,
                SHEET_TABS.PERMINTAAN_STOK,
                [serializePermintaanStok(updatedLinkedRequest)]
              );
            }
          }
          await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
            serializeAudit(audit),
          ]);
          persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
        }

        setDataset((prev) => {
          const nextMasuk = [...prev.masuk, ...newRows];
          saveStoredMasuk(nextMasuk);
          const nextPermintaan = updatedLinkedRequest
            ? prev.permintaanStok.map((r) =>
                r.ID_Permintaan === updatedLinkedRequest!.ID_Permintaan
                  ? updatedLinkedRequest!
                  : r
              )
            : prev.permintaanStok;
          if (updatedLinkedRequest) {
            saveStoredPermintaan(nextPermintaan);
          }
          return {
            ...prev,
            masuk: nextMasuk,
            permintaanStok: nextPermintaan,
            auditLog: [...prev.auditLog, audit],
          };
        });

        onReset();
        notify(
          'success',
          updatedLinkedRequest
            ? `PP ${input.no_pp} (${newRows.length} item · +${totalBatchQty} unit) tersimpan & permintaan ${updatedLinkedRequest.ID_Permintaan} selesai dipenuhi.`
            : isSheetsConnected
              ? `PP ${input.no_pp} (${newRows.length} item · +${totalBatchQty} unit) tersimpan & tersinkronisasi ke Google Sheets.`
              : `PP ${input.no_pp} (${newRows.length} item · +${totalBatchQty} unit) berhasil dicatat.`
        );
      } catch (err) {
        handleApiError(err, 'Gagal menyimpan pengadaan PP & stok masuk.');
      } finally {
        setIsMutating(false);
      }
    };

    const itemSummaryLines = input.items.slice(0, 5).map((item) => {
      const apd = dataset.masterAPD.find((a) => a.Kode_APD === item.kode_apd);
      const ordered = item.qty_dipesan ?? item.qty_masuk;
      const shortage = Math.max(0, ordered - item.qty_masuk);
      return shortage > 0
        ? `${apd?.Nama_Product || item.kode_apd} (Dipesan ${ordered}, Datang ${item.qty_masuk}, Kurang ${shortage} ${apd?.Satuan || 'Unit'})`
        : `${apd?.Nama_Product || item.kode_apd} (+${item.qty_masuk} ${apd?.Satuan || 'Unit'})`;
    });
    if (input.items.length > 5) {
      itemSummaryLines.push(`...dan ${input.items.length - 5} item lainnya`);
    }

    const filesList: string[] = [];
    if (input.filePP) filesList.push(`Dokumen PP: ${input.filePP.name}`);
    if (input.fileRiksama) filesList.push(`Dokumen Riksama: ${input.fileRiksama.name}`);

    setConfirmRequest({
      title: isSheetsConnected
        ? 'Simpan Pengadaan PP ke Google Sheets & Drive?'
        : 'Simpan Rekapan Pembelian PP & Update Stok?',
      description:
        totalBatchShortage > 0
          ? `Nomor PP ${input.no_pp} (${input.items.length} item): Dipesan ${totalBatchOrdered} unit, datang awal ${totalBatchQty} unit, kekurangan ${totalBatchShortage} unit menunggu pengiriman susulan.`
          : `Nomor PP ${input.no_pp} berisi ${input.items.length} jenis barang (total +${totalBatchQty} unit) dengan status ${statusRiksama === 'LULUS_RIKSAMA' ? 'Lulus Riksama (langsung masuk Stok Ready)' : 'Menunggu Riksama'}.`,
      details: [
        `Unit / OK: ${input.unit_kerja} (OK ${input.kode_ok})`,
        ...itemSummaryLines,
        ...(input.linked_request_id
          ? [`Menyelesaikan permintaan Safety Officer: ${input.linked_request_id}`]
          : []),
        ...(isSheetsConnected
          ? [`Target Sheet: ${syncConfig.spreadsheetName} (Tab Transaksi_Masuk & Audit_Log)`]
          : []),
        ...filesList,
      ],
      confirmLabel: isSheetsConnected ? 'Simpan & Sinkronkan' : 'Simpan PP',
      onConfirm: executeSave,
    });
  };

  // Safety Officer: Create Stock Request to PIC APD
  const handleCreatePermintaan = (input: CreatePermintaanInput, onReset: () => void) => {
    const idReq = formatTimestampId('REQ');
    setConfirmRequest({
      title: isSheetsConnected
        ? 'Kirim Permintaan Stok APD ke PIC APD & Google Sheets?'
        : 'Kirim Permintaan Stok APD ke PIC APD?',
      description: `Permintaan ${idReq} (${input.kode_apd}, ${input.qty_diminta} unit untuk OK ${input.kode_ok}) akan masuk ke daftar pengadaan PIC APD.`,
      details: [
        `Unit / OK: OK ${input.kode_ok} — ${input.unit_kerja}`,
        `Prioritas: ${input.prioritas}`,
        `Catatan: ${input.catatan_safety}`,
      ],
      confirmLabel: 'Kirim Permintaan',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const newReq: PermintaanStok = {
            ID_Permintaan: idReq,
            Tanggal_Permintaan: input.tanggal,
            Pemohon_Username: session?.username || 'safety.officer',
            Pemohon_Nama: session?.displayName || 'Safety Officer',
            Kode_OK: input.kode_ok,
            Departemen: input.departemen,
            Unit_Kerja: input.unit_kerja,
            Kode_APD: input.kode_apd,
            Qty_Diminta: input.qty_diminta,
            Prioritas: input.prioritas,
            Catatan_Safety: input.catatan_safety,
            Status: 'MENUNGGU_PIC',
            No_PP: '',
            No_PO: '',
            Catatan_PIC: '',
            Diproses_Oleh: '',
            Updated_At: new Date().toISOString(),
          };
          const audit = buildAuditEntry('PERMINTAAN_STOK', {
            id: idReq,
            kode_ok: input.kode_ok,
            apd: input.kode_apd,
            qty: input.qty_diminta,
            prioritas: input.prioritas,
          });

          if (accessToken && syncConfig.spreadsheetId) {
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.PERMINTAAN_STOK,
              [serializePermintaanStok(newReq)]
            );
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
            persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
          }

          setDataset((prev) => {
            const nextPermintaan = [...prev.permintaanStok, newReq];
            saveStoredPermintaan(nextPermintaan);
            return {
              ...prev,
              permintaanStok: nextPermintaan,
              auditLog: [...prev.auditLog, audit],
            };
          });

          onReset();
          notify(
            'success',
            `Permintaan ${idReq} berhasil dikirim ke PIC APD untuk diproses pembeliannya.`
          );
        } catch (err) {
          handleApiError(err, 'Gagal mengirim permintaan stok.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // PIC APD / Admin K3: Process or Reject Safety Officer Stock Request
  const handleProcessPermintaan = (
    req: PermintaanStok,
    updates: {
      status: StatusPermintaanStok;
      no_pp: string;
      no_po: string;
      catatan_pic: string;
    },
    onDone: () => void
  ) => {
    const isReject = updates.status === 'DITOLAK';
    setConfirmRequest({
      title: isReject
        ? `Tolak Permintaan ${req.ID_Permintaan}?`
        : `Proses Pembelian Permintaan ${req.ID_Permintaan}?`,
      description: isReject
        ? `Permintaan dari ${req.Pemohon_Nama} akan ditandai Ditolak dengan catatan alasan dari PIC APD.`
        : `Status permintaan dari ${req.Pemohon_Nama} akan diubah menjadi Proses Pembelian (PP: ${updates.no_pp || '-'}, PO: ${updates.no_po || '-'}).`,
      confirmLabel: isReject ? 'Tolak Permintaan' : 'Simpan Proses Pembelian',
      variant: isReject ? 'danger' : 'primary',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const updatedReq: PermintaanStok = {
            ...req,
            Status: updates.status,
            No_PP: updates.no_pp,
            No_PO: updates.no_po,
            Catatan_PIC: updates.catatan_pic,
            Diproses_Oleh: session?.displayName || currentUserEmail,
            Updated_At: new Date().toISOString(),
          };
          const audit = buildAuditEntry(
            isReject ? 'TOLAK_PERMINTAAN_STOK' : 'PROSES_BELI_PERMINTAAN_STOK',
            {
              id: req.ID_Permintaan,
              status: updates.status,
              no_pp: updates.no_pp,
              no_po: updates.no_po,
            }
          );

          if (accessToken && syncConfig.spreadsheetId) {
            const didUpdate = await updateRowByIdInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.PERMINTAAN_STOK,
              req.ID_Permintaan,
              serializePermintaanStok(updatedReq)
            );
            if (!didUpdate) {
              await appendRowsToSheet(
                accessToken,
                syncConfig.spreadsheetId,
                SHEET_TABS.PERMINTAAN_STOK,
                [serializePermintaanStok(updatedReq)]
              );
            }
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
            persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
          }

          setDataset((prev) => {
            const nextPermintaan = prev.permintaanStok.map((r) =>
              r.ID_Permintaan === req.ID_Permintaan ? updatedReq : r
            );
            saveStoredPermintaan(nextPermintaan);
            return {
              ...prev,
              permintaanStok: nextPermintaan,
              auditLog: [...prev.auditLog, audit],
            };
          });

          onDone();
          notify(
            'success',
            isReject
              ? `Permintaan ${req.ID_Permintaan} telah ditolak.`
              : `Permintaan ${req.ID_Permintaan} diperbarui ke status Proses Pembelian.`
          );
        } catch (err) {
          handleApiError(err, 'Gagal memperbarui status permintaan stok.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Update PP Group (Inline Upload Dokumen PP, Upload Riksama, Nomor PO, or Luluskan Riksama)
  const handleUpdatePpGroup = (input: UpdatePpGroupInput) => {
    const targetIds = new Set(input.entryIds);
    const affectedRows = dataset.masuk.filter((m) => targetIds.has(m.ID_Masuk));
    if (affectedRows.length === 0) return;

    const executeUpdate = async () => {
      setIsMutating(true);
      try {
        const safePpTag = (input.no_pp || 'PP').replace(/[^a-zA-Z0-9-_]/g, '-');
        let uploadedLinkPP: string | undefined;
        let uploadedNamePP: string | undefined;
        let uploadedLinkRiksama: string | undefined;
        let uploadedNameRiksama: string | undefined;

        const refDate = affectedRows[0]?.Tanggal_Masuk;
        if (input.filePP) {
          const ppFile = isImageFile(input.filePP)
            ? await convertImagesToStampedPdfFile([input.filePP], {
                docType: 'PP',
                docNumber: input.no_pp || 'PP',
                tanggal: refDate || new Date().toISOString().slice(0, 10),
                kodeOk: affectedRows[0]?.Kode_OK,
                unitKerja: affectedRows[0]?.Unit_Kerja,
              })
            : input.filePP;
          uploadedNamePP = ppFile.name;
          if (accessToken) {
            const uploaded = await uploadFileToDrive(
              accessToken,
              ppFile,
              ppFile.name.startsWith('PP_') ? ppFile.name : `PP_${safePpTag}_${ppFile.name}`,
              syncConfig.driveFolderId || undefined,
              syncConfig.driveFolderId
                ? buildArchiveDrivePath('01_Dokumen_PP_P2B', refDate)
                : undefined
            );
            uploadedLinkPP = uploaded.webViewLink;
          } else {
            uploadedLinkPP = await fileToLocalViewUrl(ppFile);
          }
        }

        if (input.fileRiksama) {
          const rikFile = isImageFile(input.fileRiksama)
            ? await convertImagesToStampedPdfFile([input.fileRiksama], {
                docType: 'RIKSAMA',
                docNumber: input.no_pp || 'RIKSAMA',
                tanggal: refDate || new Date().toISOString().slice(0, 10),
                kodeOk: affectedRows[0]?.Kode_OK,
                unitKerja: affectedRows[0]?.Unit_Kerja,
              })
            : input.fileRiksama;
          uploadedNameRiksama = rikFile.name;
          if (accessToken) {
            const uploaded = await uploadFileToDrive(
              accessToken,
              rikFile,
              rikFile.name.startsWith('RIKSAMA_')
                ? rikFile.name
                : `RIKSAMA_${safePpTag}_${rikFile.name}`,
              syncConfig.driveFolderId || undefined,
              syncConfig.driveFolderId
                ? buildArchiveDrivePath('02_BA_Riksama_K3', refDate)
                : undefined
            );
            uploadedLinkRiksama = uploaded.webViewLink;
          } else {
            uploadedLinkRiksama = await fileToLocalViewUrl(rikFile);
          }
        }

        const updatedRows: TransaksiMasuk[] = affectedRows.map((row) => ({
          ...row,
          ...(input.no_po !== undefined ? { No_PO: input.no_po } : {}),
          ...(uploadedLinkPP !== undefined ? { Link_Bukti_Beli: uploadedLinkPP } : {}),
          ...(uploadedNamePP !== undefined ? { Nama_File_PP: uploadedNamePP } : {}),
          ...(uploadedLinkRiksama !== undefined ? { Link_BA_Riksama: uploadedLinkRiksama } : {}),
          ...(uploadedNameRiksama !== undefined ? { Nama_File_Riksama: uploadedNameRiksama } : {}),
          ...(input.approveRiksama
            ? {
                Verified_HSE: true,
                Status_Riksama: 'LULUS_RIKSAMA' as StatusRiksama,
                ...(Array.isArray(row.Riwayat_Kedatangan)
                  ? {
                      Riwayat_Kedatangan: row.Riwayat_Kedatangan.map((k) => ({
                        ...k,
                        lulus_riksama: true,
                      })),
                    }
                  : {}),
              }
            : {}),
        }));

        const updatedMap = new Map(updatedRows.map((r) => [r.ID_Masuk, r]));
        const audit = buildAuditEntry('UPDATE_PP_RIKSAMA', {
          no_pp: input.no_pp,
          updated_items: updatedRows.length,
          no_po: input.no_po,
          uploaded_pp: uploadedNamePP,
          uploaded_riksama: uploadedNameRiksama,
          approved_riksama: Boolean(input.approveRiksama),
        });

        if (accessToken && syncConfig.spreadsheetId) {
          for (const row of updatedRows) {
            await updateRowByIdInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.TRANSAKSI_MASUK,
              row.ID_Masuk,
              serializeMasuk(row)
            );
          }
          await appendRowsToSheet(
            accessToken,
            syncConfig.spreadsheetId,
            SHEET_TABS.AUDIT_LOG,
            [serializeAudit(audit)]
          );
          persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
        }

        setDataset((prev) => {
          const nextMasuk = prev.masuk.map((m) => updatedMap.get(m.ID_Masuk) || m);
          saveStoredMasuk(nextMasuk);
          return {
            ...prev,
            masuk: nextMasuk,
            auditLog: [...prev.auditLog, audit],
          };
        });

        if (input.fileRiksama) {
          notify(
            'success',
            `Dokumen Riksama PP ${input.no_pp} berhasil diunggah & seluruh item (${updatedRows.length} baris) dinyatakan Lulus Riksama.`
          );
        } else if (input.filePP) {
          notify('success', `Dokumen PP ${input.no_pp} berhasil diperbarui.`);
        } else if (input.approveRiksama) {
          notify(
            'success',
            `PP ${input.no_pp} (${updatedRows.length} item) berhasil diluluskan Riksama dan masuk Stok Ready.`
          );
        } else if (input.no_po !== undefined) {
          notify('success', `Nomor PO untuk PP ${input.no_pp} diperbarui menjadi "${input.no_po || '-'}".`);
        }
      } catch (err) {
        handleApiError(err, 'Gagal memperbarui dokumen atau status PP.');
      } finally {
        setIsMutating(false);
      }
    };

    // Direct save for quick inline PO edit or inline file upload; confirm modal for Riksama approval without file
    if (input.approveRiksama && !input.fileRiksama && !input.filePP) {
      setConfirmRequest({
        title: 'Luluskan Verifikasi Riksama PP (SMK3 6.1.6)?',
        description: `Seluruh ${affectedRows.length} item pada PP ${input.no_pp} akan dinyatakan Lulus Riksama dan langsung menambah saldo Stok Ready.`,
        details: isSheetsConnected
          ? [`Memperbarui ${affectedRows.length} baris di Google Sheet tab Transaksi_Masuk`]
          : undefined,
        confirmLabel: 'Luluskan Riksama',
        onConfirm: executeUpdate,
      });
    } else {
      void executeUpdate();
    }
  };

  // Record Partial / Follow-Up Delivery for P2B Order Items (updates arrived qty, history, shortage & live stock)
  const handleRecordPartialDelivery = (
    input: RecordPartialDeliveryInput,
    onReset: () => void
  ) => {
    const incomingMap = new Map(
      input.items
        .filter((it) => it.qty_datang > 0)
        .map((it) => [it.id_masuk, Math.max(0, Number(it.qty_datang))])
    );
    const affectedRows = dataset.masuk.filter((m) => incomingMap.has(m.ID_Masuk));
    if (affectedRows.length === 0) return;

    const totalNewQty = Array.from(incomingMap.values()).reduce((sum, q) => sum + q, 0);

    const executeRecord = async () => {
      setIsMutating(true);
      try {
        const safePpTag = (input.no_pp || 'PP').replace(/[^a-zA-Z0-9-_]/g, '-');
        let linkRiksama = '';
        let namaFileRiksama = input.fileRiksama ? input.fileRiksama.name : '';

        if (input.fileRiksama) {
          const rikFile = isImageFile(input.fileRiksama)
            ? await convertImagesToStampedPdfFile([input.fileRiksama], {
                docType: 'RIKSAMA',
                docNumber: input.no_pp || 'PARSIAL',
                tanggal: input.tanggal_datang,
                kodeOk: affectedRows[0]?.Kode_OK,
                unitKerja: affectedRows[0]?.Unit_Kerja,
              })
            : input.fileRiksama;
          namaFileRiksama = rikFile.name;
          if (accessToken) {
            const uploaded = await uploadFileToDrive(
              accessToken,
              rikFile,
              rikFile.name.startsWith('RIKSAMA_')
                ? rikFile.name
                : `RIKSAMA_PARSIAL_${safePpTag}_${rikFile.name}`,
              syncConfig.driveFolderId || undefined,
              syncConfig.driveFolderId
                ? buildArchiveDrivePath('02_BA_Riksama_K3', input.tanggal_datang)
                : undefined
            );
            linkRiksama = uploaded.webViewLink;
          } else {
            linkRiksama = await fileToLocalViewUrl(rikFile);
          }
        }

        const baseArrivalId = formatTimestampId('DTG');
        const updatedRows: TransaksiMasuk[] = affectedRows.map((row, idx) => {
          const addQty = incomingMap.get(row.ID_Masuk) || 0;
          const orderedQty = getMasukOrderedQty(row);
          const existingHistory: KedatanganParsial[] = Array.isArray(row.Riwayat_Kedatangan)
            ? [...row.Riwayat_Kedatangan]
            : row.Qty_Masuk > 0
              ? [
                  {
                    id: `${row.ID_Masuk}-INIT`,
                    tanggal: row.Tanggal_Masuk,
                    qty_datang: Number(row.Qty_Masuk || 0),
                    no_surat_jalan: '',
                    keterangan: 'Kedatangan sebelumnya',
                    lulus_riksama: row.Status_Riksama === 'LULUS_RIKSAMA',
                    nama_file_riksama: row.Nama_File_Riksama || undefined,
                    link_riksama: row.Link_BA_Riksama || undefined,
                    input_by: row.Input_By,
                  },
                ]
              : [];

          const newEntry: KedatanganParsial = {
            id: `${baseArrivalId}-${String(idx + 1).padStart(2, '0')}`,
            tanggal: input.tanggal_datang,
            qty_datang: addQty,
            no_surat_jalan: input.no_surat_jalan,
            keterangan: input.keterangan,
            lulus_riksama: input.lulus_riksama,
            nama_file_riksama: namaFileRiksama || undefined,
            link_riksama: linkRiksama || undefined,
            input_by: currentUserEmail,
          };

          const nextHistory = [...existingHistory, newEntry];
          const nextArrived = nextHistory.reduce(
            (sum, h) => sum + Math.max(0, Number(h.qty_datang || 0)),
            0
          );
          const anyApproved = nextHistory.some((h) => h.lulus_riksama);

          return {
            ...row,
            Qty_Dipesan: Math.max(orderedQty, nextArrived),
            Qty_Masuk: nextArrived,
            Riwayat_Kedatangan: nextHistory,
            Verified_HSE: anyApproved,
            Status_Riksama: anyApproved
              ? ('LULUS_RIKSAMA' as StatusRiksama)
              : ('KARANTINA_BELUM_VERIF' as StatusRiksama),
            ...(linkRiksama ? { Link_BA_Riksama: linkRiksama } : {}),
            ...(namaFileRiksama ? { Nama_File_Riksama: namaFileRiksama } : {}),
          };
        });

        const updatedMap = new Map(updatedRows.map((r) => [r.ID_Masuk, r]));
        const totalRemainingAfter = updatedRows.reduce(
          (sum, r) => sum + getMasukShortageQty(r),
          0
        );

        const audit = buildAuditEntry('KEDATANGAN_PARSIAL_P2B', {
          no_pp: input.no_pp,
          tanggal_datang: input.tanggal_datang,
          no_surat_jalan: input.no_surat_jalan,
          item_count: updatedRows.length,
          qty_baru_datang: totalNewQty,
          sisa_kekurangan_item: totalRemainingAfter,
          lulus_riksama: input.lulus_riksama,
        });

        if (accessToken && syncConfig.spreadsheetId) {
          for (const row of updatedRows) {
            await updateRowByIdInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.TRANSAKSI_MASUK,
              row.ID_Masuk,
              serializeMasuk(row)
            );
          }
          await appendRowsToSheet(
            accessToken,
            syncConfig.spreadsheetId,
            SHEET_TABS.AUDIT_LOG,
            [serializeAudit(audit)]
          );
          persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
        }

        setDataset((prev) => {
          const nextMasuk = prev.masuk.map((m) => updatedMap.get(m.ID_Masuk) || m);
          saveStoredMasuk(nextMasuk);
          return {
            ...prev,
            masuk: nextMasuk,
            auditLog: [...prev.auditLog, audit],
          };
        });

        onReset();
        notify(
          'success',
          totalRemainingAfter > 0
            ? `Kedatangan parsial PP ${input.no_pp} (+${totalNewQty} unit) berhasil dicatat. Sisa kekurangan pada item terkait: ${totalRemainingAfter} unit.`
            : `Kedatangan PP ${input.no_pp} (+${totalNewQty} unit) berhasil dicatat dan seluruh item terkait kini LENGKAP.`
        );
      } catch (err) {
        handleApiError(err, 'Gagal mencatat kedatangan barang parsial.');
      } finally {
        setIsMutating(false);
      }
    };

    const detailLines = affectedRows.slice(0, 5).map((row) => {
      const apd = dataset.masterAPD.find((a) => a.Kode_APD === row.Kode_APD);
      const addQty = incomingMap.get(row.ID_Masuk) || 0;
      const ordered = getMasukOrderedQty(row);
      const arrivedAfter = getMasukArrivedQty(row) + addQty;
      const shortageAfter = Math.max(0, ordered - arrivedAfter);
      return `${apd?.Nama_Product || row.Kode_APD}: +${addQty} (Total datang ${arrivedAfter}/${ordered} · Kurang ${shortageAfter})`;
    });
    if (affectedRows.length > 5) {
      detailLines.push(`...dan ${affectedRows.length - 5} item lainnya`);
    }

    setConfirmRequest({
      title: `Simpan Kedatangan Barang PP ${input.no_pp}?`,
      description: `Mencatat kedatangan ${totalNewQty} unit (${affectedRows.length} item) pada tanggal ${input.tanggal_datang}. ${
        input.lulus_riksama
          ? 'Jumlah yang datang langsung menambah Stok Ready.'
          : 'Jumlah yang datang masuk status Karantina (menunggu Riksama).'
      }`,
      details: detailLines,
      confirmLabel: 'Simpan Kedatangan',
      onConfirm: executeRecord,
    });
  };

  // Submit Distribusi APD Keluar
  const handleSubmitKeluar = (input: DistribusiSubmitInput, onReset: () => void) => {
    const idKeluar = formatTimestampId('OUT');

    const executeSave = async () => {
      setIsMutating(true);
      try {
        let linkFotoLama = '';
        let linkFotoTerima = '';

        if (accessToken && input.fileFotoLama) {
          const uploaded = await uploadFileToDrive(
            accessToken,
            input.fileFotoLama,
            `${idKeluar}_FotoApdLama_${input.fileFotoLama.name}`,
            syncConfig.driveFolderId || undefined,
            syncConfig.driveFolderId
              ? buildArchiveDrivePath('04_Bukti_Distribusi_Tukar', input.tanggal_keluar)
              : undefined
          );
          linkFotoLama = uploaded.webViewLink;
        }

        if (accessToken && input.fileFotoTerima) {
          const uploaded = await uploadFileToDrive(
            accessToken,
            input.fileFotoTerima,
            `${idKeluar}_TandaTerima_${input.fileFotoTerima.name}`,
            syncConfig.driveFolderId || undefined,
            syncConfig.driveFolderId
              ? buildArchiveDrivePath('04_Bukti_Distribusi_Tukar', input.tanggal_keluar)
              : undefined
          );
          linkFotoTerima = uploaded.webViewLink;
        }

        const newRow: TransaksiKeluar = {
          ID_Keluar: idKeluar,
          Tanggal_Keluar: input.tanggal_keluar,
          NIK: input.pekerja.NIK,
          Nama_Pekerja: input.pekerja.Nama_Pekerja,
          Departemen: input.pekerja.Departemen,
          Unit_Kerja: input.pekerja.Unit_Kerja,
          Kode_OK: input.pekerja.Kode_OK,
          Kode_APD: input.kode_apd,
          Qty_Keluar: input.qty_keluar,
          Jenis_Transaksi: input.jenis_transaksi,
          Sisa_Kuota_Tahun_Ini: input.sisa_kuota,
          Status_APD_Lama: input.status_apd_lama,
          Override_HIRADC: input.override_hiradc,
          Link_Foto_APD_Lama: linkFotoLama,
          Link_Foto_Terima: linkFotoTerima,
          Link_PDF: '',
          Input_By: currentUserEmail,
        };

        const audit = buildAuditEntry('DISTRIBUSI_KELUAR', {
          id: idKeluar,
          nik: input.pekerja.NIK,
          apd: input.kode_apd,
          qty: input.qty_keluar,
          jenis: input.jenis_transaksi,
        });

        if (accessToken && syncConfig.spreadsheetId) {
          await appendRowsToSheet(
            accessToken,
            syncConfig.spreadsheetId,
            SHEET_TABS.TRANSAKSI_KELUAR,
            [serializeKeluar(newRow)]
          );
          await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
            serializeAudit(audit),
          ]);
          persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
        }

        setDataset((prev) => {
          const nextKeluar = [...prev.keluar, newRow];
          saveStoredKeluar(nextKeluar);
          return {
            ...prev,
            keluar: nextKeluar,
            auditLog: [...prev.auditLog, audit],
          };
        });

        onReset();
        notify(
          'success',
          isSheetsConnected
            ? `Distribusi ${idKeluar} tersimpan ke Google Sheets (Sisa kuota: ${input.sisa_kuota}x).`
            : `Distribusi ${idKeluar} berhasil dicatat (Sisa kuota: ${input.sisa_kuota}x).`
        );
      } catch (err) {
        handleApiError(err, 'Gagal mencatat distribusi APD.');
      } finally {
        setIsMutating(false);
      }
    };

    const details = [
      `Pekerja: ${input.pekerja.NIK} — ${input.pekerja.Nama_Pekerja} (${input.pekerja.Unit_Kerja})`,
      `APD: ${input.kode_apd} · Qty: -${input.qty_keluar} · Jenis: ${input.jenis_transaksi}`,
      `Status APD Lama (6.1.8): ${input.status_apd_lama}`,
    ];
    if (isSheetsConnected) {
      details.push(`Target Sheet: ${syncConfig.spreadsheetName} (Tab Transaksi_Keluar & Audit_Log)`);
    }
    if (accessToken && input.fileFotoLama) {
      details.push(`Upload Foto APD Lama ke Drive: ${input.fileFotoLama.name}`);
    }
    if (accessToken && input.fileFotoTerima) {
      details.push(`Upload Foto Tanda Terima ke Drive: ${input.fileFotoTerima.name}`);
    }

    setConfirmRequest({
      title: isSheetsConnected
        ? 'Catat Distribusi APD ke Google Sheets & Drive?'
        : 'Proses Distribusi APD Keluar?',
      description: `Transaksi distribusi ${idKeluar} akan mengurangi stok aktif dan dicatat pada riwayat pekerja.`,
      details,
      confirmLabel: isSheetsConnected ? 'Proses & Sinkronkan' : 'Proses Distribusi',
      onConfirm: executeSave,
    });
  };

  // Add Participant to Penarikan & Pemusnahan APD Lama
  const handleAddPenarikanPeserta = (
    input: AddPenarikanPesertaInput,
    onReset: () => void
  ) => {
    const idPenarikan = formatTimestampId('TRK');

    const details = [
      `Peserta: ${input.nik} — ${input.nama_peserta}`,
      `Unit / OK: ${input.unit_kerja} (OK ${input.kode_ok})`,
      `APD Lama: ${input.kode_apd} · Qty: ${input.qty} · Status: ${input.status_apd_lama.replace(/_/g, ' ')}`,
    ];
    if (isSheetsConnected) {
      details.push(`Target Sheet: ${syncConfig.spreadsheetName} (Tab Transaksi_Keluar & Audit_Log)`);
    }
    if (accessToken && input.fileFotoLama) {
      details.push(`Upload Foto Bukti APD Lama ke Drive: ${input.fileFotoLama.name}`);
    }

    setConfirmRequest({
      title: isSheetsConnected
        ? 'Tambahkan Peserta Penarikan & Pemusnahan ke Google Sheets?'
        : 'Tambahkan Peserta Penarikan & Pemusnahan?',
      description: `Data penarikan ${idPenarikan} untuk ${input.nama_peserta} akan dicatat tanpa memotong stok APD baru.`,
      details,
      confirmLabel: isSheetsConnected ? 'Simpan & Sinkronkan' : 'Simpan Peserta',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          let linkFotoLama = '';
          if (accessToken && input.fileFotoLama) {
            const uploaded = await uploadFileToDrive(
              accessToken,
              input.fileFotoLama,
              `${idPenarikan}_FotoPenarikan_${input.fileFotoLama.name}`,
              syncConfig.driveFolderId || undefined,
              syncConfig.driveFolderId
                ? buildArchiveDrivePath('05_Penarikan_Pemusnahan_SMK3', input.tanggal)
                : undefined
            );
            linkFotoLama = uploaded.webViewLink;
          }

          const newRow: TransaksiKeluar = {
            ID_Keluar: idPenarikan,
            Tanggal_Keluar: input.tanggal,
            NIK: input.nik,
            Nama_Pekerja: input.nama_peserta,
            Departemen: input.departemen,
            Unit_Kerja: input.unit_kerja,
            Kode_OK: input.kode_ok,
            Kode_APD: input.kode_apd,
            Qty_Keluar: input.qty,
            Jenis_Transaksi: 'PENARIKAN_LANGSUNG',
            Sisa_Kuota_Tahun_Ini: 0,
            Status_APD_Lama: input.status_apd_lama,
            Override_HIRADC: input.keterangan,
            Link_Foto_APD_Lama: linkFotoLama,
            Link_Foto_Terima: '',
            Link_PDF: '',
            Input_By: currentUserEmail,
          };

          const audit = buildAuditEntry('TAMBAH_PESERTA_PENARIKAN', {
            id: idPenarikan,
            nik: input.nik,
            nama: input.nama_peserta,
            apd: input.kode_apd,
            qty: input.qty,
            status: input.status_apd_lama,
          });

          if (accessToken && syncConfig.spreadsheetId) {
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.TRANSAKSI_KELUAR,
              [serializeKeluar(newRow)]
            );
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
            persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
          }

          setDataset((prev) => {
            const nextKeluar = [...prev.keluar, newRow];
            saveStoredKeluar(nextKeluar);
            return {
              ...prev,
              keluar: nextKeluar,
              auditLog: [...prev.auditLog, audit],
            };
          });

          onReset();
          notify(
            'success',
            `Peserta "${input.nama_peserta}" (${idPenarikan}) berhasil ditambahkan ke daftar penarikan & pemusnahan.`
          );
        } catch (err) {
          handleApiError(err, 'Gagal menambahkan peserta penarikan & pemusnahan.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Delete Participant from Penarikan & Pemusnahan APD Lama
  const handleDeletePenarikanPeserta = (row: TransaksiKeluar) => {
    const isDirectEntry =
      row.Jenis_Transaksi === 'PENARIKAN_LANGSUNG' || row.ID_Keluar.startsWith('TRK-');

    setConfirmRequest({
      title: `Hapus Peserta "${row.Nama_Pekerja}" dari Penarikan & Pemusnahan?`,
      description: isDirectEntry
        ? `Catatan peserta ${row.ID_Keluar} (${row.NIK} — ${row.Nama_Pekerja}) akan dihapus dari daftar penarikan & pemusnahan.`
        : `Peserta ${row.Nama_Pekerja} (${row.ID_Keluar}) akan dihapus dari daftar penarikan & pemusnahan APD lama tanpa mengubah histori stok distribusi.`,
      details: [
        `Peserta: ${row.NIK} — ${row.Nama_Pekerja} (OK ${row.Kode_OK})`,
        `APD: ${row.Kode_APD} · Qty: ${row.Qty_Keluar} · Status: ${row.Status_APD_Lama.replace(/_/g, ' ')}`,
      ],
      confirmLabel: 'Hapus Peserta',
      variant: 'danger',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const audit = buildAuditEntry('HAPUS_PESERTA_PENARIKAN', {
            id: row.ID_Keluar,
            nik: row.NIK,
            nama: row.Nama_Pekerja,
            apd: row.Kode_APD,
            mode: isDirectEntry ? 'DELETE_ROW' : 'CLEAR_STATUS_APD_LAMA',
          });

          const nextKeluar = isDirectEntry
            ? dataset.keluar.filter((k) => k.ID_Keluar !== row.ID_Keluar)
            : dataset.keluar.map((k) =>
                k.ID_Keluar === row.ID_Keluar
                  ? { ...k, Status_APD_Lama: 'TIDAK_BERLAKU' as const }
                  : k
              );

          const nextDataset: HseDataset = {
            ...dataset,
            keluar: nextKeluar,
            auditLog: [...dataset.auditLog, audit],
          };

          if (accessToken && syncConfig.spreadsheetId) {
            if (isDirectEntry) {
              await pushFullDatasetToSheets(accessToken, syncConfig.spreadsheetId, nextDataset);
            } else {
              const updatedRow: TransaksiKeluar = {
                ...row,
                Status_APD_Lama: 'TIDAK_BERLAKU',
              };
              await updateRowByIdInSheet(
                accessToken,
                syncConfig.spreadsheetId,
                SHEET_TABS.TRANSAKSI_KELUAR,
                row.ID_Keluar,
                serializeKeluar(updatedRow)
              );
              await appendRowsToSheet(
                accessToken,
                syncConfig.spreadsheetId,
                SHEET_TABS.AUDIT_LOG,
                [serializeAudit(audit)]
              );
            }
            persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
          }

          saveStoredKeluar(nextKeluar);
          setDataset(nextDataset);
          notify(
            'success',
            `Peserta "${row.Nama_Pekerja}" berhasil dihapus dari daftar penarikan & pemusnahan.`
          );
        } catch (err) {
          handleApiError(err, 'Gagal menghapus peserta penarikan & pemusnahan.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Generate & optionally archive PDF Rekap Cut-Off
  const handleExportRekapPdf = () => {
    const runExport = async (archiveToDrive: boolean) => {
      setIsMutating(true);
      try {
        const pdf = generateRekapCutoffPdf(bulan, { dept, unit, ok }, rekapRows);
        triggerBlobDownload(pdf.blob, pdf.fileName);

        let driveUrl: string | undefined;
        if (archiveToDrive && accessToken) {
          const uploaded = await uploadFileToDrive(
            accessToken,
            pdf.blob,
            pdf.fileName,
            syncConfig.driveFolderId || undefined,
            syncConfig.driveFolderId
              ? buildArchiveDrivePath('03_Dokumen_PDF_Resmi', `${bulan}-01`)
              : undefined
          );
          driveUrl = uploaded.webViewLink;
          const audit = buildAuditEntry('CETAK_PDF_REKAP', {
            periode: bulan,
            file: pdf.fileName,
            url: driveUrl,
          });
          if (syncConfig.spreadsheetId) {
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.AUDIT_LOG,
              [serializeAudit(audit)]
            );
          }
          setDataset((prev) => ({ ...prev, auditLog: [...prev.auditLog, audit] }));
        }

        setLastRekapPdf({ fileName: pdf.fileName, url: driveUrl });
        notify(
          'success',
          driveUrl
            ? `${pdf.fileName} diunduh dan diarsipkan ke Google Drive.`
            : `${pdf.fileName} berhasil diunduh.`
        );
      } catch (err) {
        handleApiError(err, 'Gagal membuat atau mengunggah PDF Rekap Cut-Off.');
      } finally {
        setIsMutating(false);
      }
    };

    if (accessToken) {
      setConfirmRequest({
        title: 'Buat & Arsipkan PDF Rekap Cut-Off ke Google Drive?',
        description: `Dokumen Rekap_CutOff_APD_${bulan}.pdf akan diunduh ke perangkat Anda dan diunggah ke folder Google Drive 03_PDF_Resmi.`,
        confirmLabel: 'Buat & Unggah ke Drive',
        onConfirm: () => runExport(true),
      });
    } else {
      runExport(false);
    }
  };

  // Generate & optionally archive PDF Laporan Kesiapan Audit SMK3 (166 Kriteria)
  const handleExportSmk3ReportPdf = () => {
    const runExport = async (archiveToDrive: boolean) => {
      setIsMutating(true);
      try {
        const pdf = generateSmk3AuditReportPdf(bulan, smk3Summary);
        triggerBlobDownload(pdf.blob, pdf.fileName);

        if (archiveToDrive && accessToken) {
          const uploaded = await uploadFileToDrive(
            accessToken,
            pdf.blob,
            pdf.fileName,
            syncConfig.driveFolderId || undefined,
            syncConfig.driveFolderId
              ? buildArchiveDrivePath('03_Dokumen_PDF_Resmi', `${bulan}-01`)
              : undefined
          );
          const audit = buildAuditEntry('CETAK_PDF_AUDIT_SMK3_166', {
            periode: bulan,
            readinessPct: smk3Summary.compliancePercent,
            file: pdf.fileName,
            url: uploaded.webViewLink,
          });
          if (syncConfig.spreadsheetId) {
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.AUDIT_LOG,
              [serializeAudit(audit)]
            );
          }
          setDataset((prev) => ({ ...prev, auditLog: [...prev.auditLog, audit] }));
          notify('success', `${pdf.fileName} diunduh dan diarsipkan ke Google Drive.`);
        } else {
          notify('success', `${pdf.fileName} berhasil diunduh.`);
        }
      } catch (err) {
        handleApiError(err, 'Gagal membuat atau mengunggah Laporan Audit SMK3.');
      } finally {
        setIsMutating(false);
      }
    };

    if (accessToken) {
      setConfirmRequest({
        title: 'Unduh & Arsipkan Laporan Audit SMK3 (166 Kriteria) ke Drive?',
        description: `Dokumen Laporan_Audit_SMK3_166_${bulan}.pdf akan diunduh dan diarsipkan ke folder Google Drive 03_PDF_Resmi.`,
        confirmLabel: 'Buat & Simpan ke Drive',
        onConfirm: () => runExport(true),
      });
    } else {
      runExport(false);
    }
  };

  // Generate BA Riksama PDF
  const handleGenerateRiksamaPdf = (idMasuk: string) => {
    const trx = dataset.masuk.find((m) => m.ID_Masuk === idMasuk);
    if (!trx) {
      notify('error', `ID_Masuk "${idMasuk}" tidak ditemukan.`);
      return;
    }
    const apd = dataset.masterAPD.find((a) => a.Kode_APD === trx.Kode_APD);

    const run = async (archiveToDrive: boolean) => {
      setIsMutating(true);
      try {
        const pdf = generateBaRiksamaPdf(trx, apd);
        triggerBlobDownload(pdf.blob, pdf.fileName);

        if (archiveToDrive && accessToken) {
          const uploaded = await uploadFileToDrive(
            accessToken,
            pdf.blob,
            pdf.fileName,
            syncConfig.driveFolderId || undefined,
            syncConfig.driveFolderId
              ? buildArchiveDrivePath('03_Dokumen_PDF_Resmi', trx.Tanggal_Masuk)
              : undefined
          );
          const updatedTrx: TransaksiMasuk = { ...trx, Link_PDF: uploaded.webViewLink };
          const audit = buildAuditEntry('CETAK_PDF_RIKSAMA', {
            id: trx.ID_Masuk,
            url: uploaded.webViewLink,
          });
          if (syncConfig.spreadsheetId) {
            await updateRowByIdInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.TRANSAKSI_MASUK,
              trx.ID_Masuk,
              serializeMasuk(updatedTrx)
            );
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.AUDIT_LOG,
              [serializeAudit(audit)]
            );
          }
          setDataset((prev) => ({
            ...prev,
            masuk: prev.masuk.map((m) => (m.ID_Masuk === trx.ID_Masuk ? updatedTrx : m)),
            auditLog: [...prev.auditLog, audit],
          }));
          notify('success', `BA Riksama ${trx.ID_Masuk} diunduh dan tautan Drive disimpan ke Sheets.`);
        } else {
          notify('success', `BA Riksama ${pdf.fileName} berhasil diunduh.`);
        }
      } catch (err) {
        handleApiError(err, 'Gagal membuat PDF Berita Acara Riksama.');
      } finally {
        setIsMutating(false);
      }
    };

    if (accessToken) {
      setConfirmRequest({
        title: `Arsipkan PDF BA Riksama (${trx.ID_Masuk}) ke Google Drive?`,
        description:
          'PDF akan diunduh, diunggah ke folder 03_PDF_Resmi di Google Drive, dan tautan PDF akan diperbarui pada tab Transaksi_Masuk di Google Spreadsheet.',
        confirmLabel: 'Buat & Simpan ke Drive',
        onConfirm: () => run(true),
      });
    } else {
      run(false);
    }
  };

  // Generate BAST Distribusi PDF
  const handleGenerateBastPdf = (idKeluar: string) => {
    const trx = dataset.keluar.find((k) => k.ID_Keluar === idKeluar);
    if (!trx) {
      notify('error', `ID_Keluar "${idKeluar}" tidak ditemukan.`);
      return;
    }
    const apd = dataset.masterAPD.find((a) => a.Kode_APD === trx.Kode_APD);

    const run = async (archiveToDrive: boolean) => {
      setIsMutating(true);
      try {
        const pdf = generateBastDistribusiPdf(trx, apd);
        triggerBlobDownload(pdf.blob, pdf.fileName);

        if (archiveToDrive && accessToken) {
          const uploaded = await uploadFileToDrive(
            accessToken,
            pdf.blob,
            pdf.fileName,
            syncConfig.driveFolderId || undefined,
            syncConfig.driveFolderId
              ? buildArchiveDrivePath('03_Dokumen_PDF_Resmi', trx.Tanggal_Keluar)
              : undefined
          );
          const updatedTrx: TransaksiKeluar = { ...trx, Link_PDF: uploaded.webViewLink };
          const audit = buildAuditEntry('CETAK_PDF_BAST', {
            id: trx.ID_Keluar,
            url: uploaded.webViewLink,
          });
          if (syncConfig.spreadsheetId) {
            await updateRowByIdInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.TRANSAKSI_KELUAR,
              trx.ID_Keluar,
              serializeKeluar(updatedTrx)
            );
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.AUDIT_LOG,
              [serializeAudit(audit)]
            );
          }
          setDataset((prev) => ({
            ...prev,
            keluar: prev.keluar.map((k) => (k.ID_Keluar === trx.ID_Keluar ? updatedTrx : k)),
            auditLog: [...prev.auditLog, audit],
          }));
          notify('success', `BAST ${trx.ID_Keluar} diunduh dan tautan Drive disimpan ke Sheets.`);
        } else {
          notify('success', `BAST ${pdf.fileName} berhasil diunduh.`);
        }
      } catch (err) {
        handleApiError(err, 'Gagal membuat PDF BAST Distribusi.');
      } finally {
        setIsMutating(false);
      }
    };

    if (accessToken) {
      setConfirmRequest({
        title: `Arsipkan PDF BAST Distribusi (${trx.ID_Keluar}) ke Google Drive?`,
        description:
          'PDF akan diunduh, diunggah ke folder 03_PDF_Resmi di Google Drive, dan tautan PDF akan diperbarui pada tab Transaksi_Keluar di Google Spreadsheet.',
        confirmLabel: 'Buat & Simpan ke Drive',
        onConfirm: () => run(true),
      });
    } else {
      run(false);
    }
  };

  // Save Quota Configuration
  const handleSaveKuota = (
    scope: KuotaScope,
    scopeId: string,
    tahun: number,
    kuota: number
  ) => {
    const existing = dataset.kuotaConfig.find(
      (c) =>
        c.Scope === scope &&
        c.Scope_ID.toUpperCase() === scopeId.toUpperCase() &&
        Number(c.Tahun) === Number(tahun)
    );
    const idConfig = existing?.ID_Config || formatTimestampId('CFG');

    setConfirmRequest({
      title: isSheetsConnected
        ? 'Simpan Aturan Kuota ke Google Sheets?'
        : 'Simpan Konfigurasi Kuota Penukaran?',
      description: `Menetapkan batas penukaran rutin ${kuota}x/tahun untuk ${scope} (${scopeId}) tahun ${tahun}.`,
      confirmLabel: 'Simpan Kuota',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const entry: KuotaConfig = {
            ID_Config: idConfig,
            Scope: scope,
            Scope_ID: scopeId,
            Tahun: tahun,
            Kuota_Per_Tahun: kuota,
            Updated_By: currentUserEmail,
            Updated_At: new Date().toISOString(),
          };
          const audit = buildAuditEntry('UPDATE_KUOTA', {
            scope,
            scopeId,
            tahun,
            kuota,
          });

          if (accessToken && syncConfig.spreadsheetId) {
            if (existing) {
              await updateRowByIdInSheet(
                accessToken,
                syncConfig.spreadsheetId,
                SHEET_TABS.KUOTA_CONFIG,
                idConfig,
                serializeKuota(entry)
              );
            } else {
              await appendRowsToSheet(
                accessToken,
                syncConfig.spreadsheetId,
                SHEET_TABS.KUOTA_CONFIG,
                [serializeKuota(entry)]
              );
            }
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.AUDIT_LOG,
              [serializeAudit(audit)]
            );
          }

          setDataset((prev) => ({
            ...prev,
            kuotaConfig: existing
              ? prev.kuotaConfig.map((c) => (c.ID_Config === idConfig ? entry : c))
              : [...prev.kuotaConfig, entry],
            auditLog: [...prev.auditLog, audit],
          }));
          notify('success', `Kuota ${kuota}x/tahun (${scope}: ${scopeId}) berhasil disimpan.`);
        } catch (err) {
          handleApiError(err, 'Gagal menyimpan konfigurasi kuota.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Update or reset custom APD catalog image for TV Lobby display
  const handleUpdateApdImage = (kodeApd: string, imageDataUrl: string | null) => {
    setCatalogImages((prev) => {
      const next = { ...prev };
      if (imageDataUrl) {
        next[kodeApd] = imageDataUrl;
      } else {
        delete next[kodeApd];
      }
      saveCatalogImages(next);
      return next;
    });
    const audit = buildAuditEntry('UPDATE_GAMBAR_KATALOG_APD', {
      kode_apd: kodeApd,
      mode: imageDataUrl ? 'CUSTOM_UPLOAD' : 'RESET_DEFAULT',
    });
    setDataset((prev) => ({
      ...prev,
      auditLog: [...prev.auditLog, audit],
    }));
    notify(
      'success',
      imageDataUrl
        ? `Gambar katalog untuk ${kodeApd} berhasil diperbarui dan langsung tampil di Layar TV Lobby.`
        : `Gambar katalog untuk ${kodeApd} dikembalikan ke gambar standar.`
    );
  };

  // Add Master APD
  const handleAddMasterAPD = (
    apd: MasterAPD,
    onReset: () => void,
    customImageDataUrl?: string | null
  ) => {
    if (dataset.masterAPD.some((a) => a.Kode_APD.toUpperCase() === apd.Kode_APD.toUpperCase())) {
      notify('error', `Kode APD "${apd.Kode_APD}" sudah terdaftar.`);
      return;
    }
    setConfirmRequest({
      title: isSheetsConnected ? 'Tambahkan Master APD ke Google Sheets?' : 'Tambahkan Master APD?',
      description: `Menambahkan ${apd.Kode_APD} — ${apd.Nama_Product} (Stok awal: ${apd.Stok_Awal_Migrasi}, Min. Alert: ${apd.Stok_Minimum_Alert}).`,
      confirmLabel: 'Tambahkan APD',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const audit = buildAuditEntry('ADD_MASTER_APD', { kode: apd.Kode_APD, nama: apd.Nama_Product });
          if (accessToken && syncConfig.spreadsheetId) {
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.MASTER_APD,
              [serializeMasterAPD(apd)]
            );
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
          }
          if (customImageDataUrl) {
            setCatalogImages((prev) => {
              const next = { ...prev, [apd.Kode_APD]: customImageDataUrl };
              saveCatalogImages(next);
              return next;
            });
          }
          setDataset((prev) => {
            const nextMasterAPD = [...prev.masterAPD, apd];
            saveStoredMasterAPD(nextMasterAPD);
            return {
              ...prev,
              masterAPD: nextMasterAPD,
              auditLog: [...prev.auditLog, audit],
            };
          });
          onReset();
          notify('success', `Master APD ${apd.Kode_APD} berhasil ditambahkan.`);
        } catch (err) {
          handleApiError(err, 'Gagal menambahkan Master APD.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Add Master OK
  const handleAddMasterOK = (okRow: MasterOK, onReset: () => void) => {
    if (dataset.masterOK.some((o) => String(o.Kode_OK) === String(okRow.Kode_OK))) {
      notify('error', `Kode OK "${okRow.Kode_OK}" sudah terdaftar.`);
      return;
    }
    setConfirmRequest({
      title: isSheetsConnected ? 'Tambahkan Master OK ke Google Sheets?' : 'Tambahkan Master OK?',
      description: `Menambahkan Kode OK ${okRow.Kode_OK} — ${okRow.Unit_Kerja} (${okRow.Departemen}).`,
      confirmLabel: 'Tambahkan OK',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const audit = buildAuditEntry('ADD_MASTER_OK', { kode_ok: okRow.Kode_OK, unit: okRow.Unit_Kerja });
          if (accessToken && syncConfig.spreadsheetId) {
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.MASTER_OK,
              [serializeMasterOK(okRow)]
            );
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
          }
          setDataset((prev) => {
            const nextMasterOK = [...prev.masterOK, okRow];
            saveStoredMasterOK(nextMasterOK);
            return {
              ...prev,
              masterOK: nextMasterOK,
              auditLog: [...prev.auditLog, audit],
            };
          });
          onReset();
          notify('success', `Master OK ${okRow.Kode_OK} berhasil ditambahkan.`);
        } catch (err) {
          handleApiError(err, 'Gagal menambahkan Master OK.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Edit Data Referensi: Save (Create or Update) Master OK with live propagation to Stok Masuk
  const handleSaveReferensiOK = async (
    item: MasterOK,
    originalKode: string | null,
    onDone: () => void
  ) => {
    const cleanTarget = item.Kode_OK.trim();
    const isDuplicate = dataset.masterOK.some(
      (o) =>
        String(o.Kode_OK).toLowerCase() === cleanTarget.toLowerCase() &&
        (!originalKode || String(o.Kode_OK).toLowerCase() !== String(originalKode).toLowerCase())
    );
    if (isDuplicate) {
      notify('error', `Kode OK "${cleanTarget}" sudah terdaftar di referensi.`);
      return;
    }

    setIsMutating(true);
    try {
      const isEdit = Boolean(originalKode);
      const isRenamed = Boolean(originalKode && String(originalKode) !== String(cleanTarget));

      const nextMasterOK = isEdit
        ? dataset.masterOK.map((o) => (String(o.Kode_OK) === String(originalKode) ? item : o))
        : [...dataset.masterOK, item];

      const nextMasuk = isRenamed
        ? dataset.masuk.map((m) =>
            String(m.Kode_OK) === String(originalKode)
              ? { ...m, Kode_OK: cleanTarget, Unit_Kerja: item.Unit_Kerja, Departemen: item.Departemen }
              : m
          )
        : dataset.masuk;

      const nextKeluar = isRenamed
        ? dataset.keluar.map((k) =>
            String(k.Kode_OK) === String(originalKode)
              ? { ...k, Kode_OK: cleanTarget, Unit_Kerja: item.Unit_Kerja, Departemen: item.Departemen }
              : k
          )
        : dataset.keluar;

      const nextPermintaan = isRenamed
        ? dataset.permintaanStok.map((r) =>
            String(r.Kode_OK) === String(originalKode)
              ? { ...r, Kode_OK: cleanTarget, Unit_Kerja: item.Unit_Kerja, Departemen: item.Departemen }
              : r
          )
        : dataset.permintaanStok;

      const nextPekerja = isRenamed
        ? dataset.pekerja.map((p) =>
            String(p.Kode_OK) === String(originalKode)
              ? { ...p, Kode_OK: cleanTarget, Unit_Kerja: item.Unit_Kerja, Departemen: item.Departemen }
              : p
          )
        : dataset.pekerja;

      const audit = buildAuditEntry(isEdit ? 'UPDATE_REFERENSI_OK' : 'ADD_REFERENSI_OK', {
        kode_ok: cleanTarget,
        previous_kode: originalKode || undefined,
        unit_kerja: item.Unit_Kerja,
        pic: item.PIC_Pengawas,
        tenaga: item.Jumlah_Tenaga,
      });

      if (accessToken && syncConfig.spreadsheetId) {
        await replaceTabRowsInSheet(
          accessToken,
          syncConfig.spreadsheetId,
          SHEET_TABS.MASTER_OK,
          nextMasterOK.map(serializeMasterOK)
        );
        await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
          serializeAudit(audit),
        ]);
        persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
      }

      saveStoredMasterOK(nextMasterOK);
      if (isRenamed) {
        saveStoredMasuk(nextMasuk);
        saveStoredKeluar(nextKeluar);
        saveStoredPermintaan(nextPermintaan);
      }

      setDataset((prev) => ({
        ...prev,
        masterOK: nextMasterOK,
        masuk: nextMasuk,
        keluar: nextKeluar,
        permintaanStok: nextPermintaan,
        pekerja: nextPekerja,
        auditLog: [...prev.auditLog, audit],
      }));

      onDone();
      notify(
        'success',
        isEdit
          ? `Referensi Kode OK ${cleanTarget} diperbarui dan otomatis aktif di menu Stok Masuk.`
          : `Referensi Kode OK ${cleanTarget} ditambahkan dan otomatis aktif di menu Stok Masuk.`
      );
    } catch (err) {
      handleApiError(err, 'Gagal menyimpan perubahan referensi Kode OK.');
    } finally {
      setIsMutating(false);
    }
  };

  // Edit Data Referensi: Delete Master OK
  const handleDeleteReferensiOK = (kodeOk: string) => {
    const target = dataset.masterOK.find((o) => String(o.Kode_OK) === String(kodeOk));
    if (!target) return;

    setConfirmRequest({
      title: `Hapus Referensi Kode OK "${target.Kode_OK}"?`,
      description: `Kode OK ${target.Kode_OK} (${target.Unit_Kerja}) akan dihapus dari dropdown referensi Stok Masuk dan menu lainnya. Riwayat transaksi lama tetap tersimpan.`,
      confirmLabel: 'Hapus Kode OK',
      variant: 'danger',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const nextMasterOK = dataset.masterOK.filter(
            (o) => String(o.Kode_OK) !== String(kodeOk)
          );
          const audit = buildAuditEntry('DELETE_REFERENSI_OK', {
            kode_ok: target.Kode_OK,
            unit_kerja: target.Unit_Kerja,
          });

          if (accessToken && syncConfig.spreadsheetId) {
            await replaceTabRowsInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.MASTER_OK,
              nextMasterOK.map(serializeMasterOK)
            );
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
            persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
          }

          saveStoredMasterOK(nextMasterOK);
          setDataset((prev) => ({
            ...prev,
            masterOK: nextMasterOK,
            auditLog: [...prev.auditLog, audit],
          }));
          notify('success', `Referensi Kode OK ${target.Kode_OK} telah dihapus.`);
        } catch (err) {
          handleApiError(err, 'Gagal menghapus referensi Kode OK.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Edit Data Referensi: Save (Create or Update) Master APD with live propagation to Stok Masuk
  const handleSaveReferensiAPD = async (
    item: MasterAPD,
    originalKode: string | null,
    onDone: () => void
  ) => {
    const cleanTarget = item.Kode_APD.trim();
    const isDuplicate = dataset.masterAPD.some(
      (a) =>
        a.Kode_APD.toLowerCase() === cleanTarget.toLowerCase() &&
        (!originalKode || a.Kode_APD.toLowerCase() !== originalKode.toLowerCase())
    );
    if (isDuplicate) {
      notify('error', `Kode SKU APD "${cleanTarget}" sudah terdaftar di referensi.`);
      return;
    }

    setIsMutating(true);
    try {
      const isEdit = Boolean(originalKode);
      const isRenamed = Boolean(originalKode && originalKode !== cleanTarget);

      const nextMasterAPD = isEdit
        ? dataset.masterAPD.map((a) => (a.Kode_APD === originalKode ? item : a))
        : [...dataset.masterAPD, item];

      const nextMasuk = isRenamed
        ? dataset.masuk.map((m) =>
            m.Kode_APD === originalKode ? { ...m, Kode_APD: cleanTarget } : m
          )
        : dataset.masuk;

      const nextKeluar = isRenamed
        ? dataset.keluar.map((k) =>
            k.Kode_APD === originalKode ? { ...k, Kode_APD: cleanTarget } : k
          )
        : dataset.keluar;

      const nextPermintaan = isRenamed
        ? dataset.permintaanStok.map((r) =>
            r.Kode_APD === originalKode ? { ...r, Kode_APD: cleanTarget } : r
          )
        : dataset.permintaanStok;

      const audit = buildAuditEntry(isEdit ? 'UPDATE_REFERENSI_APD' : 'ADD_REFERENSI_APD', {
        kode_apd: cleanTarget,
        previous_kode: originalKode || undefined,
        nama_product: item.Nama_Product,
        kategori: item.Kategori,
      });

      if (accessToken && syncConfig.spreadsheetId) {
        await replaceTabRowsInSheet(
          accessToken,
          syncConfig.spreadsheetId,
          SHEET_TABS.MASTER_APD,
          nextMasterAPD.map(serializeMasterAPD)
        );
        await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
          serializeAudit(audit),
        ]);
        persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
      }

      if (isRenamed && originalKode && catalogImages[originalKode]) {
        setCatalogImages((prev) => {
          const next = { ...prev, [cleanTarget]: prev[originalKode] };
          delete next[originalKode];
          saveCatalogImages(next);
          return next;
        });
      }

      saveStoredMasterAPD(nextMasterAPD);
      if (isRenamed) {
        saveStoredMasuk(nextMasuk);
        saveStoredKeluar(nextKeluar);
        saveStoredPermintaan(nextPermintaan);
      }

      setDataset((prev) => ({
        ...prev,
        masterAPD: nextMasterAPD,
        masuk: nextMasuk,
        keluar: nextKeluar,
        permintaanStok: nextPermintaan,
        auditLog: [...prev.auditLog, audit],
      }));

      onDone();
      notify(
        'success',
        isEdit
          ? `Referensi barang ${cleanTarget} diperbarui dan otomatis aktif di menu Stok Masuk.`
          : `Referensi barang ${cleanTarget} ditambahkan dan otomatis aktif di menu Stok Masuk.`
      );
    } catch (err) {
      handleApiError(err, 'Gagal menyimpan perubahan referensi barang APD.');
    } finally {
      setIsMutating(false);
    }
  };

  // Edit Data Referensi: Delete Master APD
  const handleDeleteReferensiAPD = (kodeApd: string) => {
    const target = dataset.masterAPD.find((a) => a.Kode_APD === kodeApd);
    if (!target) return;

    setConfirmRequest({
      title: `Hapus Referensi Barang "${target.Kode_APD}"?`,
      description: `${target.Nama_Product} akan dihapus dari dropdown pilihan barang APD di Stok Masuk dan menu lainnya. Riwayat transaksi sebelumnya tetap tersimpan.`,
      confirmLabel: 'Hapus Barang APD',
      variant: 'danger',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const nextMasterAPD = dataset.masterAPD.filter((a) => a.Kode_APD !== kodeApd);
          const audit = buildAuditEntry('DELETE_REFERENSI_APD', {
            kode_apd: target.Kode_APD,
            nama_product: target.Nama_Product,
          });

          if (accessToken && syncConfig.spreadsheetId) {
            await replaceTabRowsInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.MASTER_APD,
              nextMasterAPD.map(serializeMasterAPD)
            );
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
            persistSyncConfig({ ...syncConfig, lastSyncedAt: new Date().toISOString() });
          }

          saveStoredMasterAPD(nextMasterAPD);
          setDataset((prev) => ({
            ...prev,
            masterAPD: nextMasterAPD,
            auditLog: [...prev.auditLog, audit],
          }));
          notify('success', `Referensi barang ${target.Kode_APD} telah dihapus.`);
        } catch (err) {
          handleApiError(err, 'Gagal menghapus referensi barang APD.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Reset Referensi back to official PDF defaults
  const handleResetReferensiDefaults = (scope: 'OK' | 'APD') => {
    const isOk = scope === 'OK';
    setConfirmRequest({
      title: isOk
        ? 'Kembalikan Data Referensi Kode OK ke Standar PDF?'
        : 'Kembalikan Data Referensi Barang APD ke Standar PDF?',
      description: isOk
        ? `Seluruh daftar Kode OK akan dikembalikan ke ${OFFICIAL_MASTER_OK.length} data referensi resmi PDF.`
        : `Seluruh daftar SKU Barang APD akan dikembalikan ke ${OFFICIAL_MASTER_APD.length} item referensi resmi PDF.`,
      confirmLabel: 'Reset ke Standar PDF',
      variant: 'danger',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const audit = buildAuditEntry('RESET_REFERENSI_PDF', { scope });
          if (isOk) {
            const freshOK = OFFICIAL_MASTER_OK.map((o) => ({ ...o }));
            if (accessToken && syncConfig.spreadsheetId) {
              await replaceTabRowsInSheet(
                accessToken,
                syncConfig.spreadsheetId,
                SHEET_TABS.MASTER_OK,
                freshOK.map(serializeMasterOK)
              );
              await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
                serializeAudit(audit),
              ]);
            }
            saveStoredMasterOK(freshOK);
            setDataset((prev) => ({
              ...prev,
              masterOK: freshOK,
              auditLog: [...prev.auditLog, audit],
            }));
            notify('success', `Referensi Kode OK dikembalikan ke ${freshOK.length} data standar PDF.`);
          } else {
            const freshAPD = OFFICIAL_MASTER_APD.map((a) => ({ ...a }));
            if (accessToken && syncConfig.spreadsheetId) {
              await replaceTabRowsInSheet(
                accessToken,
                syncConfig.spreadsheetId,
                SHEET_TABS.MASTER_APD,
                freshAPD.map(serializeMasterAPD)
              );
              await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
                serializeAudit(audit),
              ]);
            }
            saveStoredMasterAPD(freshAPD);
            setDataset((prev) => ({
              ...prev,
              masterAPD: freshAPD,
              auditLog: [...prev.auditLog, audit],
            }));
            notify('success', `Referensi Barang APD dikembalikan ke ${freshAPD.length} item standar PDF.`);
          }
        } catch (err) {
          handleApiError(err, 'Gagal mereset data referensi.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Add Master Pekerja
  const handleAddMasterPekerja = (pekerja: MasterPekerja, onReset: () => void) => {
    if (dataset.pekerja.some((p) => String(p.NIK) === String(pekerja.NIK))) {
      notify('error', `NIK "${pekerja.NIK}" sudah terdaftar.`);
      return;
    }
    setConfirmRequest({
      title: isSheetsConnected
        ? 'Tambahkan Master Pekerja ke Google Sheets?'
        : 'Tambahkan Master Pekerja?',
      description: `Menambahkan pekerja ${pekerja.NIK} — ${pekerja.Nama_Pekerja} (${pekerja.Unit_Kerja}).`,
      confirmLabel: 'Tambahkan Pekerja',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const audit = buildAuditEntry('ADD_MASTER_PEKERJA', { nik: pekerja.NIK, nama: pekerja.Nama_Pekerja });
          if (accessToken && syncConfig.spreadsheetId) {
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.MASTER_PEKERJA,
              [serializePekerja(pekerja)]
            );
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
          }
          setDataset((prev) => {
            const nextPekerja = [...prev.pekerja, pekerja];
            saveStoredMasterPekerja(nextPekerja);
            return {
              ...prev,
              pekerja: nextPekerja,
              auditLog: [...prev.auditLog, audit],
            };
          });
          onReset();
          notify('success', `Pekerja ${pekerja.Nama_Pekerja} (${pekerja.NIK}) berhasil ditambahkan.`);
        } catch (err) {
          handleApiError(err, 'Gagal menambahkan Master Pekerja.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // IT APD Account Management Handlers
  const handleCreateAccount = (
    input: { username: string; password: string; nama: string; role: UserRole },
    onReset: () => void
  ) => {
    if (
      dataset.accounts.some(
        (a) => a.Username.toLowerCase() === input.username.toLowerCase()
      )
    ) {
      notify('error', `Username "${input.username}" sudah digunakan.`);
      return;
    }

    setConfirmRequest({
      title: isSheetsConnected
        ? 'Simpan Akun Login Baru ke Google Sheets?'
        : 'Buat Akun Login Baru?',
      description: `Menambahkan akun "${input.username}" (${input.nama}) sebagai ${getRoleLabel(input.role)}.`,
      confirmLabel: 'Buat Akun',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const passwordHash = await hashPassword(input.password);
          const newAcc: UserAccount = {
            Username: input.username,
            Password_Hash: passwordHash,
            Password_Plain: input.password,
            Nama_Lengkap: input.nama,
            Role: input.role,
            Aktif: true,
            Updated_By: session?.username || currentUserEmail,
            Updated_At: new Date().toISOString(),
          };
          const audit = buildAuditEntry('CREATE_USER_ACCOUNT', {
            username: input.username,
            role: input.role,
          });

          if (accessToken && syncConfig.spreadsheetId) {
            await appendRowsToSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.MASTER_AKUN,
              [serializeAccount(newAcc)]
            );
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
          }

          setDataset((prev) => {
            const nextAccounts = [...prev.accounts, newAcc];
            saveStoredAccounts(nextAccounts);
            return {
              ...prev,
              accounts: nextAccounts,
              auditLog: [...prev.auditLog, audit],
            };
          });
          onReset();
          notify('success', `Akun "${input.username}" berhasil dibuat.`);
        } catch (err) {
          handleApiError(err, 'Gagal membuat akun login baru.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleResetAccountPassword = (
    username: string,
    newPassword: string,
    onDone: () => void
  ) => {
    const target = dataset.accounts.find(
      (a) => a.Username.toLowerCase() === username.toLowerCase()
    );
    if (!target) return;

    setConfirmRequest({
      title: `Ubah Password untuk "${target.Username}"?`,
      description: `Password baru akan langsung berlaku saat login berikutnya untuk ${target.Nama_Lengkap}.`,
      confirmLabel: 'Simpan Password Baru',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const passwordHash = await hashPassword(newPassword);
          const updated: UserAccount = {
            ...target,
            Password_Hash: passwordHash,
            Password_Plain: newPassword,
            Updated_By: session?.username || currentUserEmail,
            Updated_At: new Date().toISOString(),
          };
          const audit = buildAuditEntry('RESET_USER_PASSWORD', { username: target.Username });

          if (accessToken && syncConfig.spreadsheetId) {
            const foundInSheet = await updateRowByIdInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.MASTER_AKUN,
              target.Username,
              serializeAccount(updated)
            );
            if (!foundInSheet) {
              await appendRowsToSheet(
                accessToken,
                syncConfig.spreadsheetId,
                SHEET_TABS.MASTER_AKUN,
                [serializeAccount(updated)]
              );
            }
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
          }

          setDataset((prev) => {
            const nextAccounts = prev.accounts.map((a) =>
              a.Username === target.Username ? updated : a
            );
            saveStoredAccounts(nextAccounts);
            return {
              ...prev,
              accounts: nextAccounts,
              auditLog: [...prev.auditLog, audit],
            };
          });
          onDone();
          notify('success', `Password untuk "${target.Username}" berhasil diperbarui.`);
        } catch (err) {
          handleApiError(err, 'Gagal memperbarui password akun.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleToggleAccountActive = (username: string) => {
    const target = dataset.accounts.find((a) => a.Username === username);
    if (!target) return;
    const nextAktif = !target.Aktif;

    setConfirmRequest({
      title: `${nextAktif ? 'Aktifkan' : 'Nonaktifkan'} Akun "${target.Username}"?`,
      description: nextAktif
        ? `Akun ${target.Nama_Lengkap} akan dapat kembali masuk ke aplikasi.`
        : `Akun ${target.Nama_Lengkap} tidak akan dapat masuk hingga diaktifkan kembali oleh Admin K3.`,
      confirmLabel: nextAktif ? 'Aktifkan Akun' : 'Nonaktifkan Akun',
      variant: nextAktif ? 'primary' : 'danger',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const updated: UserAccount = {
            ...target,
            Aktif: nextAktif,
            Updated_By: session?.username || currentUserEmail,
            Updated_At: new Date().toISOString(),
          };
          const audit = buildAuditEntry('TOGGLE_USER_ACTIVE', {
            username: target.Username,
            aktif: nextAktif,
          });

          if (accessToken && syncConfig.spreadsheetId) {
            await updateRowByIdInSheet(
              accessToken,
              syncConfig.spreadsheetId,
              SHEET_TABS.MASTER_AKUN,
              target.Username,
              serializeAccount(updated)
            );
            await appendRowsToSheet(accessToken, syncConfig.spreadsheetId, SHEET_TABS.AUDIT_LOG, [
              serializeAudit(audit),
            ]);
          }

          setDataset((prev) => {
            const nextAccounts = prev.accounts.map((a) =>
              a.Username === target.Username ? updated : a
            );
            saveStoredAccounts(nextAccounts);
            return {
              ...prev,
              accounts: nextAccounts,
              auditLog: [...prev.auditLog, audit],
            };
          });
          notify(
            'success',
            `Akun "${target.Username}" ${nextAktif ? 'diaktifkan' : 'dinonaktifkan'}.`
          );
        } catch (err) {
          handleApiError(err, 'Gagal memperbarui status akun.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  const handleDeleteAccount = (username: string) => {
    const target = dataset.accounts.find((a) => a.Username === username);
    if (!target) return;

    const remainingAdmins = dataset.accounts.filter(
      (a) => a.Role === 'ADMIN_IT_K3' && a.Aktif && a.Username !== username
    );
    if (target.Role === 'ADMIN_IT_K3' && remainingAdmins.length === 0) {
      notify('error', 'Harus tersisa minimal 1 akun Admin K3 yang aktif.');
      return;
    }

    setConfirmRequest({
      title: `Hapus Akun "${target.Username}"?`,
      description: `Akun ${target.Nama_Lengkap} akan dihapus dari daftar akses login aplikasi.`,
      confirmLabel: 'Hapus Akun',
      variant: 'danger',
      onConfirm: async () => {
        setIsMutating(true);
        try {
          const nextAccounts = dataset.accounts.filter((a) => a.Username !== username);
          const audit = buildAuditEntry('DELETE_USER_ACCOUNT', { username });
          const nextDataset: HseDataset = {
            ...dataset,
            accounts: nextAccounts,
            auditLog: [...dataset.auditLog, audit],
          };

          if (accessToken && syncConfig.spreadsheetId) {
            await pushFullDatasetToSheets(accessToken, syncConfig.spreadsheetId, nextDataset);
          }

          saveStoredAccounts(nextAccounts);
          setDataset(nextDataset);
          notify('success', `Akun "${username}" telah dihapus.`);
        } catch (err) {
          handleApiError(err, 'Gagal menghapus akun.');
        } finally {
          setIsMutating(false);
        }
      },
    });
  };

  // Render TV Lobby View (Admin K3 only)
  if (lobbyMode && session?.role === 'ADMIN_IT_K3') {
    return (
      <TvLobbyView
        rekapRows={rekapRows}
        masterOK={dataset.masterOK}
        catalogImages={catalogImages}
        bulan={bulan}
        onExit={() => setLobbyMode(false)}
      />
    );
  }

  // Render Front Login Portal if no active role session
  if (!session) {
    return (
      <>
        <LoginPortal onLoginCredentials={handleCredentialsLogin} />
        {toasts.length > 0 && (
          <div
            className="fixed bottom-5 right-5 z-50 flex max-w-md flex-col gap-2"
            role="status"
            aria-live="polite"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs font-medium shadow-lg ${
                  t.type === 'error'
                    ? 'border-red-200 bg-red-50 text-red-900'
                    : t.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                {t.type === 'error' ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                )}
                <span className="leading-relaxed">{t.text}</span>
              </div>
            ))}
          </div>
        )}
      </>
    );
  }

  const pendingRequestsCount = dataset.permintaanStok.filter(
    (r) => r.Status === 'MENUNGGU_PIC'
  ).length;

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.allowedRoles || item.allowedRoles.includes(activeRole)
  ).map((item) => {
    if (item.id === 'dashboard' && activeRole === 'SAFETY_OFFICER') {
      return {
        ...item,
        label: 'Stok Ready',
        sectionTitle: 'Dashboard Stok APD Ready & Nomor OK Pemesanan',
      };
    }
    if (item.id === 'dashboard' && activeRole === 'ADMIN_IT_K3') {
      return {
        ...item,
        label: 'Stok Ready',
        sectionTitle: 'Dashboard Monitoring Stok Masuk & Stok Keluar APD',
      };
    }
    if (item.id === 'pdf' && activeRole === 'SAFETY_OFFICER') {
      return {
        ...item,
        sectionTitle: 'Dokumen PDF Resmi Distribusi & Rekap APD',
      };
    }
    if (item.id === 'penarikan' && activeRole === 'SAFETY_OFFICER') {
      return {
        ...item,
        sectionTitle: 'Penarikan & Pemusnahan APD Lama',
      };
    }
    if (item.id === 'permintaan') {
      const baseLabel =
        activeRole === 'SAFETY_OFFICER' ? 'Permintaan Stok' : 'Permintaan Masuk';
      const label =
        activeRole !== 'SAFETY_OFFICER' && pendingRequestsCount > 0
          ? `${baseLabel} (${pendingRequestsCount})`
          : baseLabel;
      const sectionTitle =
        activeRole === 'SAFETY_OFFICER'
          ? 'Permintaan Stok APD ke PIC APD'
          : 'Permintaan Stok dari Safety Officer — Proses Pembelian PIC APD';
      return { ...item, label, sectionTitle };
    }
    return item;
  });

  const activeNavMeta = visibleNavItems.find((n) => n.id === activeTab) || visibleNavItems[0];
  const roleLabel = getRoleLabel(activeRole);

  const navGroups = ['Pemantauan & Audit', 'Operasional Posko APD', 'Tata Kelola & Integrasi'] as const;

  const getGroupDisplayLabel = (group: (typeof navGroups)[number]) => {
    if (group === 'Pemantauan & Audit' && activeRole === 'SAFETY_OFFICER') {
      return 'Pemantauan Stok';
    }
    return group;
  };

  return (
    <div className="flex min-h-screen bg-[#F4F6F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between bg-[#0B1F30] text-slate-100 lg:flex">
        <div>
          <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#FBBF24]" />
            <span className="font-display text-sm font-bold tracking-tight text-white whitespace-nowrap">
              HSE K3 Manajemen APD
            </span>
          </div>

          <nav className="space-y-5 px-3 py-5" aria-label="Menu Utama">
            {navGroups.map((group) => {
              const items = visibleNavItems.filter((item) => item.group === group);
              if (items.length === 0) return null;
              return (
                <div key={group}>
                  <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-400">
                    {getGroupDisplayLabel(group)}
                  </div>
                  <div className="space-y-1">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-[#087E8B] text-white'
                              : 'text-slate-300 hover:bg-white/8 hover:text-white'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Active Session + Workspace Sync Summary + TV Lobby */}
        <div className="space-y-2.5 border-t border-white/10 p-4">
          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <div className="text-[11px] font-semibold text-[#FFB400]">{roleLabel}</div>
            <div className="mt-0.5 truncate text-xs font-medium text-white">
              {session.displayName}
            </div>
            <div className="truncate text-[11px] text-slate-400">{session.email}</div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('sync')}
            className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-left transition-colors hover:bg-white/10"
          >
            <div className="text-[11px] font-semibold text-slate-200">
              {isSheetsConnected ? 'Google Sheets & Drive Aktif' : 'Belum Tersinkronisasi'}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-400">
              {isSheetsConnected
                ? syncConfig.spreadsheetName || DEFAULT_SPREADSHEET_NAME
                : 'Klik untuk hubungkan Google'}
            </div>
          </button>

          {activeRole === 'ADMIN_IT_K3' && (
            <button
              type="button"
              onClick={() => setLobbyMode(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10 whitespace-nowrap"
            >
              <Monitor className="h-3.5 w-3.5 text-[#FFB400]" />
              Layar TV Lobby
            </button>
          )}

          <button
            type="button"
            onClick={handleSessionExit}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar / Ganti Peran
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col justify-between bg-[#0B293C] text-slate-100">
            <div>
              <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
                <span className="font-display text-sm font-bold text-white whitespace-nowrap">
                  HSE K3 Manajemen APD
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-md p-1 text-slate-300 hover:bg-white/10"
                  aria-label="Tutup menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="space-y-1 px-3 py-4">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#087E8B] text-white'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-2 border-t border-white/10 p-4">
              <div className="text-[11px] font-semibold text-[#FFB400]">{roleLabel}</div>
              <div className="truncate text-xs text-slate-200">{session.displayName}</div>
              {activeRole === 'ADMIN_IT_K3' && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setLobbyMode(true);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Monitor className="h-3.5 w-3.5 text-[#FFB400]" />
                  Layar TV Lobby
                </button>
              )}
              <button
                type="button"
                onClick={handleSessionExit}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar / Ganti Peran
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on Left, Single Action Area on Right */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500">
              <span className="hidden sm:inline whitespace-nowrap">{roleLabel}</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate text-sm font-semibold text-slate-900">
                {activeNavMeta.sectionTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {accessToken ? (
              <>
                <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
                  {user?.email}
                </span>
                {syncConfig.spreadsheetId ? (
                  <button
                    type="button"
                    onClick={requestBidirectionalSyncConfirm}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
                  >
                    <ArrowLeftRight className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    {isSyncing ? 'Menyinkronkan...' : 'Update Sheets (2-Arah)'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('sync')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] whitespace-nowrap"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    Pilih Spreadsheet
                  </button>
                )}
              </>
            ) : (
              <GoogleSignInButton
                onClick={() => handleGoogleLogin(activeRole)}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Menghubungkan...' : 'Sign in with Google'}
              />
            )}
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-5 lg:p-8">
          {activeTab === 'dashboard' && (
            <DashboardTab
              userRole={activeRole}
              dataset={dataset}
              rekapRows={rekapRows}
              smk3Summary={smk3Summary}
              bulan={bulan}
              dept={dept}
              unit={unit}
              ok={ok}
              onChangeBulan={setBulan}
              onChangeDept={setDept}
              onChangeUnit={setUnit}
              onChangeOk={setOk}
              onExportRekapPdf={handleExportRekapPdf}
              onOpenAuditTab={() => setActiveTab('audit_smk3')}
              onRequestStockForApd={(kodeApd) => {
                setPrefillRequestApd(kodeApd);
                setActiveTab('permintaan');
              }}
              onOpenDistribusiTab={() => setActiveTab('keluar')}
              onOpenKetersediaanTab={() => setActiveTab('ketersediaan')}
              onOpenP2bTab={() => setActiveTab('pembelian_p2b')}
              lastRekapPdfLink={lastRekapPdf}
              isExportingPdf={isMutating}
            />
          )}

          {activeTab === 'ketersediaan' && (
            <KetersediaanStokTab
              userRole={activeRole}
              dataset={dataset}
              onRequestStockForApd={(kodeApd) => {
                setPrefillRequestApd(kodeApd);
                setActiveTab('permintaan');
              }}
              onOpenStokMasukForApd={(kodeApd) => {
                setPrefillMasukApd(kodeApd);
                setActiveTab('masuk');
              }}
              onOpenDistribusiTab={() => setActiveTab('keluar')}
            />
          )}

          {activeTab === 'audit_smk3' && activeRole !== 'SAFETY_OFFICER' && (
            <AuditSmk3Tab
              summary={smk3Summary}
              bulan={bulan}
              isBusy={isMutating}
              onNavigateTab={(tab) => {
                if (tab === 'admin' && activeRole !== 'ADMIN_IT_K3') {
                  notify('info', 'Menu Master Data & Audit Log hanya dapat diakses oleh Admin K3.');
                  return;
                }
                setActiveTab(tab);
              }}
              onExportSmk3ReportPdf={handleExportSmk3ReportPdf}
            />
          )}

          {activeTab === 'permintaan' && (
            <PermintaanStokTab
              userRole={activeRole}
              dataset={dataset}
              rekapRows={rekapRows}
              isBusy={isMutating}
              prefillApdKode={prefillRequestApd}
              onClearPrefillApd={() => setPrefillRequestApd(null)}
              onCreatePermintaan={handleCreatePermintaan}
              onProcessPermintaan={handleProcessPermintaan}
              onProceedToStokMasuk={(req) => {
                setPrefillMasukRequest(req);
                setActiveTab('masuk');
              }}
            />
          )}

          {activeTab === 'pembelian_p2b' && (
            <RekapPembelianP2bTab
              userRole={activeRole}
              dataset={dataset}
              isConnectedDrive={isDriveConnected}
              isSubmitting={isMutating}
              initialArrivalPp={initialArrivalPp}
              onClearInitialArrivalPp={() => setInitialArrivalPp(null)}
              onSubmitPembelian={handleSubmitMasuk}
              onRecordPartialDelivery={handleRecordPartialDelivery}
              onSaveMasterOK={handleSaveReferensiOK}
              onDeleteMasterOK={handleDeleteReferensiOK}
              onSaveMasterAPD={handleSaveReferensiAPD}
              onDeleteMasterAPD={handleDeleteReferensiAPD}
              onNotify={notify}
            />
          )}

          {activeTab === 'masuk' && activeRole !== 'SAFETY_OFFICER' && (
            <StokMasukTab
              dataset={dataset}
              isConnectedDrive={isDriveConnected}
              isSubmitting={isMutating}
              prefillRequest={prefillMasukRequest}
              onClearPrefill={() => setPrefillMasukRequest(null)}
              prefillApdKode={prefillMasukApd}
              onClearPrefillApd={() => setPrefillMasukApd(null)}
              onSubmitMasuk={handleSubmitMasuk}
              onUpdatePpGroup={handleUpdatePpGroup}
              onOpenEditReferensi={() => setActiveTab('referensi')}
              onOpenPartialArrivalForPp={(noPp) => {
                setInitialArrivalPp(noPp);
                setActiveTab('pembelian_p2b');
              }}
              onSaveMasterOK={handleSaveReferensiOK}
              onDeleteMasterOK={handleDeleteReferensiOK}
              onSaveMasterAPD={handleSaveReferensiAPD}
              onDeleteMasterAPD={handleDeleteReferensiAPD}
            />
          )}

          {activeTab === 'keluar' && (
            <DistribusiTab
              dataset={dataset}
              rekapRows={rekapRows}
              isConnectedDrive={isDriveConnected}
              isSubmitting={isMutating}
              onSubmitKeluar={handleSubmitKeluar}
              onAddMasterPekerja={handleAddMasterPekerja}
              onNotify={notify}
            />
          )}

          {activeTab === 'penarikan' && (
            <PenarikanTab
              userRole={activeRole}
              dataset={dataset}
              bulan={bulan}
              dept={dept}
              unit={unit}
              ok={ok}
              isConnectedDrive={isDriveConnected}
              isBusy={isMutating}
              onAddPeserta={handleAddPenarikanPeserta}
              onDeletePeserta={handleDeletePenarikanPeserta}
              onNotify={notify}
            />
          )}

          {activeTab === 'pdf' && (
            <PdfTab
              userRole={activeRole}
              dataset={dataset}
              isConnectedDrive={isDriveConnected}
              isBusy={isMutating}
              onGenerateRiksamaPdf={handleGenerateRiksamaPdf}
              onGenerateBastPdf={handleGenerateBastPdf}
              onGenerateRekapPdf={handleExportRekapPdf}
              onGenerateSmk3ReportPdf={handleExportSmk3ReportPdf}
            />
          )}

          {activeTab === 'referensi' && activeRole !== 'SAFETY_OFFICER' && (
            <ReferensiTab
              dataset={dataset}
              isBusy={isMutating}
              onSaveMasterOK={handleSaveReferensiOK}
              onDeleteMasterOK={handleDeleteReferensiOK}
              onSaveMasterAPD={handleSaveReferensiAPD}
              onDeleteMasterAPD={handleDeleteReferensiAPD}
              onResetReferensi={handleResetReferensiDefaults}
              onOpenStokMasuk={() => setActiveTab('masuk')}
              onNotify={notify}
            />
          )}

          {activeTab === 'admin' && activeRole === 'ADMIN_IT_K3' && (
            <AdminTab
              dataset={dataset}
              catalogImages={catalogImages}
              currentUsername={session.username}
              isBusy={isMutating}
              onSaveKuota={handleSaveKuota}
              onAddMasterAPD={handleAddMasterAPD}
              onUpdateApdImage={handleUpdateApdImage}
              onOpenTvLobby={() => setLobbyMode(true)}
              onAddMasterOK={handleAddMasterOK}
              onAddMasterPekerja={handleAddMasterPekerja}
              onCreateAccount={handleCreateAccount}
              onResetAccountPassword={handleResetAccountPassword}
              onToggleAccountActive={handleToggleAccountActive}
              onDeleteAccount={handleDeleteAccount}
              onNotify={notify}
            />
          )}

          {activeTab === 'sync' && (
            <SyncPanel
              userRole={activeRole}
              user={user}
              accessToken={accessToken}
              isLoggingIn={isLoggingIn}
              syncConfig={syncConfig}
              isSyncing={isSyncing}
              onLogin={() => handleGoogleLogin(activeRole)}
              onLogout={handleGoogleLogout}
              onAutoCreateWorkspace={handleAutoCreateWorkspace}
              onConnectExisting={handleConnectExisting}
              onBidirectionalSync={handleBidirectionalSync}
              onFormatErpSpreadsheet={handleFormatErpSpreadsheet}
              onProvisionDriveFolders={handleProvisionDriveFolders}
              onPullFromSheets={() => pullFromSheets()}
              onPushLocalToSheets={handlePushLocalToSheets}
              onUpdateAutoSync={handleUpdateAutoSync}
              onRequestConfirm={setConfirmRequest}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Explicit Confirmation Modal for Workspace Mutations */}
      <ConfirmModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-5 right-5 z-50 flex max-w-md flex-col gap-2"
          role="status"
          aria-live="polite"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs font-medium shadow-lg ${
                t.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : t.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-white text-slate-800'
              }`}
            >
              {t.type === 'error' ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              )}
              <span className="leading-relaxed">{t.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
