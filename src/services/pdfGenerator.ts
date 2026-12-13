import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MasterAPD, RekapCutoffRow, TransaksiKeluar, TransaksiMasuk } from '../types/hse';
import { Smk3ComplianceSummary } from '../utils/smk3Compliance';

export interface GeneratedPdfResult {
  blob: Blob;
  fileName: string;
}

function addDocumentHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  docCode: string
) {
  doc.setFillColor(11, 41, 60); // HSE Navy
  doc.rect(0, 0, 210, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('HSE K3 — SISTEM MANAJEMEN APD', 14, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Audit Kepatuhan SMK3 PP No. 50/2012 & ISO 45001:2018', 14, 18);
  doc.text(`No. Dokumen: ${docCode}`, 14, 23.5);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(title, 14, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 14, 44);

  doc.setDrawColor(203, 213, 225);
  doc.line(14, 47, 196, 47);
}

function addSignatureFooter(doc: jsPDF, yStart: number, leftRole: string, rightRole: string) {
  const y = Math.min(Math.max(yStart, 220), 245);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);

  doc.text(leftRole, 35, y, { align: 'center' });
  doc.text(rightRole, 165, y, { align: 'center' });

  doc.line(16, y + 22, 64, y + 22);
  doc.line(140, y + 22, 190, y + 22);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Dicetak melalui Web App HSE K3 pada ${new Date().toLocaleString('id-ID')}`,
    14,
    287
  );
}

export function generateRekapCutoffPdf(
  bulan: string,
  filters: { dept: string; unit: string; ok: string },
  rows: RekapCutoffRow[]
): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  addDocumentHeader(
    doc,
    `REKAPITULASI STOK APD CUT-OFF PERIODE ${bulan}`,
    `Filter — Departemen: ${filters.dept} | Unit Kerja: ${filters.unit} | Kode OK: ${filters.ok}`,
    `REKAP-APD-${bulan}`
  );

  autoTable(doc, {
    startY: 52,
    head: [
      [
        'Kode APD',
        'Nama & Merk APD',
        'Awal',
        'Masuk',
        'Keluar',
        'Akhir',
        'Karantina',
        'Status',
      ],
    ],
    body: rows.map((r) => [
      r.kode_apd,
      `${r.nama_product} (${r.merk_tipe || '-'})`,
      String(r.stok_awal),
      `+${r.masuk_1_31}`,
      `-${r.keluar_1_31}`,
      String(r.stok_akhir),
      String(r.karantina_riksama),
      r.status,
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [8, 126, 139], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
      6: { halign: 'right' },
      7: { halign: 'center' },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 140;
  addSignatureFooter(doc, finalY + 18, 'Disiapkan oleh,\nPetugas Gudang / Admin K3', 'Disetujui oleh,\nKoordinator HSE / K3');

  return {
    blob: doc.output('blob'),
    fileName: `Rekap_CutOff_APD_${bulan}.pdf`,
  };
}

export function generateBaRiksamaPdf(
  trx: TransaksiMasuk,
  apd?: MasterAPD
): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  addDocumentHeader(
    doc,
    'BERITA ACARA PEMERIKSAAN (RIKSAMA) BARANG APD',
    'Kepatuhan Kriteria SMK3 6.1.6 — Verifikasi Spesifikasi Teknis & Kelayakan Standar K3',
    trx.ID_Masuk
  );

  autoTable(doc, {
    startY: 54,
    theme: 'grid',
    head: [['Parameter Verifikasi', 'Keterangan']],
    body: [
      ['ID Penerimaan', trx.ID_Masuk],
      ['Tanggal Masuk', trx.Tanggal_Masuk],
      ['Nomor PP / PO', `${trx.No_PP || '-'} / ${trx.No_PO || '-'}`],
      ['Kode OK / Departemen', `${trx.Kode_OK} — ${trx.Departemen}`],
      ['Unit Penempatan Kerja', trx.Unit_Kerja],
      ['Kode APD', trx.Kode_APD],
      ['Nama & Merk APD', apd ? `${apd.Nama_Product} (${apd.Merk_Tipe})` : trx.Kode_APD],
      ['Jumlah Masuk (Qty)', `${trx.Qty_Masuk} ${apd?.Satuan || 'Unit'}`],
      ['Verifikasi Fungsi K3', trx.Verified_HSE ? 'TERVERIFIKASI SESUAI STANDAR' : 'BELUM DIVERIFIKASI'],
      ['Status Riksama', trx.Status_Riksama],
      ['Petugas Input', trx.Input_By || '-'],
      ['Tautan Bukti Beli', trx.Link_Bukti_Beli || 'Belum dilampirkan'],
      ['Tautan Lampiran BA', trx.Link_BA_Riksama || 'Belum dilampirkan'],
    ],
    headStyles: { fillColor: [11, 41, 60], textColor: 255 },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55 } },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 180;
  addSignatureFooter(doc, finalY + 20, 'Pemeriksa / Fungsi K3,\nVerifikator Riksama', 'Mengetahui,\nKepala Unit / Logistik');

  return {
    blob: doc.output('blob'),
    fileName: `BA_Riksama_${trx.ID_Masuk}.pdf`,
  };
}

export function generateBastDistribusiPdf(
  trx: TransaksiKeluar,
  apd?: MasterAPD
): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  addDocumentHeader(
    doc,
    'BUKTI SERAH TERIMA (BAST) DISTRIBUSI APD',
    'Kepatuhan Kriteria SMK3 6.1.7 & 6.1.8 — Kesesuaian Matriks HIRADC & Penarikan APD Lama',
    trx.ID_Keluar
  );

  autoTable(doc, {
    startY: 54,
    theme: 'grid',
    head: [['Atribut Distribusi', 'Rincian']],
    body: [
      ['ID Distribusi', trx.ID_Keluar],
      ['Tanggal Distribusi', trx.Tanggal_Keluar],
      ['NIK / Nama Pekerja', `${trx.NIK} — ${trx.Nama_Pekerja}`],
      ['Departemen / Unit Kerja', `${trx.Departemen} / ${trx.Unit_Kerja} (OK: ${trx.Kode_OK})`],
      ['Kode APD', trx.Kode_APD],
      ['Nama & Merk APD', apd ? `${apd.Nama_Product} (${apd.Merk_Tipe})` : trx.Kode_APD],
      ['Jumlah Diterima (Qty)', `${trx.Qty_Keluar} ${apd?.Satuan || 'Unit'}`],
      ['Jenis Transaksi', trx.Jenis_Transaksi],
      ['Sisa Kuota Tahun Berjalan', `${trx.Sisa_Kuota_Tahun_Ini}x`],
      ['Status APD Lama (6.1.8)', trx.Status_APD_Lama],
      ['Catatan Override HIRADC', trx.Override_HIRADC || 'Sesuai Matriks HIRADC Unit'],
      ['Petugas Distribusi', trx.Input_By || '-'],
      ['Foto APD Lama (Drive)', trx.Link_Foto_APD_Lama || '-'],
      ['Foto Tanda Terima (Drive)', trx.Link_Foto_Terima || '-'],
    ],
    headStyles: { fillColor: [8, 126, 139], textColor: 255 },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55 } },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 185;
  addSignatureFooter(
    doc,
    finalY + 18,
    `Penerima APD,\n${trx.Nama_Pekerja} (${trx.NIK})`,
    'Petugas HSE / Posko APD,\nPenyerah Barang'
  );

  return {
    blob: doc.output('blob'),
    fileName: `BAST_Distribusi_${trx.ID_Keluar}.pdf`,
  };
}

export function generateSmk3AuditReportPdf(
  bulan: string,
  summary: Smk3ComplianceSummary
): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  addDocumentHeader(
    doc,
    'LAPORAN KESIAPAN AUDIT SMK3 (166 KRITERIA) — DOMAIN APD',
    `Periode Evaluasi: ${bulan} | Pencapaian Bukti Objektif: ${summary.compliancePercent}% (${summary.sesuaiCount} Sesuai, ${summary.perhatianCount} Perhatian, ${summary.temuanCount} Temuan)`,
    `AUDIT-SMK3-166-${bulan}`
  );

  autoTable(doc, {
    startY: 52,
    head: [['Kriteria', 'Klausul ISO', 'Objek Pemeriksaan', 'Bukti Objektif Aktual', 'Status']],
    body: summary.checks.map((c) => [
      `SMK3 ${c.code}`,
      c.isoClause,
      c.title,
      c.evidenceSummary,
      c.status,
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [11, 41, 60], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 22 },
      1: { cellWidth: 28 },
      2: { cellWidth: 42 },
      4: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 180;
  addSignatureFooter(
    doc,
    finalY + 18,
    'Auditor Internal / Safety Officer,\nVerifikator SMK3',
    'Manajemen Puncak / P2K3,\nPenanggung Jawab K3'
  );

  return {
    blob: doc.output('blob'),
    fileName: `Laporan_Audit_SMK3_166_${bulan}.pdf`,
  };
}

export function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
