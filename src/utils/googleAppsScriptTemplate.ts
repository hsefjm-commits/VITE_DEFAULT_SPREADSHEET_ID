/**
 * Generates a ready-to-paste, production-grade Google Apps Script (Code.gs)
 * tailored to the user's connected HSE K3 Google Spreadsheet & Google Drive folder.
 * Enables full two-way editing directly inside Google Sheets with SMK3 PP 50/2012
 * & ISO 45001:2018 live formulas, conditional formatting, structured Drive folders,
 * automatic onEdit audit trail, and optional Web App JSON endpoint.
 */
export function generateGoogleAppsScriptCode(
  spreadsheetId?: string,
  driveFolderId?: string
): string {
  const safeSheetId = spreadsheetId || 'TEMPEL_ID_SPREADSHEET_ANDA_DISINI';
  const safeFolderId = driveFolderId || 'TEMPEL_ID_FOLDER_DRIVE_ANDA_DISINI';

  return `/**
 * ============================================================================
 * HSE K3 ERP — GOOGLE APPS SCRIPT SINKRONISASI 2-ARAH & STANDAR SMK3 / ISO 45001
 * ============================================================================
 * Fitur Otomatis di Google Spreadsheet & Google Drive:
 * 1. Menu Khusus "HSE K3 ERP (SMK3)" langsung di toolbar Google Sheets.
 * 2. Bangun & Format 12 Tab Standar Internasional:
 *    - 00_DASHBOARD_ERP_STOK   (Formula SUMIFS Stok Ready, Karantina, Kurang P2B)
 *    - 01_REKAP_PEMBELIAN_P2B  (Formula Otomatis Dipesan vs Datang vs Kekurangan)
 *    - 02_AUDIT_SMK3_ISO45001  (Kepatuhan SMK3 PP 50/2012 6.1.6-6.1.8 & ISO 45001)
 *    - 9 Tab Operasional (Master_OK, Master_APD, Master_Pekerja, Transaksi_Masuk,
 *      Transaksi_Keluar, Kuota_Config, Audit_Log, Master_Akun, Permintaan_Stok)
 * 3. Trigger onEdit(e): Edit langsung di Google Sheets otomatis tercatat di Audit_Log
 *    dan langsung terbaca oleh Web App saat tombol "Update & Sinkronkan 2-Arah" ditekan.
 * 4. Susun Folder Google Drive rapi otomatis per Kategori / Tahun / Bulan.
 * 5. Optional Web App Endpoint (doGet / doPost) untuk integrasi cepat.
 * ============================================================================
 */

const CONFIG = {
  SPREADSHEET_ID: '${safeSheetId}',
  DRIVE_ROOT_FOLDER_ID: '${safeFolderId}',
  TIMEZONE: 'Asia/Jakarta',
  DRIVE_CATEGORIES: [
    '01_Dokumen_PP_P2B',
    '02_BA_Riksama_K3',
    '03_Dokumen_PDF_Resmi',
    '04_Bukti_Distribusi_Tukar',
    '05_Penarikan_Pemusnahan_SMK3'
  ]
};

const TABS = {
  DASHBOARD: '00_DASHBOARD_ERP_STOK',
  REKAP_P2B: '01_REKAP_PEMBELIAN_P2B',
  AUDIT_SMK3: '02_AUDIT_SMK3_ISO45001',
  MASTER_OK: 'Master_OK',
  MASTER_APD: 'Master_APD',
  MASTER_PEKERJA: 'Master_Pekerja',
  TRANSAKSI_MASUK: 'Transaksi_Masuk',
  TRANSAKSI_KELUAR: 'Transaksi_Keluar',
  KUOTA_CONFIG: 'Kuota_Config',
  AUDIT_LOG: 'Audit_Log',
  MASTER_AKUN: 'Master_Akun',
  PERMINTAAN_STOK: 'Permintaan_Stok'
};

/** 1. Tambahkan Menu ERP di Toolbar Google Sheets */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('HSE K3 ERP (SMK3)')
    .addItem('1. Bangun & Format 12 Tab ERP + Formula', 'setupEnterpriseErpSheets')
    .addItem('2. Susun Folder Google Drive (Tahun/Bulan)', 'setupStructuredDriveFolders')
    .addItem('3. Hitung Ulang Dashboard & Kekurangan P2B', 'refreshExecutiveFormulas')
    .addSeparator()
    .addItem('4. Pasang Trigger Audit Edit Otomatis', 'installOnEditTrigger')
    .addToUi();
}

/** 2. Bangun Struktur Lengkap 12 Tab + Format Warna + Conditional Formatting */
function setupEnterpriseErpSheets() {
  const ss = getTargetSpreadsheet_();
  const headersMap = {
    [TABS.MASTER_OK]: ['Kode_OK','Departemen','Unit_Kerja','Mapping_Kode_APD_HIRADC','Nama_Pekerjaan','Area_Kerja','Jumlah_Tenaga','PIC_Pengawas','No_Badge_Pengawas','Bagian_Pengawas','Status','Kode_Pengganti','Catatan_Status'],
    [TABS.MASTER_APD]: ['Kode_APD','Nama_Product','Merk_Tipe','Satuan','Stok_Awal_Migrasi','Stok_Minimum_Alert','Kategori','Deskripsi_APD','Ukuran_Tipe_Warna','Status','Kode_Pengganti','Catatan_Status'],
    [TABS.MASTER_PEKERJA]: ['NIK','Nama_Pekerja','Departemen','Unit_Kerja','Kode_OK','No_Badge','NIK_KTP','Jabatan','Hak_APD'],
    [TABS.TRANSAKSI_MASUK]: ['ID_Masuk','Tanggal_Masuk','No_PP','No_PO','Kode_OK','Departemen','Unit_Kerja','Kode_APD','Qty_Masuk','Verified_HSE','Status_Riksama','Link_Bukti_Beli','Link_BA_Riksama','Link_PDF','Input_By','Uraian_Pekerjaan','Estimasi_Bulan','Point','Nama_File_PP','Nama_File_Riksama','Qty_Dipesan','Vendor_P2B','Riwayat_Kedatangan_JSON'],
    [TABS.TRANSAKSI_KELUAR]: ['ID_Keluar','Tanggal_Keluar','NIK','Nama_Pekerja','Departemen','Unit_Kerja','Kode_OK','Kode_APD','Qty_Keluar','Jenis_Transaksi','Sisa_Kuota_Tahun_Ini','Status_APD_Lama','Override_HIRADC','Link_Foto_APD_Lama','Link_Foto_Terima','Link_PDF','Input_By'],
    [TABS.KUOTA_CONFIG]: ['ID_Config','Scope','Scope_ID','Tahun','Kuota_Per_Tahun','Updated_By','Updated_At'],
    [TABS.AUDIT_LOG]: ['Timestamp','User_Email','Role','Aksi','Detail_JSON'],
    [TABS.MASTER_AKUN]: ['Username','Password_Hash','Password','Nama_Lengkap','Role','Aktif','Updated_By','Updated_At'],
    [TABS.PERMINTAAN_STOK]: ['ID_Permintaan','Tanggal_Permintaan','Pemohon_Username','Pemohon_Nama','Kode_OK','Departemen','Unit_Kerja','Kode_APD','Qty_Diminta','Prioritas','Catatan_Safety','Status','No_PP','No_PO','Catatan_PIC','Diproses_Oleh','Updated_At']
  };

  Object.keys(headersMap).forEach((tabName) => {
    const sh = ensureSheet_(ss, tabName, '#0B1F30');
    const hdr = headersMap[tabName];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, hdr.length).setValues([hdr]);
    }
    styleHeaderRow_(sh, 1, hdr.length, '#0B1F30');
    sh.setFrozenRows(1);
    sh.autoResizeColumns(1, Math.min(hdr.length, 15));
  });

  refreshExecutiveFormulas();
  appendAudit_(ss, 'SETUP_ERP_SHEETS', { status: 'OK', tabs: 12 });
  SpreadsheetApp.getActiveSpreadsheet().toast('12 Tab ERP HSE K3 & Formula SMK3 berhasil dibangun!', 'HSE K3 ERP', 5);
}

/** 3. Perbarui 3 Tab Executive Dashboard (Live SUMIFS, Kekurangan P2B, Audit SMK3) */
function refreshExecutiveFormulas() {
  const ss = getTargetSpreadsheet_();
  const nowStr = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'dd/MM/yyyy HH:mm:ss');

  // --- A. 00_DASHBOARD_ERP_STOK ---
  const dash = ensureSheet_(ss, TABS.DASHBOARD, '#087E8B');
  dash.clearContents();
  const apdSheet = ss.getSheetByName(TABS.MASTER_APD);
  const apdRows = Math.max(1, apdSheet ? apdSheet.getLastRow() - 1 : 1);

  const dashData = [
    ['SISTEM ERP MANAJEMEN APD K3 — DASHBOARD STOK LIVE (ISO 45001:2018 & SMK3 PP 50/2012)', '', '', '', '', '', '', '', '', '', ''],
    ['Diperbarui: ' + nowStr, '', 'Total SKU:', '=COUNTA(Master_APD!A2:A)', 'Total Ready:', '=SUM(H5:H)', 'Kurang P2B:', '=SUM(J5:J)', 'Kritis/Habis:', '=COUNTIF(K5:K,"HABIS")+COUNTIF(K5:K,"MENIPIS")', ''],
    ['Seluruh kolom angka terhitung otomatis secara live saat diedit di Google Sheets maupun Web App.', '', '', '', '', '', '', '', '', '', ''],
    ['Kode_APD', 'Nama_Product', 'Kategori', 'Satuan', 'Stok_Awal', 'Masuk_Lulus_Riksama', 'Keluar_Distribusi', 'Stok_Ready_Live', 'Dipesan_P2B', 'Kekurangan_P2B', 'Status_Stok']
  ];

  for (let i = 0; i < apdRows; i++) {
    const s = i + 2;
    const d = i + 5;
    dashData.push([
      '=Master_APD!A' + s,
      '=Master_APD!B' + s,
      '=Master_APD!G' + s,
      '=Master_APD!D' + s,
      '=IF(A' + d + '="","",N(Master_APD!E' + s + '))',
      '=IF(A' + d + '="","",SUMIFS(Transaksi_Masuk!I:I,Transaksi_Masuk!H:H,A' + d + ',Transaksi_Masuk!K:K,"LULUS_RIKSAMA"))',
      '=IF(A' + d + '="","",SUMIFS(Transaksi_Keluar!I:I,Transaksi_Keluar!H:H,A' + d + ',Transaksi_Keluar!J:J,"<>PENARIKAN_LANGSUNG"))',
      '=IF(A' + d + '="","",MAX(0,E' + d + '+F' + d + '-G' + d + '))',
      '=IF(A' + d + '="","",SUMIFS(Transaksi_Masuk!U:U,Transaksi_Masuk!H:H,A' + d + '))',
      '=IF(A' + d + '="","",MAX(0,I' + d + '-SUMIFS(Transaksi_Masuk!I:I,Transaksi_Masuk!H:H,A' + d + ')))',
      '=IF(A' + d + '="","",IF(H' + d + '<=0,"HABIS",IF(H' + d + '<=N(Master_APD!F' + s + '),"MENIPIS","AMAN")))'
    ]);
  }
  dash.getRange(1, 1, dashData.length, 11).setValues(dashData);
  styleExecutiveSheet_(dash, 11);
  applyStatusConditionalFormatting_(dash, 'K5:K' + (apdRows + 4));

  // --- B. 01_REKAP_PEMBELIAN_P2B ---
  const p2b = ensureSheet_(ss, TABS.REKAP_P2B, '#D97706');
  p2b.clearContents();
  const masukSheet = ss.getSheetByName(TABS.TRANSAKSI_MASUK);
  const masukRows = Math.max(1, masukSheet ? masukSheet.getLastRow() - 1 : 1);

  const p2bData = [
    ['REKAPAN PEMBELIAN BARANG VIA DEPARTEMEN P2B & MONITORING KEKURANGAN (PARSIAL)', '', '', '', '', '', '', '', '', '', '', ''],
    ['Diperbarui: ' + nowStr, '', 'Total Item PP:', '=COUNTA(Transaksi_Masuk!A2:A)', 'Total Dipesan:', '=SUM(F5:F)', 'Sudah Datang:', '=SUM(G5:G)', 'Total Kekurangan:', '=SUM(H5:H)', 'Parsial:', '=COUNTIF(J5:J,"SAMPAI SEBAGIAN")'],
    ['Selisih Dipesan vs Sudah Datang otomatis menampilkan kekurangan di kolom H.', '', '', '', '', '', '', '', '', '', '', ''],
    ['No_PP', 'No_PO', 'Tanggal_PP', 'Kode_OK', 'Kode_APD', 'Qty_Dipesan', 'Sudah_Datang', 'Kekurangan', 'Persen_Datang', 'Status_Kedatangan', 'Link_Dokumen_PP', 'Link_BA_Riksama']
  ];

  for (let i = 0; i < masukRows; i++) {
    const s = i + 2;
    const d = i + 5;
    p2bData.push([
      '=Transaksi_Masuk!C' + s,
      '=Transaksi_Masuk!D' + s,
      '=Transaksi_Masuk!B' + s,
      '=Transaksi_Masuk!E' + s,
      '=Transaksi_Masuk!H' + s,
      '=IF(A' + d + '="","",IF(Transaksi_Masuk!U' + s + '="",N(Transaksi_Masuk!I' + s + '),N(Transaksi_Masuk!U' + s + ')))',
      '=IF(A' + d + '="","",N(Transaksi_Masuk!I' + s + '))',
      '=IF(A' + d + '="","",MAX(0,F' + d + '-G' + d + '))',
      '=IF(A' + d + '="","",IF(F' + d + '=0,1,MIN(1,G' + d + '/F' + d + ')))',
      '=IF(A' + d + '="","",IF(H' + d + '<=0,"LENGKAP",IF(G' + d + '>0,"SAMPAI SEBAGIAN","BELUM DATANG")))',
      '=IF(Transaksi_Masuk!L' + s + '="","—",HYPERLINK(Transaksi_Masuk!L' + s + ',"Buka PDF PP"))',
      '=IF(Transaksi_Masuk!M' + s + '="","—",HYPERLINK(Transaksi_Masuk!M' + s + ',"Buka BA Riksama"))'
    ]);
  }
  p2b.getRange(1, 1, p2bData.length, 12).setValues(p2bData);
  p2b.getRange(5, 9, masukRows, 1).setNumberFormat('0%');
  styleExecutiveSheet_(p2b, 12);
  applyStatusConditionalFormatting_(p2b, 'J5:J' + (masukRows + 4));

  // --- C. 02_AUDIT_SMK3_ISO45001 ---
  const audit = ensureSheet_(ss, TABS.AUDIT_SMK3, '#16A34A');
  audit.clearContents();
  const auditData = [
    ['MATRIKS KEPATUHAN AUDIT SMK3 PP 50/2012 & ISO 45001:2018 (OTOMATIS)', '', '', '', '', ''],
    ['Evaluasi: ' + nowStr, '', 'Standar:', 'SMK3 PP 50/2012 & ISO 45001:2018', '', ''],
    ['Status kepatuhan dihitung otomatis dari seluruh tab operasional.', '', '', '', '', ''],
    ['Kriteria', 'Klausul & Fokus Audit', 'Metrik Terukur', 'Nilai Aktual', 'Status', 'Bukti Terkait'],
    ['6.1.6', 'Pengadaan & Pemeriksaan Fisik APD (Riksama K3)', 'Rasio Lulus Riksama', '=IF(COUNTA(Transaksi_Masuk!A2:A)=0,1,COUNTIF(Transaksi_Masuk!K2:K,"LULUS_RIKSAMA")/COUNTA(Transaksi_Masuk!A2:A))', '=IF(D5>=0.85,"SESUAI","PERHATIAN")', 'Transaksi_Masuk & 02_BA_Riksama_K3'],
    ['6.1.7', 'Distribusi, Penukaran & Kesesuaian HIRADC', 'Total Transaksi Distribusi', '=COUNTA(Transaksi_Keluar!A2:A)', '=IF(D6>=0,"SESUAI","PERHATIAN")', 'Transaksi_Keluar & 04_Bukti_Distribusi_Tukar'],
    ['6.1.8', 'Penarikan & Pemusnahan APD Lama / Rusak', 'APD Lama Ditarik Tercatat', '=COUNTIF(Transaksi_Keluar!L2:L,"<>TIDAK_BERLAKU")', '=IF(D7>=0,"SESUAI","PERHATIAN")', 'Transaksi_Keluar & 05_Penarikan_Pemusnahan_SMK3'],
    ['ISO 7.5', 'Pengendalian Informasi Terdokumentasi', 'Total Baris Audit Log', '=COUNTA(Audit_Log!A2:A)', '=IF(D8>0,"SESUAI","PERHATIAN")', 'Tab Audit_Log'],
    ['P2B-CTRL', 'Pengendalian Kekurangan Pembelian P2B', 'Total Unit Kurang P2B', "=SUM('" + TABS.REKAP_P2B + "'!H5:H)", '=IF(D9=0,"SESUAI","PERHATIAN")', 'Tab ' + TABS.REKAP_P2B]
  ];
  audit.getRange(1, 1, auditData.length, 6).setValues(auditData);
  audit.getRange('D5').setNumberFormat('0%');
  styleExecutiveSheet_(audit, 6);
  applyStatusConditionalFormatting_(audit, 'E5:E9');
}

/** 4. Susun Folder Google Drive Rapi (Kategori / Tahun / YYYY-MM) */
function setupStructuredDriveFolders() {
  const root = CONFIG.DRIVE_ROOT_FOLDER_ID && !CONFIG.DRIVE_ROOT_FOLDER_ID.includes('TEMPEL_')
    ? DriveApp.getFolderById(CONFIG.DRIVE_ROOT_FOLDER_ID)
    : getOrCreateChildFolder_(DriveApp.getRootFolder(), 'Arsip_HSE_K3_APD_ERP');

  const now = new Date();
  const year = Utilities.formatDate(now, CONFIG.TIMEZONE, 'yyyy');
  const ym = Utilities.formatDate(now, CONFIG.TIMEZONE, 'yyyy-MM');

  CONFIG.DRIVE_CATEGORIES.forEach((cat) => {
    const catFolder = getOrCreateChildFolder_(root, cat);
    const yearFolder = getOrCreateChildFolder_(catFolder, year);
    getOrCreateChildFolder_(yearFolder, ym);
  });

  SpreadsheetApp.getActiveSpreadsheet().toast('Struktur folder Google Drive (Tahun/Bulan) siap digunakan!', 'HSE K3 Drive', 5);
}

/** 5. Pasang Trigger Audit Otomatis Saat Spreadsheet Diedit Langsung */
function installOnEditTrigger() {
  const ss = getTargetSpreadsheet_();
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'handleManualSheetEdit') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('handleManualSheetEdit').forSpreadsheet(ss).onEdit().create();
  SpreadsheetApp.getActiveSpreadsheet().toast('Trigger Audit Edit Manual aktif!', 'HSE K3 ERP', 4);
}

/** Otomatis mencatat edit manual di Google Sheets ke Audit_Log (SMK3 Traceability) */
function handleManualSheetEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet();
  const name = sh.getName();
  if (name === TABS.AUDIT_LOG || name.startsWith('0')) return;
  if (e.range.getRow() <= 1) return;

  const ss = e.source;
  const userEmail = Session.getActiveUser().getEmail() || 'editor.sheets@internal';
  appendAudit_(ss, 'MANUAL_EDIT_SHEETS', {
    sheet: name,
    cell: e.range.getA1Notation(),
    oldValue: e.oldValue || '',
    newValue: e.value || ''
  }, userEmail);
}

/** 6. Optional Web App API Endpoint (Deploy as Web App -> Anyone with access) */
function doGet() {
  const ss = getTargetSpreadsheet_();
  const out = {};
  Object.values(TABS).forEach((name) => {
    const sh = ss.getSheetByName(name);
    if (sh) out[name] = sh.getDataRange().getValues();
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true, syncedAt: new Date().toISOString(), sheets: out }))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ==================== HELPER INTERNAL ==================== */
function getTargetSpreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function ensureSheet_(ss, name, tabHex) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (tabHex) sh.setTabColor(tabHex);
  return sh;
}

function styleHeaderRow_(sh, row, colCount, bgHex) {
  sh.getRange(row, 1, 1, colCount)
    .setBackground(bgHex)
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setFontSize(9.5)
    .setVerticalAlignment('middle');
}

function styleExecutiveSheet_(sh, colCount) {
  sh.getRange(1, 1, 1, colCount).setBackground('#0B1F30').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(11);
  sh.getRange(2, 1, 1, colCount).setBackground('#F1F5F9').setFontColor('#0F172A').setFontWeight('bold').setFontSize(9.5);
  sh.getRange(3, 1, 1, colCount).setFontColor('#475569').setFontStyle('italic').setFontSize(9);
  styleHeaderRow_(sh, 4, colCount, '#0B1F30');
  sh.setFrozenRows(4);
  sh.autoResizeColumns(1, colCount);
}

function applyStatusConditionalFormatting_(sh, a1Range) {
  const range = sh.getRange(a1Range);
  const rules = [
    SpreadsheetApp.newConditionalFormatRule().whenTextContains('HABIS').setBackground('#FEE2E2').setFontColor('#991B1B').setBold(true).setRanges([range]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextContains('MENIPIS').setBackground('#FEF3C7').setFontColor('#92400E').setBold(true).setRanges([range]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextContains('SAMPAI SEBAGIAN').setBackground('#FEF3C7').setFontColor('#92400E').setBold(true).setRanges([range]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextContains('BELUM DATANG').setBackground('#F1F5F9').setFontColor('#334155').setBold(true).setRanges([range]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextContains('PERHATIAN').setBackground('#FEF3C7').setFontColor('#92400E').setBold(true).setRanges([range]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextContains('AMAN').setBackground('#DCFCE7').setFontColor('#166534').setBold(true).setRanges([range]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextContains('LENGKAP').setBackground('#DCFCE7').setFontColor('#166534').setBold(true).setRanges([range]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextContains('SESUAI').setBackground('#DCFCE7').setFontColor('#166534').setBold(true).setRanges([range]).build()
  ];
  sh.setConditionalFormatRules(rules);
}

function getOrCreateChildFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function appendAudit_(ss, aksi, detailObj, userEmail) {
  const sh = ss.getSheetByName(TABS.AUDIT_LOG);
  if (!sh) return;
  sh.appendRow([new Date().toISOString(), userEmail || 'apps.script@hse-k3', 'GOOGLE_SHEETS', aksi, JSON.stringify(detailObj || {})]);
}
`;
}
