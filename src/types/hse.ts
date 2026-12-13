export type StatusReferensi = 'AKTIF' | 'USANG';

export interface MasterOK {
  Kode_OK: string;
  Departemen: string;
  Unit_Kerja: string;
  Mapping_Kode_APD_HIRADC: string;
  Nama_Pekerjaan?: string;
  Area_Kerja?: string;
  Jumlah_Tenaga?: number;
  PIC_Pengawas?: string;
  No_Badge_Pengawas?: string;
  Bagian_Pengawas?: string;
  Status?: StatusReferensi;
  Kode_Pengganti?: string;
  Catatan_Status?: string;
}

export interface MasterAPD {
  Kode_APD: string;
  Nama_Product: string;
  Merk_Tipe: string;
  Satuan: string;
  Stok_Awal_Migrasi: number;
  Stok_Minimum_Alert: number;
  Kategori?: string;
  Deskripsi_APD?: string;
  Ukuran_Tipe_Warna?: string;
  Status?: StatusReferensi;
  Kode_Pengganti?: string;
  Catatan_Status?: string;
}

export interface MasterPekerja {
  NIK: string;
  No_Badge?: string;
  NIK_KTP?: string;
  Nama_Pekerja: string;
  Jabatan?: string;
  Departemen: string;
  Unit_Kerja: string;
  Kode_OK: string;
  Hak_APD?: string;
}

export type StatusRiksama = 'LULUS_RIKSAMA' | 'KARANTINA_BELUM_VERIF';

export type StatusKedatanganP2B = 'BELUM_DATANG' | 'SAMPAI_SEBAGIAN' | 'LENGKAP';

export interface KedatanganParsial {
  id: string;
  tanggal: string;
  qty_datang: number;
  no_surat_jalan?: string;
  keterangan?: string;
  lulus_riksama: boolean;
  nama_file_riksama?: string;
  link_riksama?: string;
  input_by?: string;
}

export interface TransaksiMasuk {
  ID_Masuk: string;
  Tanggal_Masuk: string;
  No_PP: string;
  No_PO: string;
  Kode_OK: string;
  Departemen: string;
  Unit_Kerja: string;
  Kode_APD: string;
  /** Jumlah unit yang sudah benar-benar datang (total diterima) */
  Qty_Masuk: number;
  /** Jumlah unit yang dipesan / diminta pada PP ke P2B (jika kosong, sama dengan Qty_Masuk) */
  Qty_Dipesan?: number;
  /** Nama vendor / rekanan P2B (opsional) */
  Vendor_P2B?: string;
  /** Riwayat penerimaan bertahap / parsial */
  Riwayat_Kedatangan?: KedatanganParsial[];
  Verified_HSE: boolean;
  Status_Riksama: StatusRiksama;
  Link_Bukti_Beli: string;
  Link_BA_Riksama: string;
  Link_PDF: string;
  Input_By: string;
  Uraian_Pekerjaan?: string;
  Estimasi_Bulan?: number;
  Point?: string;
  Nama_File_PP?: string;
  Nama_File_Riksama?: string;
}

export type JenisTransaksiKeluar = 'BARU' | 'TUKAR_RUTIN' | 'RUSAK' | 'PENARIKAN_LANGSUNG';

export type StatusApdLama =
  | 'TIDAK_BERLAKU'
  | 'DITARIK_DIMUSNAHKAN'
  | 'DITARIK_KARANTINA'
  | 'HILANG_TERCATAT';

export interface TransaksiKeluar {
  ID_Keluar: string;
  Tanggal_Keluar: string;
  NIK: string;
  Nama_Pekerja: string;
  Departemen: string;
  Unit_Kerja: string;
  Kode_OK: string;
  Kode_APD: string;
  Qty_Keluar: number;
  Jenis_Transaksi: JenisTransaksiKeluar;
  Sisa_Kuota_Tahun_Ini: number;
  Status_APD_Lama: StatusApdLama;
  Override_HIRADC: string;
  Link_Foto_APD_Lama: string;
  Link_Foto_Terima: string;
  Link_PDF: string;
  Input_By: string;
}

export type KuotaScope = 'GLOBAL' | 'UNIT_KERJA' | 'KODE_OK' | 'KODE_APD';

