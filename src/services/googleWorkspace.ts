import { SHEET_HEADERS, SHEET_TABS } from '../data/initialData';
import {
  AuditLogEntry,
  DriveItemSummary,
  HseDataset,
  JenisTransaksiKeluar,
  KuotaConfig,
  KuotaScope,
  MasterAPD,
  MasterOK,
  MasterPekerja,
  normalizeUserRole,
  PermintaanStok,
  PrioritasPermintaan,
  StatusApdLama,
  StatusPermintaanStok,
  StatusReferensi,
  StatusRiksama,
  TransaksiKeluar,
  TransaksiMasuk,
  UserAccount,
} from '../types/hse';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

export class GoogleApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

async function googleFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (!headers.has('Content-Type') && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    let errMsg = `Google API Error (${res.status})`;
    try {
      const errBody = await res.json();
      errMsg = errBody?.error?.message || errMsg;
    } catch {
      // ignore non-JSON body
    }
    throw new GoogleApiError(errMsg, res.status);
  }
  return res.json() as Promise<T>;
}

/** Extract Google Spreadsheet or Drive Folder ID from a pasted URL or raw ID */
export function extractGoogleId(input: string): string {
  const trimmed = input.trim();
  const sheetMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (sheetMatch) return sheetMatch[1];
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9-_]+)/);
  if (folderMatch) return folderMatch[1];
  const fileMatch = trimmed.match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (fileMatch) return fileMatch[1];
  return trimmed;
}

/** List user's Google Spreadsheets */
export async function listDriveSpreadsheets(accessToken: string): Promise<DriveItemSummary[]> {
  const q = encodeURIComponent(
    "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false"
  );
  const fields = encodeURIComponent('files(id,name,mimeType,webViewLink,modifiedTime)');
  const data = await googleFetch<{ files?: DriveItemSummary[] }>(
    `${DRIVE_API}?q=${q}&orderBy=modifiedTime desc&pageSize=25&fields=${fields}`,
    accessToken
  );
  return data.files || [];
}

/** List user's Google Drive Folders */
export async function listDriveFolders(accessToken: string): Promise<DriveItemSummary[]> {
  const q = encodeURIComponent(
    "mimeType='application/vnd.google-apps.folder' and trashed=false"
  );
  const fields = encodeURIComponent('files(id,name,mimeType,webViewLink,modifiedTime)');
  const data = await googleFetch<{ files?: DriveItemSummary[] }>(
    `${DRIVE_API}?q=${q}&orderBy=modifiedTime desc&pageSize=25&fields=${fields}`,
    accessToken
  );
  return data.files || [];
}

/** Create a Google Drive folder (optionally inside a parent folder) */
export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveItemSummary> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }
  return googleFetch<DriveItemSummary>(
    `${DRIVE_API}?fields=id,name,mimeType,webViewLink`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(metadata),
    }
  );
}

/** Find or create a named subfolder inside a parent Google Drive folder */
export async function ensureDriveSubfolder(
  accessToken: string,
  parentFolderId: string,
  subfolderName: string
): Promise<string> {
  const safeName = subfolderName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${parentFolderId}' in parents and name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const search = await googleFetch<{ files?: DriveItemSummary[] }>(
    `${DRIVE_API}?q=${q}&fields=files(id,name)&pageSize=1`,
    accessToken
  );
  if (search.files && search.files.length > 0) {
    return search.files[0].id;
  }
  const created = await createDriveFolder(accessToken, subfolderName, parentFolderId);
  return created.id;
}

/** Find or create a nested folder path (e.g. "01_Dokumen_PP_P2B/2026/2026-12") */
export async function ensureDriveFolderPath(
  accessToken: string,
  rootFolderId: string,
  pathSegments: string[]
): Promise<string> {
  let currentId = rootFolderId;
  for (const rawSeg of pathSegments) {
    const seg = rawSeg.trim();
    if (!seg) continue;
    currentId = await ensureDriveSubfolder(accessToken, currentId, seg);
  }
  return currentId;
}

export const STRUCTURED_DRIVE_CATEGORIES = [
  '01_Dokumen_PP_P2B',
  '02_BA_Riksama_K3',
  '03_Dokumen_PDF_Resmi',
  '04_Bukti_Distribusi_Tukar',
  '05_Penarikan_Pemusnahan_SMK3',
] as const;

/** Provision the clean Year/Month organized folder tree inside the chosen Drive root folder */
export async function provisionStructuredDriveTree(
  accessToken: string,
  rootFolderId: string,
  isoDate?: string
): Promise<void> {
  const refDate = isoDate || new Date().toISOString().slice(0, 10);
  const year = refDate.slice(0, 4);
  const ym = refDate.slice(0, 7);
  for (const cat of STRUCTURED_DRIVE_CATEGORIES) {
    await ensureDriveFolderPath(accessToken, rootFolderId, [cat, year, ym]);
  }
}

/** Build a neat Category/Year/YYYY-MM subfolder path for Drive uploads */
export function buildArchiveDrivePath(
  category: (typeof STRUCTURED_DRIVE_CATEGORIES)[number],
  isoDate?: string
): string {
  const ref = isoDate && /^\d{4}-\d{2}/.test(isoDate) ? isoDate : new Date().toISOString().slice(0, 10);
  const year = ref.slice(0, 4);
  const ym = ref.slice(0, 7);
  return `${category}/${year}/${ym}`;
}

