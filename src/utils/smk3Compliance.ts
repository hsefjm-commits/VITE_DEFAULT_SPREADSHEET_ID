import { AppTab, HseDataset, RekapCutoffRow } from '../types/hse';

export type ComplianceStatus = 'SESUAI' | 'PERHATIAN' | 'TEMUAN';

export interface Smk3CriterionCheck {
  code: string;
  elementNumber: number;
  elementName: string;
  isoClause: string;
  title: string;
  requirement: string;
  status: ComplianceStatus;
  evidenceSummary: string;
  metricValue: string;
  recommendation: string;
  targetTab: AppTab;
  actionLabel: string;
}

export interface Smk3ComplianceSummary {
  checks: Smk3CriterionCheck[];
  sesuaiCount: number;
  perhatianCount: number;
  temuanCount: number;
  compliancePercent: number;
  tierLabel: string;
  tierNote: string;
}

export function evaluateSmk3Compliance(
  dataset: HseDataset,
  rekapRows: RekapCutoffRow[],
  options: { isSheetsConnected: boolean; isDriveConnected: boolean }
): Smk3ComplianceSummary {
  const totalOk = dataset.masterOK.length;
  const mappedOk = dataset.masterOK.filter(
    (o) => String(o.Mapping_Kode_APD_HIRADC || '').trim().length > 0
  ).length;
  const hiradcPct = totalOk > 0 ? Math.round((mappedOk / totalOk) * 100) : 0;

  const totalApd = dataset.masterAPD.length;
  const completeSpecApd = dataset.masterAPD.filter(
    (a) => a.Nama_Product.trim() && a.Merk_Tipe.trim() && a.Stok_Minimum_Alert > 0
  ).length;

  const totalMasuk = dataset.masuk.length;
  const withPoPp = dataset.masuk.filter((m) => m.No_PP.trim() || m.No_PO.trim()).length;
  const lulusRiksama = dataset.masuk.filter(
    (m) => m.Status_Riksama === 'LULUS_RIKSAMA' && m.Verified_HSE
  ).length;
  const karantinaCount = dataset.masuk.filter(
    (m) => m.Status_Riksama === 'KARANTINA_BELUM_VERIF' || !m.Verified_HSE
  ).length;

  const distribusiKeluar = dataset.keluar.filter(
    (k) => k.Jenis_Transaksi !== 'PENARIKAN_LANGSUNG'
  );
  const totalKeluar = distribusiKeluar.length;
  const overrideCount = distribusiKeluar.filter(
    (k) => String(k.Override_HIRADC || '').trim().length > 0
  ).length;
  const compliantDistribusi = totalKeluar - overrideCount;

  const exchangeOrBroken = dataset.keluar.filter(
    (k) =>
      k.Jenis_Transaksi === 'TUKAR_RUTIN' ||
      k.Jenis_Transaksi === 'RUSAK' ||
      k.Jenis_Transaksi === 'PENARIKAN_LANGSUNG'
  );
  const documentedWithdrawal = exchangeOrBroken.filter(
    (k) => k.Status_APD_Lama && k.Status_APD_Lama !== 'TIDAK_BERLAKU'
  ).length;

  const totalRekap = rekapRows.length;
  const criticalRows = rekapRows.filter((r) => r.status === 'CRITICAL LOW');
  const safeStockCount = totalRekap - criticalRows.length;

  const pdfMasukCount = dataset.masuk.filter((m) => Boolean(m.Link_PDF)).length;
  const pdfKeluarCount = dataset.keluar.filter((k) => Boolean(k.Link_PDF)).length;
  const totalDigitalEvidence = pdfMasukCount + pdfKeluarCount;

  const activeRoles = new Set(dataset.accounts.filter((a) => a.Aktif).map((a) => a.Role));
  const auditCount = dataset.auditLog.length;

  const checks: Smk3CriterionCheck[] = [
    {
      code: '2.1.1',
      elementNumber: 2,
      elementName: 'Pembuatan & Pemeliharaan Rencana K3',
      isoClause: 'ISO 45001: 6.1.2',
      title: 'Matriks Identifikasi Bahaya (HIRADC) & Pemetaan APD',
      requirement:
        'Setiap unit kerja / Kode OK memiliki penetapan jenis APD wajib berbasis penilaian risiko bahaya.',
      status: totalOk === 0 ? 'TEMUAN' : mappedOk === totalOk ? 'SESUAI' : 'PERHATIAN',
      evidenceSummary: `${mappedOk} dari ${totalOk} unit Kode OK telah terpetakan pada matriks HIRADC (${hiradcPct}%).`,
      metricValue: `${mappedOk}/${totalOk} OK`,
      recommendation:
        mappedOk === totalOk
          ? 'Pertahankan peninjauan berkala matriks HIRADC minimal 1 kali setahun atau saat perubahan proses.'
          : 'Lengkapi kolom Mapping Kode APD HIRADC pada Master OK agar validasi distribusi otomatis berjalan.',
      targetTab: 'admin',
      actionLabel: 'Kelola Master OK',
    },
    {
      code: '4.1.1',
      elementNumber: 4,
      elementName: 'Pengendalian Dokumen & Spesifikasi',
      isoClause: 'ISO 45001: 7.5.3',
      title: 'Standarisasi Spesifikasi Teknis & Ambang Batas Stok APD',
      requirement:
        'Katalog Master APD mencantumkan nama produk, merk/tipe bersertifikat (SNI/ANSI/EN), dan batas stok minimum.',
      status: totalApd === 0 ? 'TEMUAN' : completeSpecApd === totalApd ? 'SESUAI' : 'PERHATIAN',
      evidenceSummary: `${completeSpecApd} dari ${totalApd} item Master APD memiliki spesifikasi merk/tipe & ambang batas minimum.`,
      metricValue: `${completeSpecApd}/${totalApd} Item`,
      recommendation:
        completeSpecApd === totalApd
          ? 'Spesifikasi teknis seluruh katalog APD telah terdokumentasi dengan baik.'
          : 'Lengkapi merk/tipe dan ambang stok minimum pada seluruh item Master APD.',
      targetTab: 'admin',
      actionLabel: 'Periksa Master APD',
    },
    {
      code: '5.1.1',
      elementNumber: 5,
      elementName: 'Pembelian & Pengendalian Produk',
      isoClause: 'ISO 45001: 8.1.4',
      title: 'Ketertelusuran Dokumen Pengadaan (No. PP & No. PO)',
      requirement:
        'Pengadaan barang APD harus dapat ditelusuri melalui nomor PP/PO dan kesesuaian dokumen pembelian.',
      status:
        totalMasuk === 0 ? 'PERHATIAN' : withPoPp === totalMasuk ? 'SESUAI' : 'PERHATIAN',
      evidenceSummary:
        totalMasuk === 0
          ? 'Belum ada catatan transaksi penerimaan APD.'
          : `${withPoPp} dari ${totalMasuk} penerimaan APD mencantumkan referensi PP/PO.`,
      metricValue: `${withPoPp}/${totalMasuk} Trx`,
      recommendation:
        withPoPp === totalMasuk && totalMasuk > 0
          ? 'Seluruh penerimaan telah memiliki referensi pengadaan PP/PO.'
          : 'Pastikan setiap penerimaan stok masuk melampirkan No. PP, No. PO, dan bukti pembelian.',
      targetTab: 'masuk',
      actionLabel: 'Buka Stok Masuk',
    },
    {
      code: '6.1.6',
      elementNumber: 6,
      elementName: 'Keamanan Bekerja Berdasarkan SMK3',
      isoClause: 'ISO 45001: 8.1.2',
      title: 'Verifikasi Kelayakan & Pemeriksaan Bersama (Riksama K3)',
      requirement:
        'APD yang masuk wajib lulus pemeriksaan fungsi K3 (Riksama) sebelum didistribusikan; barang belum verifikasi masuk karantina.',
      status:
        totalMasuk === 0
          ? 'PERHATIAN'
          : karantinaCount === 0
            ? 'SESUAI'
            : 'PERHATIAN',
      evidenceSummary:
        karantinaCount === 0
          ? `${lulusRiksama} dari ${totalMasuk} batch penerimaan berstatus LULUS_RIKSAMA (0 antrean karantina).`
          : `${lulusRiksama} lulus Riksama, masih terdapat ${karantinaCount} batch tertahan di karantina verifikasi K3.`,
      metricValue: karantinaCount === 0 ? '0 Karantina' : `${karantinaCount} Karantina`,
      recommendation:
        karantinaCount === 0
          ? 'Seluruh penerimaan telah terverifikasi Riksama. Cetak Berita Acara Riksama untuk arsip audit.'
          : 'Segera lakukan pemeriksaan fisik oleh Safety Officer pada antrean karantina di modul Stok Masuk.',
      targetTab: 'masuk',
      actionLabel: 'Verifikasi Riksama',
    },
    {
      code: '6.1.7',
      elementNumber: 6,
      elementName: 'Keamanan Bekerja Berdasarkan SMK3',
      isoClause: 'ISO 45001: 8.1.2',
      title: 'Distribusi APD Sesuai Bahaya Unit (HIRADC) & Kontrol Kuota',
      requirement:
        'APD diberikan kepada pekerja sesuai matriks HIRADC unit kerja, tercatat per NIK, dan dikendalikan kuota tahunannya.',
      status:
        totalKeluar === 0
          ? 'PERHATIAN'
          : overrideCount === 0
            ? 'SESUAI'
            : 'PERHATIAN',
      evidenceSummary:
        totalKeluar === 0
          ? 'Belum ada catatan distribusi APD ke pekerja.'
          : `${compliantDistribusi} dari ${totalKeluar} distribusi 100% sesuai HIRADC (${overrideCount} catatan override tercatat).`,
      metricValue: `${compliantDistribusi}/${totalKeluar} Sesuai`,
      recommendation:
        overrideCount === 0
          ? 'Seluruh distribusi APD sesuai standar HIRADC unit kerja dan kuota pekerja.'
          : 'Tinjau alasan override HIRADC dan perbarui matriks Master OK apabila penugasan bersifat permanen.',
      targetTab: 'keluar',
      actionLabel: 'Buka Distribusi APD',
    },
    {
      code: '6.1.8',
      elementNumber: 6,
      elementName: 'Keamanan Bekerja Berdasarkan SMK3',
      isoClause: 'ISO 45001: 8.1.2',
      title: 'Penarikan, Karantina & Pemusnahan APD Rusak / Kedaluwarsa',
      requirement:
        'Setiap penukaran rutin atau penggantian rusak wajib mencatat penarikan/pemusnahan APD lama agar tidak disalahgunakan.',
      status:
        exchangeOrBroken.length === 0
          ? 'SESUAI'
          : documentedWithdrawal === exchangeOrBroken.length
            ? 'SESUAI'
            : 'TEMUAN',
      evidenceSummary:
        exchangeOrBroken.length === 0
          ? 'Belum ada transaksi penukaran/rusak; aturan validasi wajib penarikan aktif.'
          : `${documentedWithdrawal} dari ${exchangeOrBroken.length} transaksi tukar/rusak memiliki status penarikan/pemusnahan tercatat.`,
      metricValue: `${documentedWithdrawal}/${exchangeOrBroken.length} Tercatat`,
      recommendation:
        documentedWithdrawal === exchangeOrBroken.length
          ? 'Seluruh penukaran APD lama telah terdokumentasi sesuai kriteria 6.1.8.'
          : 'Lengkapi catatan status penarikan dan foto dokumentasi pemusnahan APD lama.',
      targetTab: 'penarikan',
      actionLabel: 'Rekap Penarikan',
    },
    {
      code: '7.1.1',
      elementNumber: 7,
      elementName: 'Standar Pemantauan K3',
      isoClause: 'ISO 45001: 9.1.1',
      title: 'Pemantauan Ketersediaan Stok & Peringatan Stok Minimum',
      requirement:
        'Ketersediaan APD dipantau secara periodik (Cut-Off tgl 1–31) untuk mencegah kekosongan APD kritis di lapangan.',
      status:
        totalRekap === 0
          ? 'PERHATIAN'
          : criticalRows.length === 0
            ? 'SESUAI'
            : 'TEMUAN',
      evidenceSummary:
        criticalRows.length === 0
          ? `Seluruh ${safeStockCount} item APD berada pada tingkat stok AMAN di atas batas minimum.`
          : `${criticalRows.length} dari ${totalRekap} item APD berstatus CRITICAL LOW dan memerlukan pengadaan ulang.`,
      metricValue: `${safeStockCount}/${totalRekap} Aman`,
      recommendation:
        criticalRows.length === 0
          ? 'Pertahankan pengawasan berkala Cut-Off bulanan dan tampilkan papan status di Layar TV Lobby.'
          : `Segera ajukan PP pengadaan ulang untuk item kritis: ${criticalRows
              .slice(0, 3)
              .map((r) => r.kode_apd)
              .join(', ')}.`,
      targetTab: 'dashboard',
      actionLabel: 'Lihat Rekap Stok',
    },
    {
      code: '10.1.1',
      elementNumber: 10,
      elementName: 'Pengumpulan & Penggunaan Data K3',
      isoClause: 'ISO 45001: 7.5.2',
      title: 'Pengarsipan Digital Terkendali (Google Sheets, Drive & PDF)',
      requirement:
        'Rekaman K3 (BA Riksama, BAST, Rekap Cut-Off) tersimpan aman, mudah diakses auditor, dan tersinkronisasi terpusat.',
      status:
        options.isSheetsConnected && options.isDriveConnected
          ? 'SESUAI'
          : options.isSheetsConnected || totalDigitalEvidence > 0
            ? 'PERHATIAN'
            : 'PERHATIAN',
      evidenceSummary:
        options.isSheetsConnected && options.isDriveConnected
          ? `Google Sheets & Drive tersinkronisasi aktif · ${totalDigitalEvidence} tautan PDF resmi tercatat.`
          : `Mode penyimpanan lokal aktif (${totalDigitalEvidence} tautan PDF Drive). Hubungkan Google Workspace untuk arsip cloud audit.`,
      metricValue: options.isSheetsConnected ? 'Cloud Aktif' : 'Mode Lokal',
      recommendation:
        options.isSheetsConnected && options.isDriveConnected
          ? 'Cetak dan arsipkan PDF BA Riksama, BAST, serta Rekap Cut-Off bulanan secara berkala ke folder 03_PDF_Resmi.'
          : 'Hubungkan akun Google melalui menu Sinkronisasi Google agar seluruh bukti audit tersimpan otomatis di Sheets & Drive.',
      targetTab: 'sync',
      actionLabel: 'Sinkronisasi Google',
    },
    {
      code: '11.1.1',
      elementNumber: 11,
      elementName: 'Pemeriksaan SMK3 & Tata Kelola Akses',
      isoClause: 'ISO 45001: 9.2.2',
      title: 'Pemisahan Peran (RBAC) & Jejak Audit Transaksi',
      requirement:
        'Sistem memisahkan kewenangan Safety Officer, PIC APD, dan Admin K3 serta merekam seluruh perubahan dalam Audit Log.',
      status: activeRoles.size >= 3 && auditCount > 0 ? 'SESUAI' : 'PERHATIAN',
      evidenceSummary: `${activeRoles.size} dari 3 peran akses aktif (${dataset.accounts.filter((a) => a.Aktif).length} akun) · ${auditCount} rekaman Audit Log tersimpan.`,
      metricValue: `${auditCount} Log`,
      recommendation:
        activeRoles.size >= 3 && auditCount > 0
          ? 'Pemisahan peran dan pencatatan jejak audit telah berjalan sesuai prinsip pengendalian internal.'
          : 'Pastikan ketiga peran (Safety Officer, PIC APD, Admin K3) aktif agar fungsi verifikasi dan administrasi terpisah.',
      targetTab: 'admin',
      actionLabel: 'Tinjau Audit Log',
    },
  ];

  const sesuaiCount = checks.filter((c) => c.status === 'SESUAI').length;
  const perhatianCount = checks.filter((c) => c.status === 'PERHATIAN').length;
  const temuanCount = checks.filter((c) => c.status === 'TEMUAN').length;

  // Weighted readiness calculation (SESUAI = 1.0, PERHATIAN = 0.5, TEMUAN = 0)
  const scorePoints = sesuaiCount + perhatianCount * 0.5;
  const compliancePercent =
    checks.length > 0 ? Math.round((scorePoints / checks.length) * 100) : 0;

  let tierLabel = 'Tingkat Memuaskan — Target Bendera Emas (≥ 85%)';
  let tierNote =
    'Bukti objektif domain APD telah memenuhi ambang batas pencapaian Tingkat Lanjutan 166 Kriteria PP No. 50/2012.';

  if (compliancePercent < 60) {
    tierLabel = 'Perlu Perbaikan Mayor (< 60%)';
    tierNote =
      'Selesaikan seluruh temuan kritis (stok minimum, karantina Riksama, dan kelengkapan matriks HIRADC) sebelum jadwal audit eksternal.';
  } else if (compliancePercent < 85) {
    tierLabel = 'Tingkat Baik — Target Bendera Perak (60–84%)';
    tierNote =
      'Sebagian besar bukti terpenuhi. Tuntaskan item berstatus Perhatian/Temuan untuk mencapai kategori Memuaskan (≥ 85%).';
  }

  return {
    checks,
    sesuaiCount,
    perhatianCount,
    temuanCount,
    compliancePercent,
    tierLabel,
    tierNote,
  };
}