export interface KuotaConfig {
  ID_Config: string;
  Scope: KuotaScope;
  Scope_ID: string;
  Tahun: number;
  Kuota_Per_Tahun: number;
  Updated_By: string;
  Updated_At: string;
}

export interface AuditLogEntry {
  Timestamp: string;
  User_Email: string;
  Role: string;
  Aksi: string;
  Detail_JSON: string;
}

export interface UserAccount {
  Username: string;
  Password_Hash: string;
  Password_Plain?: string;
  Nama_Lengkap: string;
  Role: UserRole;
  Aktif: boolean;
  Updated_By: string;
  Updated_At: string;
}

export type StatusPermintaanStok =
  | 'MENUNGGU_PIC'
  | 'DIPROSES_BELI'
  | 'SELESAI_MASUK'
  | 'DITOLAK';

export type PrioritasPermintaan = 'RUTIN' | 'MENDESAK';

export interface PermintaanStok {
  ID_Permintaan: string;
  Tanggal_Permintaan: string;
  Pemohon_Username: string;
  Pemohon_Nama: string;
  Kode_OK: string;
  Departemen: string;
  Unit_Kerja: string;
  Kode_APD: string;
  Qty_Diminta: number;
  Prioritas: PrioritasPermintaan;
  Catatan_Safety: string;
  Status: StatusPermintaanStok;
  No_PP: string;
  No_PO: string;
  Catatan_PIC: string;
  Diproses_Oleh: string;
  Updated_At: string;
}

export interface HseDataset {
  masterOK: MasterOK[];
  masterAPD: MasterAPD[];
  pekerja: MasterPekerja[];
  masuk: TransaksiMasuk[];
  keluar: TransaksiKeluar[];
  kuotaConfig: KuotaConfig[];
  auditLog: AuditLogEntry[];
  accounts: UserAccount[];
  permintaanStok: PermintaanStok[];
}

export interface OrderOkDetail {
  kode_ok: string;
  unit_kerja: string;
  qty_masuk: number;
  no_po: string;
}

export interface RekapCutoffRow {
  kode_apd: string;
  nama_product: string;
  merk_tipe: string;
  satuan: string;
  stok_awal: number;
  masuk_1_31: number;
  keluar_1_31: number;
  stok_akhir: number;
  karantina_riksama: number;
  stok_minimum: number;
  status: 'CRITICAL LOW' | 'AMAN';
  order_ok_list: OrderOkDetail[];
  hiradc_ok_list: string[];
}

export interface WorkspaceSyncConfig {
  spreadsheetId: string;
  spreadsheetName: string;
  spreadsheetUrl: string;
  driveFolderId: string;
  driveFolderName: string;
  driveFolderUrl: string;
  lastSyncedAt: string | null;
  autoSyncEnabled?: boolean;
  autoSyncIntervalSec?: number;
}

export interface DriveItemSummary {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
}

export type AppTab =
  | 'dashboard'
  | 'ketersediaan'
  | 'audit_smk3'
  | 'permintaan'
  | 'pembelian_p2b'
  | 'masuk'
  | 'keluar'
  | 'penarikan'
  | 'pdf'
  | 'referensi'
  | 'admin'
  | 'sync';

export type UserRole = 'SAFETY_OFFICER' | 'PIC_APD' | 'ADMIN_IT_K3';

export function normalizeUserRole(raw?: string): UserRole {
  const val = String(raw || '').trim().toUpperCase();
  if (val === 'ADMIN_IT_K3') return 'ADMIN_IT_K3';
  if (val === 'SAFETY_OFFICER') return 'SAFETY_OFFICER';
  return 'PIC_APD';
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'ADMIN_IT_K3':
      return 'Admin K3';
    case 'SAFETY_OFFICER':
      return 'Safety Officer';
    case 'PIC_APD':
    default:
      return 'PIC APD';
  }
}

export interface AppSession {
  username: string;
  role: UserRole;
  displayName: string;
  email: string;
  mode: 'google' | 'local';
}

export interface ConfirmDialogRequest {
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  variant?: 'primary' | 'danger';
  onConfirm: () => Promise<void> | void;
}