/** Upload a File or Blob to Google Drive using multipart upload (supports nested slash paths) */
export async function uploadFileToDrive(
  accessToken: string,
  file: Blob,
  fileName: string,
  parentFolderId?: string,
  subfolderPath?: string
): Promise<{ id: string; name: string; webViewLink: string }> {
  let targetFolderId = parentFolderId;
  if (parentFolderId && subfolderPath) {
    const segments = subfolderPath.split('/').filter(Boolean);
    targetFolderId = await ensureDriveFolderPath(accessToken, parentFolderId, segments);
  }

  const metadata: Record<string, unknown> = {
    name: fileName,
  };
  if (targetFolderId) {
    metadata.parents = [targetFolderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  const res = await fetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,webViewLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (!res.ok) {
    let errMsg = `Gagal mengunggah berkas ke Google Drive (${res.status})`;
    try {
      const errBody = await res.json();
      errMsg = errBody?.error?.message || errMsg;
    } catch {
      // ignore
    }
    throw new GoogleApiError(errMsg, res.status);
  }

  const uploaded = (await res.json()) as { id: string; name: string; webViewLink?: string };
  return {
    id: uploaded.id,
    name: uploaded.name,
    webViewLink:
      uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
  };
}

/** Get Google Drive folder metadata by ID */
export async function getDriveFolderMetadata(
  accessToken: string,
  folderId: string
): Promise<DriveItemSummary> {
  return googleFetch<DriveItemSummary>(
    `${DRIVE_API}/${encodeURIComponent(folderId)}?fields=id,name,mimeType,webViewLink`,
    accessToken
  );
}

export const ERP_EXECUTIVE_TABS = {
  DASHBOARD_STOK: '00_DASHBOARD_ERP_STOK',
  REKAP_P2B: '01_REKAP_PEMBELIAN_P2B',
  AUDIT_SMK3: '02_AUDIT_SMK3_ISO45001',
} as const;

/** Create a complete Enterprise HSE K3 Google Spreadsheet (3 live formula ERP tabs + 9 data tabs) */
export async function createHseSpreadsheet(
  accessToken: string,
  title: string,
  seedDataset?: HseDataset,
  parentFolderId?: string
): Promise<{ spreadsheetId: string; spreadsheetUrl: string; title: string }> {
  const allTabs = [...Object.values(ERP_EXECUTIVE_TABS), ...Object.values(SHEET_TABS)];

  const created = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
  }>(SHEETS_API, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title, locale: 'id_ID', timeZone: 'Asia/Jakarta' },
      sheets: allTabs.map((tabName) => ({
        properties: {
          title: tabName,
          gridProperties: { frozenRowCount: tabName.startsWith('0') ? 4 : 1 },
        },
      })),
    }),
  });

  // Move spreadsheet into chosen Drive folder if provided
  if (parentFolderId) {
    try {
      await googleFetch(
        `${DRIVE_API}/${encodeURIComponent(created.spreadsheetId)}?addParents=${encodeURIComponent(parentFolderId)}&fields=id,parents`,
        accessToken,
        { method: 'PATCH' }
      );
    } catch {
      // Non-fatal if moving to folder fails
    }
  }

  const effectiveDataset: HseDataset = seedDataset || {
    masterOK: [],
    masterAPD: [],
    pekerja: [],
    masuk: [],
    keluar: [],
    kuotaConfig: [],
    auditLog: [],
    accounts: [],
    permintaanStok: [],
  };

  // Write all 9 operational data tabs
  await pushFullDatasetToSheets(accessToken, created.spreadsheetId, effectiveDataset);

  // Build the 3 live formula ERP dashboard & SMK3 tabs + apply executive formatting
  try {
    await syncEnterpriseErpSheets(accessToken, created.spreadsheetId, effectiveDataset);
  } catch {
    // Non-fatal formatting fallback
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title: created.properties.title,
  };
}

/** Verify existing spreadsheet metadata and create any missing HSE K3 tabs + headers */
export async function ensureHseSpreadsheetStructure(
  accessToken: string,
  spreadsheetId: string
): Promise<{ title: string; spreadsheetUrl: string; createdTabs: string[] }> {
  const meta = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{ properties: { title: string; sheetId: number } }>;
  }>(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(title,sheetId)`,
    accessToken
  );

  const existingTitles = new Set(meta.sheets.map((s) => s.properties.title));
  const missingTabs = Object.values(SHEET_TABS).filter((t) => !existingTitles.has(t));

  if (missingTabs.length > 0) {
    await googleFetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((tabName) => ({
            addSheet: {
              properties: {
                title: tabName,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          })),
        }),
      }
    );

    // Initialize headers on newly added tabs
    await googleFetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: missingTabs.map((tabName) => ({
            range: `'${tabName}'!A1`,
            values: [SHEET_HEADERS[tabName]],
          })),
        }),
      }
    );
  }

  return {
    title: meta.properties.title,
    spreadsheetUrl: meta.spreadsheetUrl,
    createdTabs: missingTabs,
  };
}

// Serializers to row arrays
export function serializeMasterOK(item: MasterOK): (string | number | boolean)[] {
  return [
    item.Kode_OK,
    item.Departemen,
    item.Unit_Kerja,
    item.Mapping_Kode_APD_HIRADC,
    item.Nama_Pekerjaan || '',
    item.Area_Kerja || '',
    item.Jumlah_Tenaga ?? '',
    item.PIC_Pengawas || '',
    item.No_Badge_Pengawas || '',
    item.Bagian_Pengawas || '',
    item.Status || 'AKTIF',
    item.Kode_Pengganti || '',
    item.Catatan_Status || '',
  ];
}

export function serializeMasterAPD(item: MasterAPD): (string | number | boolean)[] {
  return [
    item.Kode_APD,
    item.Nama_Product,
    item.Merk_Tipe,
    item.Satuan,
    item.Stok_Awal_Migrasi,
    item.Stok_Minimum_Alert,
    item.Kategori || '',
    item.Deskripsi_APD || '',
    item.Ukuran_Tipe_Warna || '',
    item.Status || 'AKTIF',
    item.Kode_Pengganti || '',
    item.Catatan_Status || '',
  ];
}

export function serializePekerja(item: MasterPekerja): (string | number | boolean)[] {
  return [
    item.NIK,
    item.Nama_Pekerja,
    item.Departemen,
    item.Unit_Kerja,
    item.Kode_OK,
    item.No_Badge || '',
    item.NIK_KTP || '',
    item.Jabatan || '',
    item.Hak_APD || '',
  ];
}

export function serializeMasuk(item: TransaksiMasuk): (string | number | boolean)[] {
  return [
    item.ID_Masuk,
    item.Tanggal_Masuk,
    item.No_PP,
    item.No_PO,
    item.Kode_OK,
    item.Departemen,
    item.Unit_Kerja,
    item.Kode_APD,
    item.Qty_Masuk,
    item.Verified_HSE ? 'TRUE' : 'FALSE',
    item.Status_Riksama,
    item.Link_Bukti_Beli,
    item.Link_BA_Riksama,
    item.Link_PDF,
    item.Input_By,
    item.Uraian_Pekerjaan || '',
    item.Estimasi_Bulan ?? '',
    item.Point || '',
    item.Nama_File_PP || '',
    item.Nama_File_Riksama || '',
    item.Qty_Dipesan ?? item.Qty_Masuk,
    item.Vendor_P2B || '',
    item.Riwayat_Kedatangan && item.Riwayat_Kedatangan.length > 0
      ? JSON.stringify(item.Riwayat_Kedatangan)
      : '',
  ];
}

export function serializeKeluar(item: TransaksiKeluar): (string | number | boolean)[] {
  return [
    item.ID_Keluar,
    item.Tanggal_Keluar,
    item.NIK,
    item.Nama_Pekerja,
    item.Departemen,
    item.Unit_Kerja,
    item.Kode_OK,
    item.Kode_APD,
    item.Qty_Keluar,
    item.Jenis_Transaksi,
    item.Sisa_Kuota_Tahun_Ini,
    item.Status_APD_Lama,
    item.Override_HIRADC,
    item.Link_Foto_APD_Lama,
    item.Link_Foto_Terima,
    item.Link_PDF,
    item.Input_By,
  ];
}

export function serializeKuota(item: KuotaConfig): (string | number | boolean)[] {
  return [
    item.ID_Config,
    item.Scope,
    item.Scope_ID,
    item.Tahun,
    item.Kuota_Per_Tahun,
    item.Updated_By,
    item.Updated_At,
  ];
}

export function serializeAudit(item: AuditLogEntry): (string | number | boolean)[] {
  return [item.Timestamp, item.User_Email, item.Role, item.Aksi, item.Detail_JSON];
}

export function serializeAccount(item: UserAccount): (string | number | boolean)[] {
  return [
    item.Username,
    item.Password_Hash,
    item.Password_Plain || '',
    item.Nama_Lengkap,
    item.Role,
    item.Aktif ? 'TRUE' : 'FALSE',
    item.Updated_By,
    item.Updated_At,
  ];
}

export function serializePermintaanStok(item: PermintaanStok): (string | number | boolean)[] {
  return [
    item.ID_Permintaan,
    item.Tanggal_Permintaan,
    item.Pemohon_Username,
    item.Pemohon_Nama,
    item.Kode_OK,
    item.Departemen,
    item.Unit_Kerja,
    item.Kode_APD,
    item.Qty_Diminta,
    item.Prioritas,
    item.Catatan_Safety,
    item.Status,
    item.No_PP,
    item.No_PO,
    item.Catatan_PIC,
    item.Diproses_Oleh,
    item.Updated_At,
  ];
}

function rowsToObjects(values?: string[][]): Record<string, string>[] {
  if (!values || values.length < 2) return [];
  const headers = values[0].map((h) => String(h || '').trim());
  return values.slice(1).reduce<Record<string, string>[]>((acc, row) => {
    const hasContent = row.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasContent) return acc;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = row[idx] !== undefined ? String(row[idx]).trim() : '';
    });
    acc.push(obj);
    return acc;
  }, []);
}

/** Pull all 7 HSE K3 tabs from Google Sheets in a single batchGet request */
export async function pullAllFromSheets(
  accessToken: string,
  spreadsheetId: string
): Promise<HseDataset> {
  const ranges = Object.values(SHEET_TABS)
    .map((tab) => `ranges=${encodeURIComponent(`'${tab}'!A:Z`)}`)
    .join('&');

  const res = await googleFetch<{
    valueRanges?: Array<{ range: string; values?: string[][] }>;
  }>(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${ranges}`, accessToken);

  const byTab = new Map<string, string[][]>();
  const tabsOrder = Object.values(SHEET_TABS);
  (res.valueRanges || []).forEach((vr, index) => {
    const tabName = tabsOrder[index];
    if (tabName) {
      byTab.set(tabName, vr.values || []);
    }
  });

  const masterOK: MasterOK[] = rowsToObjects(byTab.get(SHEET_TABS.MASTER_OK)).map((r) => ({
    Kode_OK: r.Kode_OK || '',
    Departemen: r.Departemen || '',
    Unit_Kerja: r.Unit_Kerja || '',
    Mapping_Kode_APD_HIRADC: r.Mapping_Kode_APD_HIRADC || '',
    Nama_Pekerjaan: r.Nama_Pekerjaan || '',
    Area_Kerja: r.Area_Kerja || '',
    Jumlah_Tenaga: r.Jumlah_Tenaga ? Number(r.Jumlah_Tenaga) : undefined,
    PIC_Pengawas: r.PIC_Pengawas || '',
    No_Badge_Pengawas: r.No_Badge_Pengawas || '',
    Bagian_Pengawas: r.Bagian_Pengawas || '',
    Status: (String(r.Status || '').toUpperCase() === 'USANG'
      ? 'USANG'
      : 'AKTIF') as StatusReferensi,
    Kode_Pengganti: r.Kode_Pengganti || '',
    Catatan_Status: r.Catatan_Status || '',
  }));

  const masterAPD: MasterAPD[] = rowsToObjects(byTab.get(SHEET_TABS.MASTER_APD)).map((r) => ({
    Kode_APD: r.Kode_APD || '',
    Nama_Product: r.Nama_Product || '',
    Merk_Tipe: r.Merk_Tipe || '',
    Satuan: r.Satuan || 'Unit',
    Stok_Awal_Migrasi: Number(r.Stok_Awal_Migrasi || 0),
    Stok_Minimum_Alert: Number(r.Stok_Minimum_Alert || 5),
    Kategori: r.Kategori || '',
    Deskripsi_APD: r.Deskripsi_APD || '',
    Ukuran_Tipe_Warna: r.Ukuran_Tipe_Warna || '',
    Status: (String(r.Status || '').toUpperCase() === 'USANG'
      ? 'USANG'
      : 'AKTIF') as StatusReferensi,
    Kode_Pengganti: r.Kode_Pengganti || '',
    Catatan_Status: r.Catatan_Status || '',
  }));

  const pekerja: MasterPekerja[] = rowsToObjects(byTab.get(SHEET_TABS.MASTER_PEKERJA)).map(
    (r) => ({
      NIK: r.NIK || '',
      No_Badge: r.No_Badge || '',
      NIK_KTP: r.NIK_KTP || '',
      Nama_Pekerja: r.Nama_Pekerja || '',
      Jabatan: r.Jabatan || '',
      Departemen: r.Departemen || '',
      Unit_Kerja: r.Unit_Kerja || '',
      Kode_OK: r.Kode_OK || '',
      Hak_APD: r.Hak_APD || '',
    })
  );

  const masuk: TransaksiMasuk[] = rowsToObjects(byTab.get(SHEET_TABS.TRANSAKSI_MASUK)).map(
    (r) => ({
      ID_Masuk: r.ID_Masuk || '',
      Tanggal_Masuk: r.Tanggal_Masuk || '',
      No_PP: r.No_PP || '',
      No_PO: r.No_PO || '',
      Kode_OK: r.Kode_OK || '',
      Departemen: r.Departemen || '',
      Unit_Kerja: r.Unit_Kerja || '',
      Kode_APD: r.Kode_APD || '',
      Qty_Masuk: Number(r.Qty_Masuk || 0),
      Verified_HSE: String(r.Verified_HSE || '').toUpperCase() === 'TRUE',
      Status_Riksama:
        r.Status_Riksama === 'LULUS_RIKSAMA' ? 'LULUS_RIKSAMA' : ('KARANTINA_BELUM_VERIF' as StatusRiksama),
      Link_Bukti_Beli: r.Link_Bukti_Beli || '',
      Link_BA_Riksama: r.Link_BA_Riksama || '',
      Link_PDF: r.Link_PDF || '',
      Input_By: r.Input_By || '',
      Uraian_Pekerjaan: r.Uraian_Pekerjaan || '',
      Estimasi_Bulan: r.Estimasi_Bulan ? Number(r.Estimasi_Bulan) : undefined,
      Point: r.Point || '',
      Nama_File_PP: r.Nama_File_PP || '',
      Nama_File_Riksama: r.Nama_File_Riksama || '',
      Qty_Dipesan:
        r.Qty_Dipesan !== undefined && r.Qty_Dipesan !== ''
          ? Number(r.Qty_Dipesan)
          : Number(r.Qty_Masuk || 0),
      Vendor_P2B: r.Vendor_P2B || '',
      Riwayat_Kedatangan: (() => {
        if (!r.Riwayat_Kedatangan_JSON) return undefined;
        try {
          const parsed = JSON.parse(r.Riwayat_Kedatangan_JSON);
          return Array.isArray(parsed) ? parsed : undefined;
        } catch {
          return undefined;
        }
      })(),
    })
  );

  const keluar: TransaksiKeluar[] = rowsToObjects(byTab.get(SHEET_TABS.TRANSAKSI_KELUAR)).map(
    (r) => ({
      ID_Keluar: r.ID_Keluar || '',
      Tanggal_Keluar: r.Tanggal_Keluar || '',
      NIK: r.NIK || '',
      Nama_Pekerja: r.Nama_Pekerja || '',
      Departemen: r.Departemen || '',
      Unit_Kerja: r.Unit_Kerja || '',
      Kode_OK: r.Kode_OK || '',
      Kode_APD: r.Kode_APD || '',
      Qty_Keluar: Number(r.Qty_Keluar || 0),
      Jenis_Transaksi: (['BARU', 'TUKAR_RUTIN', 'RUSAK', 'PENARIKAN_LANGSUNG'].includes(
        r.Jenis_Transaksi
      )
        ? r.Jenis_Transaksi
        : 'BARU') as JenisTransaksiKeluar,
      Sisa_Kuota_Tahun_Ini: Number(r.Sisa_Kuota_Tahun_Ini || 0),
      Status_APD_Lama: ([
        'TIDAK_BERLAKU',
        'DITARIK_DIMUSNAHKAN',
        'DITARIK_KARANTINA',
        'HILANG_TERCATAT',
      ].includes(r.Status_APD_Lama)
        ? r.Status_APD_Lama
        : 'TIDAK_BERLAKU') as StatusApdLama,
      Override_HIRADC: r.Override_HIRADC || '',
      Link_Foto_APD_Lama: r.Link_Foto_APD_Lama || '',
      Link_Foto_Terima: r.Link_Foto_Terima || '',
      Link_PDF: r.Link_PDF || '',
      Input_By: r.Input_By || '',
    })
  );

  const kuotaConfig: KuotaConfig[] = rowsToObjects(byTab.get(SHEET_TABS.KUOTA_CONFIG)).map(
    (r) => ({
      ID_Config: r.ID_Config || '',
      Scope: (['GLOBAL', 'UNIT_KERJA', 'KODE_OK', 'KODE_APD'].includes(r.Scope)
        ? r.Scope
        : 'GLOBAL') as KuotaScope,
      Scope_ID: r.Scope_ID || 'ALL',
      Tahun: Number(r.Tahun || new Date().getFullYear()),
      Kuota_Per_Tahun: Number(r.Kuota_Per_Tahun || 1),
      Updated_By: r.Updated_By || '',
      Updated_At: r.Updated_At || '',
    })
  );

  const auditLog: AuditLogEntry[] = rowsToObjects(byTab.get(SHEET_TABS.AUDIT_LOG)).map((r) => ({
    Timestamp: r.Timestamp || '',
    User_Email: r.User_Email || '',
    Role: r.Role || '',
    Aksi: r.Aksi || '',
    Detail_JSON: r.Detail_JSON || '{}',
  }));

  const accounts: UserAccount[] = rowsToObjects(byTab.get(SHEET_TABS.MASTER_AKUN)).map((r) => ({
    Username: r.Username || '',
    Password_Hash: r.Password_Hash || '',
    Password_Plain: r.Password || '',
    Nama_Lengkap: r.Nama_Lengkap || '',
    Role: normalizeUserRole(r.Role),
    Aktif: String(r.Aktif || 'TRUE').toUpperCase() !== 'FALSE',
    Updated_By: r.Updated_By || '',
    Updated_At: r.Updated_At || '',
  }));

  const permintaanStok: PermintaanStok[] = rowsToObjects(
    byTab.get(SHEET_TABS.PERMINTAAN_STOK)
  ).map((r) => ({
    ID_Permintaan: r.ID_Permintaan || '',
    Tanggal_Permintaan: r.Tanggal_Permintaan || '',
    Pemohon_Username: r.Pemohon_Username || '',
    Pemohon_Nama: r.Pemohon_Nama || '',
    Kode_OK: r.Kode_OK || '',
    Departemen: r.Departemen || '',
    Unit_Kerja: r.Unit_Kerja || '',
    Kode_APD: r.Kode_APD || '',
    Qty_Diminta: Number(r.Qty_Diminta || 0),
    Prioritas: (r.Prioritas === 'MENDESAK' ? 'MENDESAK' : 'RUTIN') as PrioritasPermintaan,
    Catatan_Safety: r.Catatan_Safety || '',
    Status: (['MENUNGGU_PIC', 'DIPROSES_BELI', 'SELESAI_MASUK', 'DITOLAK'].includes(r.Status)
      ? r.Status
      : 'MENUNGGU_PIC') as StatusPermintaanStok,
    No_PP: r.No_PP || '',
    No_PO: r.No_PO || '',
    Catatan_PIC: r.Catatan_PIC || '',
    Diproses_Oleh: r.Diproses_Oleh || '',
    Updated_At: r.Updated_At || '',
  }));

  return {
    masterOK,
    masterAPD,
    pekerja,
    masuk,
    keluar,
    kuotaConfig,
    auditLog,
    accounts,
    permintaanStok,
  };
}

/** Overwrite all 7 tabs with the current dataset (only called after explicit user confirmation) */
export async function pushFullDatasetToSheets(
  accessToken: string,
  spreadsheetId: string,
  dataset: HseDataset
): Promise<void> {
  const clearRanges = Object.values(SHEET_TABS).map((tab) => `'${tab}'!A:Z`);
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ ranges: clearRanges }),
    }
  );

  const payload = [
    {
      range: `'${SHEET_TABS.MASTER_OK}'!A1`,
      values: [SHEET_HEADERS[SHEET_TABS.MASTER_OK], ...dataset.masterOK.map(serializeMasterOK)],
    },
    {
      range: `'${SHEET_TABS.MASTER_APD}'!A1`,
      values: [SHEET_HEADERS[SHEET_TABS.MASTER_APD], ...dataset.masterAPD.map(serializeMasterAPD)],
    },
    {
      range: `'${SHEET_TABS.MASTER_PEKERJA}'!A1`,
      values: [
        SHEET_HEADERS[SHEET_TABS.MASTER_PEKERJA],
        ...dataset.pekerja.map(serializePekerja),
      ],
    },
    {
      range: `'${SHEET_TABS.TRANSAKSI_MASUK}'!A1`,
      values: [
        SHEET_HEADERS[SHEET_TABS.TRANSAKSI_MASUK],
        ...dataset.masuk.map(serializeMasuk),
      ],
    },
    {
      range: `'${SHEET_TABS.TRANSAKSI_KELUAR}'!A1`,
      values: [
        SHEET_HEADERS[SHEET_TABS.TRANSAKSI_KELUAR],
        ...dataset.keluar.map(serializeKeluar),
      ],
    },
    {
      range: `'${SHEET_TABS.KUOTA_CONFIG}'!A1`,
      values: [
        SHEET_HEADERS[SHEET_TABS.KUOTA_CONFIG],
        ...dataset.kuotaConfig.map(serializeKuota),
      ],
    },
    {
      range: `'${SHEET_TABS.AUDIT_LOG}'!A1`,
      values: [SHEET_HEADERS[SHEET_TABS.AUDIT_LOG], ...dataset.auditLog.map(serializeAudit)],
    },
    {
      range: `'${SHEET_TABS.MASTER_AKUN}'!A1`,
      values: [
        SHEET_HEADERS[SHEET_TABS.MASTER_AKUN],
        ...dataset.accounts.map(serializeAccount),
      ],
    },
    {
      range: `'${SHEET_TABS.PERMINTAAN_STOK}'!A1`,
      values: [
        SHEET_HEADERS[SHEET_TABS.PERMINTAAN_STOK],
        ...(dataset.permintaanStok || []).map(serializePermintaanStok),
      ],
    },
  ];

  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: payload,
      }),
    }
  );
}

/** Append one or more rows to a specific sheet tab */
export async function appendRowsToSheet(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  rows: (string | number | boolean)[][]
): Promise<void> {
  const range = encodeURIComponent(`'${tabName}'!A1`);
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ values: rows }),
    }
  );
}

/** Update an existing row by matching column A (ID) in a sheet tab */
export async function updateRowByIdInSheet(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  idValue: string,
  newRow: (string | number | boolean)[]
): Promise<boolean> {
  const colARange = encodeURIComponent(`'${tabName}'!A:A`);
  const existing = await googleFetch<{ values?: string[][] }>(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${colARange}`,
    accessToken
  );

  const rows = existing.values || [];
  const rowIndex = rows.findIndex((r) => String(r[0] || '').trim() === idValue);
  if (rowIndex === -1) {
    return false;
  }

  const sheetRowNumber = rowIndex + 1;
  const targetRange = encodeURIComponent(`'${tabName}'!A${sheetRowNumber}`);
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${targetRange}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [newRow] }),
    }
  );
  return true;
}

/** Replace all rows in a single sheet tab (header + rows), useful when master reference rows are edited, renamed, or deleted */
export async function replaceTabRowsInSheet(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  rows: (string | number | boolean)[][]
): Promise<void> {
  const clearRange = `'${tabName}'!A:Z`;
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ ranges: [clearRange] }),
    }
  );

  const header = SHEET_HEADERS[tabName] || [];
  const targetRange = encodeURIComponent(`'${tabName}'!A1`);
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${targetRange}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [header, ...rows],
      }),
    }
  );
}

/**
 * Build & refresh the 3 live-formula Enterprise ERP & SMK3 Audit tabs in Google Sheets
 * and apply international-standard formatting (dark navy headers, frozen rows, tab colors).
 */
export async function syncEnterpriseErpSheets(
  accessToken: string,
  spreadsheetId: string,
  dataset: HseDataset
): Promise<void> {
  const meta = await googleFetch<{
    sheets: Array<{ properties: { title: string; sheetId: number } }>;
  }>(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(title,sheetId)`,
    accessToken
  );

  const sheetMap = new Map(meta.sheets.map((s) => [s.properties.title, s.properties.sheetId]));
  const missingExecutive = Object.values(ERP_EXECUTIVE_TABS).filter((t) => !sheetMap.has(t));

  if (missingExecutive.length > 0) {
    const addRes = await googleFetch<{
      replies?: Array<{ addSheet?: { properties?: { title: string; sheetId: number } } }>;
    }>(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingExecutive.map((title, idx) => ({
          addSheet: {
            properties: {
              title,
              index: idx,
              gridProperties: { frozenRowCount: 4 },
            },
          },
        })),
      }),
    });
    (addRes.replies || []).forEach((rep) => {
      const p = rep.addSheet?.properties;
      if (p) sheetMap.set(p.title, p.sheetId);
    });
  }

  const syncedAtStr = new Date().toLocaleString('id-ID');
  const apdCount = Math.max(1, dataset.masterAPD.length);

  // Tab 1: 00_DASHBOARD_ERP_STOK (100% live Google Sheets formulas!)
  const dashboardRows: (string | number)[][] = [
    ['SISTEM ERP MANAJEMEN APD K3 — DASHBOARD STOK LIVE (ISO 45001:2018 & SMK3 PP 50/2012)', '', '', '', '', '', '', '', '', '', ''],
    [`Sinkronisasi Terakhir: ${syncedAtStr}`, '', 'Total SKU APD:', '=COUNTA(Master_APD!A2:A)', 'Total Stok Ready:', '=SUM(H5:H)', 'Total Kekurangan P2B:', '=SUM(J5:J)', 'Item Kritis/Habis:', '=COUNTIF(K5:K,"HABIS")+COUNTIF(K5:K,"MENIPIS")', ''],
    ['Edit langsung pada tab Transaksi_Masuk / Transaksi_Keluar / Master_APD akan otomatis memperbarui angka di bawah ini.', '', '', '', '', '', '', '', '', '', ''],
    ['Kode_APD', 'Nama_Product', 'Kategori', 'Satuan', 'Stok_Awal', 'Masuk_Lulus_Riksama', 'Keluar_Distribusi', 'Stok_Ready_Live', 'Dipesan_P2B', 'Kekurangan_P2B', 'Status_Stok'],
  ];

  for (let i = 0; i < apdCount; i++) {
    const srcRow = i + 2;
    const dstRow = i + 5;
    dashboardRows.push([
      `=Master_APD!A${srcRow}`,
      `=Master_APD!B${srcRow}`,
      `=Master_APD!G${srcRow}`,
      `=Master_APD!D${srcRow}`,
      `=IF(A${dstRow}="","",N(Master_APD!E${srcRow}))`,
      `=IF(A${dstRow}="","",SUMIFS(Transaksi_Masuk!I:I,Transaksi_Masuk!H:H,A${dstRow},Transaksi_Masuk!K:K,"LULUS_RIKSAMA"))`,
      `=IF(A${dstRow}="","",SUMIFS(Transaksi_Keluar!I:I,Transaksi_Keluar!H:H,A${dstRow},Transaksi_Keluar!J:J,"<>PENARIKAN_LANGSUNG"))`,
      `=IF(A${dstRow}="","",MAX(0,E${dstRow}+F${dstRow}-G${dstRow}))`,
      `=IF(A${dstRow}="","",SUMIFS(Transaksi_Masuk!U:U,Transaksi_Masuk!H:H,A${dstRow}))`,
      `=IF(A${dstRow}="","",MAX(0,I${dstRow}-SUMIFS(Transaksi_Masuk!I:I,Transaksi_Masuk!H:H,A${dstRow})))`,
      `=IF(A${dstRow}="","",IF(H${dstRow}<=0,"HABIS",IF(H${dstRow}<=N(Master_APD!F${srcRow}),"MENIPIS","AMAN")))`,
    ]);
  }

  // Tab 2: 01_REKAP_PEMBELIAN_P2B (Live formula shortage & delivery tracker)
  const masukCount = Math.max(1, dataset.masuk.length);
  const p2bRows: (string | number)[][] = [
    ['REKAPAN PEMBELIAN BARANG VIA DEPARTEMEN P2B & MONITORING KEKURANGAN (PARSIAL)', '', '', '', '', '', '', '', '', '', '', ''],
    [`Diperbarui: ${syncedAtStr}`, '', 'Total Item PP:', '=COUNTA(Transaksi_Masuk!A2:A)', 'Total Dipesan:', '=SUM(F5:F)', 'Sudah Datang:', '=SUM(G5:G)', 'Total Kekurangan:', '=SUM(H5:H)', 'Sampai Sebagian:', '=COUNTIF(J5:J,"SAMPAI SEBAGIAN")'],
    ['Angka kekurangan & status dihitung otomatis dari tab Transaksi_Masuk (Qty_Dipesan vs Qty_Masuk).', '', '', '', '', '', '', '', '', '', '', ''],
    ['No_PP', 'No_PO', 'Tanggal_PP', 'Kode_OK', 'Kode_APD', 'Qty_Dipesan', 'Sudah_Datang', 'Kekurangan', 'Persen_Datang', 'Status_Kedatangan', 'Link_Dokumen_PP', 'Link_BA_Riksama'],
  ];

  for (let i = 0; i < masukCount; i++) {
    const srcRow = i + 2;
    const dstRow = i + 5;
    p2bRows.push([
      `=Transaksi_Masuk!C${srcRow}`,
      `=Transaksi_Masuk!D${srcRow}`,
      `=Transaksi_Masuk!B${srcRow}`,
      `=Transaksi_Masuk!E${srcRow}`,
      `=Transaksi_Masuk!H${srcRow}`,
      `=IF(A${dstRow}="","",IF(Transaksi_Masuk!U${srcRow}="",N(Transaksi_Masuk!I${srcRow}),N(Transaksi_Masuk!U${srcRow})))`,
      `=IF(A${dstRow}="","",N(Transaksi_Masuk!I${srcRow}))`,
      `=IF(A${dstRow}="","",MAX(0,F${dstRow}-G${dstRow}))`,
      `=IF(A${dstRow}="","",IF(F${dstRow}=0,1,MIN(1,G${dstRow}/F${dstRow})))`,
      `=IF(A${dstRow}="","",IF(H${dstRow}<=0,"LENGKAP",IF(G${dstRow}>0,"SAMPAI SEBAGIAN","BELUM DATANG")))`,
      `=IF(Transaksi_Masuk!L${srcRow}="","—",HYPERLINK(Transaksi_Masuk!L${srcRow},"Buka PDF PP"))`,
      `=IF(Transaksi_Masuk!M${srcRow}="","—",HYPERLINK(Transaksi_Masuk!M${srcRow},"Buka BA Riksama"))`,
    ]);
  }

  // Tab 3: 02_AUDIT_SMK3_ISO45001 (Live Compliance Control Sheet)
  const auditSmk3Rows: (string | number)[][] = [
    ['MATRIKS KEPATUHAN AUDIT SMK3 PP 50/2012 & ISO 45001:2018 (OTOMATIS)', '', '', '', '', ''],
    [`Evaluasi Terakhir: ${syncedAtStr}`, '', 'Standar:', 'PP No. 50/2012 (166 Kriteria) & ISO 45001', '', ''],
    ['Seluruh indikator kepatuhan di bawah dihitung langsung dari data real-time spreadsheet.', '', '', '', '', ''],
    ['Kriteria', 'Klausul & Fokus Audit', 'Metrik Terukur', 'Nilai Aktual', 'Status Kepatuhan', 'Bukti Terkait'],
    ['6.1.6', 'Pengadaan & Pemeriksaan Fisik APD (Riksama K3)', 'Persentase PP Lulus Riksama', '=IF(COUNTA(Transaksi_Masuk!A2:A)=0,1,COUNTIF(Transaksi_Masuk!K2:K,"LULUS_RIKSAMA")/COUNTA(Transaksi_Masuk!A2:A))', '=IF(D5>=0.85,"SESUAI","PERHATIAN")', 'Tab Transaksi_Masuk & Folder 02_BA_Riksama_K3'],
    ['6.1.7', 'Distribusi, Penukaran & Kesesuaian HIRADC', 'Total Distribusi & Penukaran Tercatat', '=COUNTA(Transaksi_Keluar!A2:A)', '=IF(D6>=0,"SESUAI","PERHATIAN")', 'Tab Transaksi_Keluar & Folder 04_Bukti_Distribusi_Tukar'],
    ['6.1.8', 'Penarikan & Pemusnahan APD Lama / Rusak', 'Transaksi Tukar/Rusak dengan Status APD Lama', '=COUNTIF(Transaksi_Keluar!L2:L,"<>TIDAK_BERLAKU")', '=IF(D7>=0,"SESUAI","PERHATIAN")', 'Tab Transaksi_Keluar & Folder 05_Penarikan_Pemusnahan_SMK3'],
    ['ISO 7.5', 'Informasi Terdokumentasi & Jejak Audit', 'Total Catatan Audit Log', '=COUNTA(Audit_Log!A2:A)', '=IF(D8>0,"SESUAI","PERHATIAN")', 'Tab Audit_Log (Web App + Manual Edit Sheets)'],
    ['P2B-CTRL', 'Pengendalian Pengadaan & Kekurangan P2B', 'Total Unit Kekurangan P2B Aktif', `=SUM('${ERP_EXECUTIVE_TABS.REKAP_P2B}'!H5:H)`, '=IF(D9=0,"SESUAI","PERHATIAN")', `Tab ${ERP_EXECUTIVE_TABS.REKAP_P2B}`],
  ];

  // Clear & write the 3 executive tabs
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: Object.values(ERP_EXECUTIVE_TABS).map((t) => `'${t}'!A:Z`),
      }),
    }
  );

  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `'${ERP_EXECUTIVE_TABS.DASHBOARD_STOK}'!A1`, values: dashboardRows },
          { range: `'${ERP_EXECUTIVE_TABS.REKAP_P2B}'!A1`, values: p2bRows },
          { range: `'${ERP_EXECUTIVE_TABS.AUDIT_SMK3}'!A1`, values: auditSmk3Rows },
        ],
      }),
    }
  );

  // Apply crisp executive styling across all existing tabs
  const formatRequests: Record<string, unknown>[] = [];
  const allStyledTabs: Array<{ title: string; headerRowIdx: number; color: { red: number; green: number; blue: number } }> = [
    { title: ERP_EXECUTIVE_TABS.DASHBOARD_STOK, headerRowIdx: 3, color: { red: 0.03, green: 0.49, blue: 0.55 } },
    { title: ERP_EXECUTIVE_TABS.REKAP_P2B, headerRowIdx: 3, color: { red: 0.85, green: 0.47, blue: 0.02 } },
    { title: ERP_EXECUTIVE_TABS.AUDIT_SMK3, headerRowIdx: 3, color: { red: 0.09, green: 0.64, blue: 0.29 } },
    ...Object.values(SHEET_TABS).map((title) => ({
      title,
      headerRowIdx: 0,
      color: { red: 0.04, green: 0.12, blue: 0.19 },
    })),
  ];

  allStyledTabs.forEach(({ title, headerRowIdx, color }) => {
    const sheetId = sheetMap.get(title);
    if (sheetId === undefined) return;

    // Tab color + frozen rows
    formatRequests.push({
      updateSheetProperties: {
        properties: {
          sheetId,
          tabColor: color,
          gridProperties: { frozenRowCount: headerRowIdx + 1 },
        },
        fields: 'tabColor,gridProperties.frozenRowCount',
      },
    });

    // Title Banner styling for executive tabs
    if (headerRowIdx > 0) {
      formatRequests.push({
        repeatCell: {
          range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 12 },
          cell: {
            userEnteredFormat: {
              backgroundColor: { red: 0.043, green: 0.122, blue: 0.188 },
              textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, bold: true, fontSize: 11 },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      });
      formatRequests.push({
        repeatCell: {
          range: { sheetId, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 12 },
          cell: {
            userEnteredFormat: {
              backgroundColor: { red: 0.945, green: 0.961, blue: 0.976 },
              textFormat: { bold: true, fontSize: 9.5 },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      });
    }

    // Header row styling
    formatRequests.push({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: headerRowIdx,
          endRowIndex: headerRowIdx + 1,
          startColumnIndex: 0,
          endColumnIndex: 23,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.043, green: 0.122, blue: 0.188 },
            textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, bold: true, fontSize: 9.5 },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    });
  });

  if (formatRequests.length > 0) {
    await googleFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: formatRequests }),
    });
  }
}

/**
 * Bidirectional dataset merger: combines edits made directly in Google Sheets with
 * records created/updated in the Web App by primary key so neither side loses data.
 */
export function mergeDatasetsBidirectional(
  local: HseDataset,
  remote: HseDataset
): {
  merged: HseDataset;
  stats: { pulledFromSheets: number; pushedFromWeb: number };
} {
  let pulledFromSheets = 0;
  let pushedFromWeb = 0;

  function mergeByKey<T>(
    localArr: T[],
    remoteArr: T[],
    getKey: (item: T) => string,
    preferRemoteOnConflict = true
  ): T[] {
    const map = new Map<string, T>();
    const localKeys = new Set<string>();
    const remoteKeys = new Set<string>();

    localArr.forEach((item) => {
      const k = getKey(item);
      if (!k) return;
      localKeys.add(k);
      map.set(k, item);
    });

    remoteArr.forEach((item) => {
      const k = getKey(item);
      if (!k) return;
      remoteKeys.add(k);
      if (!map.has(k)) {
        pulledFromSheets += 1;
        map.set(k, item);
      } else if (preferRemoteOnConflict) {
        map.set(k, item);
      }
    });

    localKeys.forEach((k) => {
      if (!remoteKeys.has(k)) {
        pushedFromWeb += 1;
      }
    });

    return Array.from(map.values());
  }

  // For TransaksiMasuk, preserve richer partial delivery history if local has more stages than remote
  const masukMap = new Map<string, TransaksiMasuk>();
  const localMasukKeys = new Set<string>();
  const remoteMasukKeys = new Set<string>();

  local.masuk.forEach((m) => {
    if (!m.ID_Masuk) return;
    localMasukKeys.add(m.ID_Masuk);
    masukMap.set(m.ID_Masuk, m);
  });

  remote.masuk.forEach((r) => {
    if (!r.ID_Masuk) return;
    remoteMasukKeys.add(r.ID_Masuk);
    const existing = masukMap.get(r.ID_Masuk);
    if (!existing) {
      pulledFromSheets += 1;
      masukMap.set(r.ID_Masuk, r);
    } else {
      const localStages = existing.Riwayat_Kedatangan?.length || 0;
      const remoteStages = r.Riwayat_Kedatangan?.length || 0;
      // Keep whichever side has more delivery stages or prefer Sheets manual edit if equal
      masukMap.set(
        r.ID_Masuk,
        localStages > remoteStages
          ? {
              ...r,
              Qty_Masuk: existing.Qty_Masuk,
              Qty_Dipesan: existing.Qty_Dipesan ?? r.Qty_Dipesan,
              Riwayat_Kedatangan: existing.Riwayat_Kedatangan,
              Verified_HSE: existing.Verified_HSE,
              Status_Riksama: existing.Status_Riksama,
              Link_Bukti_Beli: existing.Link_Bukti_Beli || r.Link_Bukti_Beli,
              Link_BA_Riksama: existing.Link_BA_Riksama || r.Link_BA_Riksama,
            }
          : r
      );
    }
  });
  localMasukKeys.forEach((k) => {
    if (!remoteMasukKeys.has(k)) pushedFromWeb += 1;
  });

  // Audit Log: union deduplicated by Timestamp + Aksi
  const auditSeen = new Set<string>();
  const mergedAudit: AuditLogEntry[] = [];
  [...remote.auditLog, ...local.auditLog].forEach((entry) => {
    const key = `${entry.Timestamp}__${entry.Aksi}__${entry.User_Email}`;
    if (!auditSeen.has(key)) {
      auditSeen.add(key);
      mergedAudit.push(entry);
    }
  });
  mergedAudit.sort((a, b) => String(a.Timestamp).localeCompare(String(b.Timestamp)));

  return {
    merged: {
      masterOK: mergeByKey(local.masterOK, remote.masterOK, (o) => String(o.Kode_OK).trim(), true),
      masterAPD: mergeByKey(
        local.masterAPD,
        remote.masterAPD,
        (a) => String(a.Kode_APD).trim().toUpperCase(),
        true
      ),
      pekerja: mergeByKey(local.pekerja, remote.pekerja, (p) => String(p.NIK).trim(), true),
      masuk: Array.from(masukMap.values()),
      keluar: mergeByKey(local.keluar, remote.keluar, (k) => String(k.ID_Keluar).trim(), true),
      kuotaConfig: mergeByKey(
        local.kuotaConfig,
        remote.kuotaConfig,
        (c) => String(c.ID_Config).trim(),
        true
      ),
      auditLog: mergedAudit,
      accounts: mergeByKey(
        local.accounts,
        remote.accounts,
        (u) => String(u.Username).trim().toLowerCase(),
        true
      ),
      permintaanStok: mergeByKey(
        local.permintaanStok || [],
        remote.permintaanStok || [],
        (r) => String(r.ID_Permintaan).trim(),
        true
      ),
    },
    stats: { pulledFromSheets, pushedFromWeb },
  };
}


