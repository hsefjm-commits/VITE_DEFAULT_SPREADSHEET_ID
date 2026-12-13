import { MasterAPD, MasterOK } from '../types/hse';

/**
 * Compact tuple format for Official Kode OK Reference:
 * [Kode_OK, Unit_Kerja, Nama_Pekerjaan, Area_Kerja, Jumlah_Tenaga, PIC_Pengawas, No_Badge_Pengawas, Bagian_Pengawas]
 */
type OkRefTuple = [
  kodeOk: string,
  unitKerja: string,
  namaPekerjaan: string,
  areaKerja: string,
  jumlahTenaga: number,
  picPengawas: string,
  noBadge: string,
  bagian: string,
];

const RAW_OK_TUPLES: OkRefTuple[] = [
  // 1. ABD. RAHMAN (K.202287)
  ['21', 'Investasi Rutin & EPC', 'Jasa Perawatan dan Perbaikan AC Pabrik I', 'Pabrik I', 5, 'ABD. RAHMAN', 'K.202287', 'Pengawas Pekerjaan & Timekeeper'],
  ['25', 'Perencanaan & Pengendalian Pemeliharaan', 'Jasa Perawatan dan Perbaikan AC Pabrik II', 'Pabrik II', 4, 'ABD. RAHMAN', 'K.202287', 'Pengawas Pekerjaan & Timekeeper'],
  ['40', 'Perencanaan & Pengendalian Pemeliharaan', 'Jasa Perawatan dan Perbaikan AC Pabrik III', 'Pabrik III', 4, 'ABD. RAHMAN', 'K.202287', 'Pengawas Pekerjaan & Timekeeper'],
  ['93', 'Pengelolaan Pelabuhan', 'Jasa Cleaning AC Gedung', 'Gedung Graha', 2, 'ABD. RAHMAN', 'K.202287', 'Pengawas Pekerjaan & Timekeeper'],
  ['125', 'Pelayanan Umum', 'Jasa Perawatan dan Perbaikan AC Gedung, Perkantoran dan Kawasan', 'Pergudangan & Pengantongan', 2, 'ABD. RAHMAN', 'K.202287', 'Pengawas Pekerjaan & Timekeeper'],
  ['247', 'Pergudangan & Pengantongan', 'Jasa Perawatan AC Area Gudang & Pengantongan', 'Pergudangan & Pengantongan', 0, 'ABD. RAHMAN', 'K.202287', 'Pengawas Pekerjaan & Timekeeper'],

  // 2. K.201352
  ['74', 'Lingkungan', 'Jasa Administrasi', 'Pabrik I', 2, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['97', 'Audit Operasi & Produksi', 'Jasa Administrasi', 'Pabrik I', 1, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['98', 'Audit Keuangan & Umum', 'Jasa Administrasi', 'Pabrik I', 2, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['112', 'Teknologi Informasi', 'Jasa Non Administrasi', 'Pabrik I', 20, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['114', 'Inovasi & Sistem Manajemen', 'Jasa Administrasi', 'Pabrik I', 1, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['115', 'Operasional SDM', 'Jasa Administrasi', 'Pabrik I', 15, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['123', 'Manajemen Aset', 'Jasa Administrasi', 'Pabrik I', 1, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['124', 'Teknologi Informasi', 'Jasa Pengembangan dan Pemeliharaan Ops TI', 'Pabrik I', 9, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['129', 'Keamanan', 'Jasa Administrasi', 'Pabrik I', 4, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['130', 'Keamanan', 'Jasa Non Administrasi', 'Pabrik I', 8, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['131', 'Operasional SDM', 'Jasa Pelayanan Pengamanan ( Zona I II )', 'Pabrik I', 415, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['133', 'Operasional SDM', 'Jasa Non Administrasi', 'Pabrik I', 16, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['744', 'Lingkungan', 'Jasa Non Administrasi', 'Pabrik I', 6, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['981', 'Audit Keuangan & Umum', 'Jasa Non Administrasi', 'Pabrik I', 1, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['1141', 'Inovasi & Sistem Manajemen', 'Jasa Non Administrasi', 'Pabrik I', 5, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],
  ['1231', 'Manajemen Aset', 'Jasa Non Administrasi', 'Pabrik I', 10, 'HMAT NA (K.201352)', 'K.201352', 'Pengawas Pekerjaan & Timekeeper'],

  // 3. AGUNG RUDYANTO (K.200702)
  ['58', 'Pergudangan & Pengantongan', 'Jasa Administrasi', 'Pergudangan & Pengantongan', 27, 'AGUNG RUDYANTO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],
  ['61', 'Pergudangan & Pengantongan', 'Jasa Tally Handling In & Out', 'Pergudangan & Pengantongan', 139, 'AGUNG RUDYANTO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],
  ['62', 'Pergudangan & Pengantongan', 'Jasa Tally Incoming Quality Control', 'Pergudangan & Pengantongan', 9, 'AGUNG RUDYANTO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],
  ['63', 'Pergudangan & Pengantongan', 'Jasa Perencanaan & Optimasi Pengelolaan Handling Gudang Lini 1', 'Pergudangan & Pengantongan', 1, 'AGUNG RUDYANTO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],
  ['64', 'Pergudangan & Pengantongan', 'Jasa Non Administrasi (Operator Jembatan Timbang)', 'Pergudangan & Pengantongan', 21, 'AGUNG RUDYANTO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],
  ['642', 'Pergudangan & Pengantongan', 'Jasa Non Administrasi (Operator Pengantongan)', 'Pergudangan & Pengantongan', 16, 'AGUNG RUDYANTO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],

  // 4. ACHMAD (LJ.25301069)
  ['60', 'Pergudangan & Pengantongan', 'Jasa Housekeeping & Operasional Gudang', 'Pergudangan & Pengantongan', 203, 'ACHMAD', 'LJ.25301069', 'Pengawas Pekerjaan & Timekeeper'],
  ['203', 'Pergudangan & Pengantongan', 'Jasa Perawatan Area Proses Pengantongan', 'Pergudangan & Pengantongan', 21, 'ACHMAD', 'LJ.25301069', 'Pengawas Pekerjaan & Timekeeper'],

  // 5. ANWAR EDI SANTOSO (K.200702)
  ['90', 'Pengelolaan Pelabuhan', 'Jasa Administrasi', 'Pengelolaan Pelabuhan', 3, 'ANWAR EDI SANTOSO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],
  ['91', 'Pengelolaan Pelabuhan', 'Jasa Perawatan TUKS Wilayah I', 'Pengelolaan Pelabuhan', 53, 'ANWAR EDI SANTOSO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],
  ['92', 'Pengelolaan Pelabuhan', 'Jasa Non Administrasi', 'Pengelolaan Pelabuhan', 12, 'ANWAR EDI SANTOSO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],
  ['119', 'Pengelolaan Pelabuhan', 'Jasa O&M CSU KC', 'Pengelolaan Pelabuhan', 35, 'ANWAR EDI SANTOSO', 'K.200702', 'Pengawas Pekerjaan & Timekeeper'],

  // 6. BACHTIAR EFENDI (K.200266)
  ['41', 'Pengelolaan Persediaan Suku Cadang & BB', 'Jasa Perawatan Area dan Peralatan pada Gudang Buffer bahan Baku', 'Pabrik I', 25, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['44', 'Perencanaan & Penerimaan Barang/Jasa', 'Jasa Administrasi', 'Pabrik I', 15, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['45', 'Pengelolaan Persediaan Suku Cadang & BB', 'Jasa Handling Kantong', 'Pabrik I', 6, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['46', 'Perencanaan & Penerimaan Barang/Jasa', 'Jasa Non Administrasi', 'Pabrik I', 1, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['48', 'Pengelolaan Persediaan Suku Cadang & BB', 'Jasa Pembersihan Area Gudang 38', 'Pabrik I', 6, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['109', 'Rancang Bangun', 'Jasa Administrasi', 'Pabrik I', 5, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['110', 'Rancang Bangun', 'Jasa Non Administrasi', 'Pabrik I', 13, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['276', 'Pengelolaan Persediaan Suku Cadang & BB', 'Jasa Non Administrasi', 'Pabrik I', 25, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['278', 'Pengelolaan Persediaan Suku Cadang & BB', 'Jasa Administrasi', 'Pabrik I', 23, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['700', 'Investasi Rutin dan EPC', 'Jasa Non Administrasi Bagian Pengawasan', 'Pabrik I', 4, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['701', 'Investasi Rutin dan EPC', 'Jasa Administrasi', 'Pabrik I', 4, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],
  ['1101', 'Rancang Bangun', 'Jasa Non Administrasi Konsultan Engineering', 'Pabrik I', 5, 'BACHTIAR EFENDI', 'K.200266', 'Pengawas Pekerjaan & Timekeeper'],

  // 7. GUNTARA SETIAWAN (K.250257)
  ['1', 'Perencanaan & Pengendalian Produksi', 'Jasa Administrasi Produksi I A', 'Pabrik I', 5, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['2', 'Perencanaan & Pengendalian Produksi', 'Jasa Non Administrasi Operator Produksi I A', 'Pabrik I', 83, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['3', 'Perencanaan & Pengendalian Pemeliharaan', 'Jasa Administrasi Pemeliharaan I', 'Pabrik I', 7, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['4', 'Perencanaan & Pengendalian Pemeliharaan', 'Jasa Pemeliharaan Pabrik Har I', 'Pabrik I', 119, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['5', 'Perencanaan & Pengendalian Produksi', 'Jasa Pembersihan Area Pabrik I A', 'Pabrik I', 21, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['13', 'Perencanaan & Pengendalian Produksi', 'Jasa Administrasi Produksi I B', 'Pabrik I', 2, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['14', 'Perencanaan & Pengendalian Produksi', 'Jasa Pembersihan Area Pabrik I B', 'Pabrik I', 22, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['75', 'Perencanaan & Pengendalian Produksi', 'Jasa Administrasi', 'Pabrik I', 4, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['77', 'Proses & Pengelolaan Energi', 'Jasa Administrasi', 'Pabrik I', 1, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['752', 'Perencanaan & Pengendalian Produksi', 'Jasa Non Admin Prod I B (Asisten Operator Pabrik)', 'Pabrik I', 4, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['771', 'Proses & Pengelolaan Energi', 'Jasa Non Administrasi', 'Pabrik I', 1, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],
  ['5003', 'Perencanaan dan Pengendalian TA', 'Jasa Administrasi', 'Pabrik I', 1, 'GUNTARA SETIAWAN', 'K.250257', 'Pengawas Timekeeper'],

  // 8. H. SUNANDAR (K.201340)
  ['37', 'Investasi Rutin & EPC', 'Jasa Administrasi Pemeliharaan III', 'Pabrik III', 5, 'H. SUNANDAR', 'K.201340', 'Pengawas Timekeeper'],
  ['39', 'Perencanaan & Pengendalian Pemeliharaan', 'Jasa Pemeliharaan Pabrik (Har III A & B)', 'Pabrik III', 213, 'H. SUNANDAR', 'K.201340', 'Pengawas Timekeeper'],

  // 9. INDARTO (K.210011)
  ['6', 'Perencanaan & Pengendalian Produksi', 'Jasa Administrasi Prod II A', 'Pabrik II', 5, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['10', 'Perencanaan & Pengendalian Produksi', 'Jasa Perawatan Equipment Unit Phonska I dan V-A (Spot) Produksi IIA', 'Pabrik II', 8, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['12', 'Perencanaan & Pengendalian Produksi', 'Jasa Perawatan Alat Produksi Area PH I, PH II & PH V Prod II A', 'Pabrik II', 96, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['15', 'Perencanaan & Pengendalian Produksi', 'Jasa Administrasi Produksi II B', 'Pabrik II', 5, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['16', 'Perencanaan & Pengendalian Produksi', 'Jasa Non Administrasi Produksi II B', 'Pabrik II', 44, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['17', 'Perencanaan & Pengendalian Produksi', 'Jasa Perawatan Area NPK II, III, IV & Utilitas II Produksi II B ND', 'Pabrik II', 40, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['20', 'Perencanaan & Pengendalian Produksi', 'Jasa Perawatan Area Phonska IV & Utilitas II (Shift) Produksi II B', 'Pabrik II', 36, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['22', 'Reliability', 'Jasa Pelayanan Administrasi', 'Pabrik II', 3, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['211', 'Perencanaan & Pengendalian Produksi', 'Jasa Perawatan Area Produksi Unit PH I & PH V ND Produksi II A', 'Pabrik II', 29, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['241', 'Reliability', 'Jasa Pengembangan APM Penunjang Program Digital Fertilizer dan Maintenance Excellence', 'Pabrik I', 3, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],
  ['707', 'Perencanaan & Pengendalian Produksi', 'Jasa Non Admin Area Pabrik (Operator) Produksi II A', 'Pabrik II', 15, 'INDARTO', 'K.210011', 'Pengawas Timekeeper'],

  // 10. M. DHAMIRI LATHIF (K.202191) + Field Supervisors on Page 5
  ['78', 'Riset', 'Jasa Administrasi', 'Kawasan', 1, 'M. DHAMIRI LATHIF', 'K.202191', 'Pengawas Pekerjaan & Timekeeper'],
  ['79', 'Riset', 'Jasa Non Administrasi', 'Kawasan', 77, 'M. DHAMIRI LATHIF', 'K.202191', 'Pengawas Pekerjaan & Timekeeper'],
  ['117', 'Pelayanan Umum', 'Jasa Administrasi', 'Kawasan', 7, 'M. DHAMIRI LATHIF', 'K.202191', 'Pengawas Pekerjaan & Timekeeper'],
  ['120', 'Operasional SDM', 'Jasa Cleaning Service', 'Kawasan / Gedung Graha', 179, 'M. DHAMIRI LATHIF / KHOIRUDIN', 'K.202191 / K.230080', 'Pengawas Pekerjaan & Timekeeper'],
  ['121', 'Pelayanan Umum', 'Jasa Pemeliharaan Kebersihan, Pengangkutan & Pembuangan Sampah, Pengurasan Saluran & Septictank / Housekeeping', 'Kawasan / Pabrik I-III / Perumahan Dinas', 160, 'M. DHAMIRI LATHIF / RUDIN R / M. SUBAKTI / SLAMET ARIYADI / AGUS PRASETYO / ACHMAD ROFI A. / SYAFIK', 'K.202191', 'Pengawas Pekerjaan & Timekeeper'],
  ['122', 'Pelayanan Umum', 'Jasa Non Administrasi', 'Kawasan', 51, 'M. DHAMIRI LATHIF', 'K.202191', 'Pengawas Pekerjaan & Timekeeper'],
  ['1161', 'Manajemen & Pengembangan SDM', 'Jasa Non Administrasi', 'Kawasan', 11, 'M. DHAMIRI LATHIF', 'K.202191', 'Pengawas Pekerjaan & Timekeeper'],

  // 11. M. SYARIFUDDIN (K.200438)
  ['70', 'Inspeksi Teknik Statik', 'Jasa Administrasi', 'Pabrik I', 1, 'M. SYARIFUDDIN', 'K.200438', 'Pengawas Pekerjaan & Timekeeper'],
  ['71', 'Inspeksi Teknik Statik', 'Jasa Non Administrasi', 'Pabrik I', 14, 'M. SYARIFUDDIN', 'K.200438', 'Pengawas Pekerjaan & Timekeeper'],
  ['711', 'Inspeksi Teknik Statik', 'Non Administrasi (Inspeksi Peralatan & Pemeliharaan Pabrik I, II, III)', 'Pabrik I', 3, 'M. SYARIFUDDIN', 'K.200438', 'Pengawas Pekerjaan & Timekeeper'],
  ['712', 'Inspeksi Teknik Statik', 'Non Administrasi (Inspeksi Peralatan & Pemeliharaan Pabrik I, II, III)', 'Pabrik I', 4, 'M. SYARIFUDDIN', 'K.200438', 'Pengawas Pekerjaan & Timekeeper'],
  ['713', 'Inspeksi Teknik Rotating', 'Jasa Non Administrasi (Condition Monitoring Pabrik I, II dan III)', 'Pabrik I', 1, 'M. SYARIFUDDIN', 'K.200438', 'Pengawas Pekerjaan & Timekeeper'],
  ['714', 'Inspeksi Teknik Rotating', 'Jasa Administrasi', 'Pabrik I', 1, 'M. SYARIFUDDIN', 'K.200438', 'Pengawas Pekerjaan & Timekeeper'],

  // 12. MITOHADI (K.201549)
  ['PCS06', 'Alat Berat All-in dan On Call', 'Forklift PROD 3/ALF3/GD 38', 'PCS', 6, 'MITOHADI', 'K.201549', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS13', 'Alat Berat All-in dan On Call', 'Wheel Loader PROD 3A/B', 'PCS', 33, 'MITOHADI', 'K.201549', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS14', 'Alat Berat All-in dan On Call', 'Wheel Loader PROD 2A RUTIN & NON RUTIN', 'PCS', 41, 'MITOHADI', 'K.201549', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS15', 'Alat Berat All-in dan On Call', 'Wheel Loader PROD 2B RUTIN & NON RUTIN', 'PCS', 24, 'MITOHADI', 'K.201549', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS22', 'Alat Berat All-in dan On Call', 'Operator (SUBKON) Unit Excavator JCB 12 untuk Kegiatan Puri III A', 'PCS', 3, 'MITOHADI', 'K.201549', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS23', 'Alat Berat All-in dan On Call', 'Operator Excavator dan Wheel Loader (SUBKON) UBB', 'PCS', 8, 'MITOHADI', 'K.201549', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS24', 'Alat Berat All-in dan On Call', 'Pengawas Disposal (SUBKON)', 'PCS', 9, 'MITOHADI', 'K.201549', 'Pengawas Pekerjaan & Timekeeper'],

  // 13. MUNIF (K.200771)
  ['PCS01', 'Alat Berat All-in dan On Call', 'Forklift GD PF 1 RUTIN & NON RUTIN', 'PCS', 41, 'MUNIF', 'K.200771', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS02', 'Alat Berat All-in dan On Call', 'Forklift NPK 1/ZK & NON RUTIN', 'PCS', 16, 'MUNIF', 'K.200771', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS04', 'Alat Berat All-in dan On Call', 'Forklift NPK 2,3,4 RUTIN & NON RUTIN', 'PCS', 21, 'MUNIF', 'K.200771', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS05', 'Alat Berat All-in dan On Call', 'Forklift AMUREA II RUTIN & NON RUTIN', 'PCS', 21, 'MUNIF', 'K.200771', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS11', 'Alat Berat All-in dan On Call', 'Wheel Loader AMUREA II RUTIN & NON RUTIN', 'PCS', 4, 'MUNIF', 'K.200771', 'Pengawas Pekerjaan & Timekeeper'],
  ['PCS12', 'Alat Berat All-in dan On Call', 'Wheel Loader PABRIK 1/3 & ZA 2 (PROD 3) RUTIN & NON RUTIN', 'PCS', 12, 'MUNIF', 'K.200771', 'Pengawas Pekerjaan & Timekeeper'],

  // 14. MOH. MIFTACHUL FADLI (K.250229)
  ['26', 'Perencanaan & Pengendalian Produksi', 'Jasa Administrasi Produksi III A', 'Pabrik III', 5, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['27', 'Perencanaan & Pengendalian Produksi', 'Jasa Cleaning Peralatan Area ALF3 Produksi III B', 'Pabrik III', 25, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['28', 'Perencanaan & Pengendalian Produksi', 'Jasa Non Admin III B (Area PA, Unit 1000 dan Surfaktan, ALF3 dan UBB)', 'Pabrik III', 40, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['29', 'Perencanaan & Pengendalian Produksi', 'Jasa Operasional & Maintenance Gypsum Produksi III B', 'Pabrik III', 48, 'MOH. MIFTACHUL FADLI / M. MUZAYYIN', 'K.250229 / K.230251', 'Pengawas Timekeeper'],
  ['30', 'Perencanaan & Pengendalian Produksi', 'Jasa Perawatan Area Asam Sulfat dan Utilitas Produksi III A', 'Pabrik III', 4, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['33', 'Perencanaan & Pengendalian Produksi', 'Jasa Administrasi dan Non Admin Produksi III B', 'Pabrik III', 12, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['34', 'Perencanaan & Pengendalian Produksi', 'Jasa O & M Area Unit #1400 Asam Sulfat Produksi III A', 'Pabrik III', 10, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['36', 'Perencanaan & Pengendalian Produksi', 'Jasa Operasional Unit ZA II, PA I Area II, SASU Produksi III A', 'Pabrik III', 25, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['72', 'Keselamatan & Kesehatan Kerja', 'Jasa Administrasi', 'Pabrik I', 2, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['73', 'Keselamatan & Kesehatan Kerja', 'Jasa Non Administrasi', 'Pabrik I', 42, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['277', 'Perencanaan & Pengendalian Produksi', 'Jasa Cleaning Area ALF3 Produksi III B', 'Pabrik III', 8, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['279', 'Perencanaan & Pengendalian Produksi', 'Jasa Perawatan Kebersihan Gedung Produksi III B', 'Pabrik III', 5, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],
  ['1026', 'Perencanaan & Pengendalian Produksi', 'Jasa Non Administrasi Produksi III A', 'Pabrik III', 2, 'MOH. MIFTACHUL FADLI', 'K.250229', 'Pengawas Timekeeper'],

  // 15. NANANG QOSIM (K.200425)
  ['42', 'Pengadaan Barang', 'JASA ADMINISTRASI', 'Gedung Graha', 2, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['43', 'Pengadaan Jasa', 'JASA ADMINISTRASI', 'Gedung Graha', 9, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['47', 'Administrasi Pemasaran & Penjualan', 'JASA ADMINISTRASI', 'Gedung Graha', 34, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['55', 'Mitra Bisnis Korporasi', 'JASA ADMINISTRASI (admin penjualan)', 'Gedung Graha', 19, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['66', 'Pengelolaan Produk', 'JASA ADMINISTRASI (lolamitra / mitra produksi layanan produk)', 'Gedung Graha', 12, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['69', 'Pengelolaan Pelanggan', 'Jasa Non Administrasi', 'Gedung Graha', 51, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['76', 'Pengelolaan Transformasi Bisnis', 'Jasa Administrasi', 'Gedung Graha', 1, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['100', 'Komunikasi Korporat', 'JASA ADMINISTRASI', 'Gedung Graha', 1, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['101', 'Komunikasi Korporat', 'JASA NON ADMINISTRASI', 'Gedung Graha', 18, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['102', 'Hukum', 'Jasa Administrasi', 'Gedung Graha', 1, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['103', 'Tata Kelola Perusahaan & Manajemen Risiko', 'Jasa Non Administrasi', 'Gedung Graha', 2, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['105', 'Anggaran', 'JASA ADMINISTRASI', 'Gedung Graha', 1, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['106', 'Portofolio Bisnis', 'Jasa Administrasi', 'Gedung Graha', 2, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['107', 'Keuangan', 'JASA ADMINISTRASI', 'Gedung Graha', 13, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['108', 'Akuntansi Biaya', 'JASA ADMINISTRASI', 'Gedung Graha', 1, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['111', 'Tata Kelola Perusahaan & Manajemen Risiko', 'Jasa Administrasi', 'Gedung Graha', 1, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['113', 'Pengembangan Korporat', 'Jasa Administrasi', 'Gedung Graha', 2, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['127', 'Tanggung Jawab Sosial & Lingkungan', 'JASA ADMINISTRASI', 'Gedung Graha', 6, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['128', 'Tanggung Jawab Sosial & Lingkungan', 'Jasa Non Administrasi (Pengemudi)', 'Gedung Graha', 4, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['132', 'Proyek Manajemen Produk Baru', 'Jasa Non Administrasi', 'Gedung Graha', 1, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['421', 'Pengadaan Barang', 'JASA NON ADMINISTRASI', 'Gedung Graha', 8, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['501', 'Administrasi Pemasaran & Penjualan', 'Jasa Non Administrasi (Asisten Planner)', 'Gedung Graha', 3, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['1021', 'Administrasi Bisnis', 'Jasa Administrasi', 'Gedung Graha', 5, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['1022', 'Administrasi Bisnis', 'Jasa Non Administrasi', 'Gedung Graha', 6, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['1051', 'Anggaran', 'JASA NON ADMINISTRASI', 'Gedung Graha', 5, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['1072', 'Keuangan', 'JASA NON ADMINISTRASI', 'Gedung Graha', 5, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['1081', 'Pelaporan Keuangan & Manajemen', 'JASA ADMINISTRASI', 'Gedung Graha', 2, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['1082', 'Akuntansi Biaya', 'JASA NON ADMINISTRASI', 'Gedung Graha', 3, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['1083', 'Pelaporan Keuangan & Manajemen', 'JASA NON ADMINISTRASI', 'Gedung Graha', 14, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['9001', 'Proyek Dermaga A', 'Proyek Dermaga A', 'Proyek Infrastruktur', 4, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['9002', 'Proyek Dermaga A', 'Proyek Dermaga A', 'Proyek Infrastruktur', 6, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['9100', 'Yayasan Petrokimia Gresik', 'Jasa Tenaga Alih Daya Keamanan', 'Yayasan Petrokimia', 5, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['9102', 'Yayasan Petrokimia Gresik', 'Jasa Tenaga Alih Daya', 'Yayasan Petrokimia', 7, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],
  ['9112', 'Graha Sarana Gresik', 'Jasa Tenaga Alih Daya', 'GSG', 23, 'NANANG QOSIM', 'K.200425', 'Pengawas Timekeeper'],

  // 16. RAUF ADE ARIEF (K.201350)
  ['126', 'Operasional SDM', 'Jasa Pengemudi', 'Pabrik I', 84, 'RAUF ADE ARIEF', 'K.201350', 'Pengawas Timekeeper'],

  // 17. SUSANTO (K.022104)
  ['207', 'Investasi Rutin & EPC', 'Jasa Perawatan Rotary Equipment Pabrik 3', 'Pabrik III', 16, 'SUSANTO', 'K.022104', 'Pengawas Pekerjaan & Timekeeper'],

  // 18. SYARONI (K.201328)
  ['23', 'Perencanaan & Pengendalian Pemeliharaan', 'Jasa Administrasi Pemeliharaan II', 'Pabrik II', 5, 'SYARONI', 'K.201328', 'Pengawas Timekeeper'],
  ['24', 'Perencanaan & Pengendalian Pemeliharaan', 'Jasa Pemeliharaan Pabrik Har II', 'Pabrik II', 254, 'SYARONI', 'K.201328', 'Pengawas Timekeeper'],
  ['82', 'Fabrikasi & Alat Berat', 'Jasa Non Administrasi', 'Pabrik II', 4, 'SYARONI', 'K.201328', 'Pengawas Timekeeper'],
  ['83', 'Jasa Pelayanan Pabrik', 'Jasa TKNO Job Package External 2026', 'Pabrik II', 9, 'SYARONI', 'K.201328', 'Pengawas Timekeeper'],
  ['86', 'Fabrikasi & Alat Berat', 'Jasa Tenaga Kerja Pengelasan & Permesinan', 'Pabrik II', 99, 'SYARONI', 'K.201328', 'Pengawas Timekeeper'],
  ['220', 'Perencanaan & Pengendalian Pemeliharaan', 'Jasa Administrasi', 'Pabrik II', 4, 'SYARONI', 'K.201328', 'Pengawas Timekeeper'],
  ['231', 'Perencanaan & Pengendalian TA', 'Jasa Pelayanan Administrasi Rendal TA', 'Pabrik II', 3, 'SYARONI', 'K.201328', 'Pengawas Timekeeper'],

  // 19. FERRY ARDIANSYAH (K.202573)
  ['84', 'Fabrikasi & Alat Berat', 'Jasa Pemeliharaan & Pengoperasian Alat Berat', 'Pabrik III', 48, 'FERRY ARDIANSYAH', 'K.202573', 'Pengawas Timekeeper'],
  ['96', 'Proyek Asam Sulfat', 'Jasa TKNO untuk Proyek Tanki Asam Sulfat', 'Pabrik III', 7, 'FERRY ARDIANSYAH', 'K.202573', 'Pengawas Timekeeper'],
  ['753', 'Laboratorium', 'Jasa Administrasi', 'Pabrik I', 2, 'FERRY ARDIANSYAH', 'K.202573', 'Pengawas Timekeeper'],
  ['777', 'Laboratorium', 'Jasa Non Administrasi', 'Pabrik I', 78, 'FERRY ARDIANSYAH', 'K.202573', 'Pengawas Timekeeper'],
  ['778', 'Laboratorium', 'Jasa Non Admin Pembantu Analisis Unit PA II', 'Pabrik I', 4, 'FERRY ARDIANSYAH', 'K.202573', 'Pengawas Timekeeper'],

  // 20. M. ABIDZAN ZAHID (K.250364)
  ['9301', 'Petro Jordan Abadi', 'Jasa Alih Daya Tenaga MTC Helper', 'Petro Jordan', 17, 'M. ABIDZAN ZAHID', 'K.250364', 'Pengawas Timekeeper'],
  ['9302', 'Petro Jordan Abadi', 'Jasa Alih Daya Tenaga Inspector Mahir', 'Petro Jordan', 7, 'M. ABIDZAN ZAHID', 'K.250364', 'Pengawas Timekeeper'],
  ['9303', 'Petro Jordan Abadi', 'Jasa Alih Daya Tenaga Keamanan', 'Petro Jordan', 12, 'M. ABIDZAN ZAHID', 'K.250364', 'Pengawas Timekeeper'],
  ['9304', 'Petro Jordan Abadi', 'Jasa Administrasi', 'Petro Jordan', 4, 'M. ABIDZAN ZAHID', 'K.250364', 'Pengawas Timekeeper'],
  ['9305', 'Petro Jordan Abadi', 'Jasa Alih Daya Tenaga Inspector Project', 'Petro Jordan', 1, 'M. ABIDZAN ZAHID', 'K.250364', 'Pengawas Timekeeper'],

  // 21. K.250149
  ['9114', 'Petro Graha Medika', 'Jasa Alih Daya Tenaga Housekeeping', 'RS Graha Husada', 3, 'MMAD CH (K.250149)', 'K.250149', 'Pengawas Timekeeper'],
  ['9120', 'Petro Graha Medika', 'Jasa Alih Daya Tenaga Cleaning Service', 'RS Graha Husada', 12, 'MMAD CH (K.250149)', 'K.250149', 'Pengawas Timekeeper'],
  ['9115', 'Petro Graha Medika', 'Jasa Administrasi', 'RS Graha Husada', 2, 'MMAD CH (K.250149)', 'K.250149', 'Pengawas Timekeeper'],
  ['9113', 'Petro Graha Medika', 'Jasa Alih Daya Tenaga Keamanan', 'RS Graha Husada', 37, 'MMAD CH (K.250149)', 'K.250149', 'Pengawas Timekeeper'],

  // 22. M. LUCKY WICA
  ['104', 'Administrasi Bisnis', 'Jasa Tenaga Alih Daya Perjaka', 'Perwakilan Jakarta', 34, 'M. LUCKY WICA', '', 'Pengawas Timekeeper'],

  // 23. ASWIN KURNIAWAN (T.23023)
  ['9400', 'PT PP', 'Jasa Alih Daya Tenaga Keamanan', 'Kawasan', 9, 'ASWIN KURNIAWAN', 'T.23023', 'Pengawas Pekerjaan'],
  ['9402', 'PT PIU', 'Jasa Alih Daya Tenaga Keamanan', 'Kawasan', 3, 'ASWIN KURNIAWAN', 'T.23023', 'Pengawas Pekerjaan'],
];

function defaultHiradcForOk(kodeOk: string, namaPekerjaan: string, unitKerja: string): string {
  const txt = `${namaPekerjaan} ${unitKerja}`.toLowerCase();
  if (kodeOk === '34' || txt.includes('asam sulfat') || txt.includes('acid') || txt.includes('laboratorium')) {
    return 'APD-PG-OPR-A.5.1, APD-PG-OPR-C.1.2, APD-PG-OPR-F.4.1, APD-PG-OPR-G.6.1';
  }
  if (kodeOk === '86' || txt.includes('las') || txt.includes('fabrikasi') || txt.includes('pemeliharaan')) {
    return 'APD-PG-OPR-A.2.1, APD-PG-OPR-B.2.1, APD-PG-OPR-E.3.1, APD-PG-OPR-G.3.2';
  }
  if (txt.includes('administrasi') && !txt.includes('non admin')) {
    return 'APD-PG-OPR-A.2.1, APD-PG-OPR-F.5.1, APD-PG-OPR-G.2.2';
  }
  return 'APD-PG-OPR-A.2.1, APD-PG-OPR-B.1.1, APD-PG-OPR-C.1.2, APD-PG-OPR-E.1.1, APD-PG-OPR-G.2.2';
}

export const OFFICIAL_MASTER_OK: MasterOK[] = RAW_OK_TUPLES.map(
  ([kodeOk, unitKerja, namaPekerjaan, areaKerja, jumlahTenaga, picPengawas, noBadge, bagian]) => ({
    Kode_OK: kodeOk,
    Departemen: areaKerja || unitKerja,
    Unit_Kerja: unitKerja,
    Mapping_Kode_APD_HIRADC: defaultHiradcForOk(kodeOk, namaPekerjaan, unitKerja),
    Nama_Pekerjaan: namaPekerjaan,
    Area_Kerja: areaKerja,
    Jumlah_Tenaga: jumlahTenaga,
    PIC_Pengawas: picPengawas,
    No_Badge_Pengawas: noBadge,
    Bagian_Pengawas: bagian,
  })
);

/**
 * Compact tuple format for Official Master APD SKU Catalog (94 Official Items):
 * [Kode_APD (SKU), Kategori, Deskripsi_APD, Merk, Ukuran_Tipe_Warna, Name_Product, Satuan, Stok_Awal_Migrasi, Stok_Minimum_Alert]
 */
type ApdRefTuple = [
  sku: string,
  kategori: string,
  deskripsi: string,
  merk: string,
  ukuranTipeWarna: string,
  nameProduct: string,
  satuan: string,
  stokAwal: number,
  stokMin: number,
];

const RAW_APD_TUPLES: ApdRefTuple[] = [
  // A - Head Protection
  ['APD-PG-OPR-A.1.1', 'A - Head Protection', 'Helmet', 'Krisbow Front Brim', 'Yellow', 'Helmet_Krisbow Front Brim_Yellow', 'Unit', 12, 5],
  ['APD-PG-OPR-A.2.1', 'A - Head Protection', 'Helmet', 'NSA Front brim', 'Yellow', 'Helmet_NSA Front brim_Yellow', 'Unit', 45, 10],
  ['APD-PG-OPR-A.2.2', 'A - Head Protection', 'Helmet', 'NSA Front brim', 'Red', 'Helmet_NSA Front brim_Red', 'Unit', 8, 5],
  ['APD-PG-OPR-A.2.3', 'A - Head Protection', 'Helmet', 'NSA Front brim', 'Orange', 'Helmet_NSA Front brim_Orange', 'Unit', 10, 5],
  ['APD-PG-OPR-A.2.4', 'A - Head Protection', 'Helmet', 'NSA Front brim', 'Blue', 'Helmet_NSA Front brim_Blue', 'Unit', 10, 5],
  ['APD-PG-OPR-A.3.1', 'A - Head Protection', 'Helmet Innert', 'Krisbow', 'Innert', 'Helmet Innert_Krisbow_Innert', 'Pcs', 15, 5],
  ['APD-PG-OPR-A.3.2', 'A - Head Protection', 'Helmet Innert', 'NSA', 'Innert', 'Helmet Innert_NSA_Innert', 'Pcs', 20, 5],
  ['APD-PG-OPR-A.4.1', 'A - Head Protection', 'Helmet Chin Strap Clip On', 'Krisbow', 'CHINSTRAP', 'Helmet Chin Strap Clip On_Krisbow_CHINSTRAP', 'Pcs', 25, 10],
  ['APD-PG-OPR-A.4.2', 'A - Head Protection', 'Helmet Chin Strap Clip On', 'NSA', 'CHINSTRAP', 'Helmet Chin Strap Clip On_NSA_CHINSTRAP', 'Pcs', 30, 10],
  ['APD-PG-OPR-A.4.3', 'A - Head Protection', 'Helmet Chin Strap Clip On', 'Projek', 'CHINSTRAP', 'Helmet Chin Strap Clip On_Projek_CHINSTRAP', 'Pcs', 15, 5],
  ['APD-PG-OPR-A.5.1', 'A - Head Protection', 'Acid Hood', 'Blue Eagle', 'NP312', 'Acid Hood_Blue Eagle_NP312', 'Set', 6, 8],

  // B - Eye & Face Protection
  ['APD-PG-OPR-B.1.1', 'B - Eye & Face Protection', 'Safety Glass - Clear Lens', 'KINGS', 'KY 2221', 'Safety Glass - Clear Lens_KINGS_KY 2221', 'Pcs', 25, 10],
  ['APD-PG-OPR-B.1.2', 'B - Eye & Face Protection', 'Safety Glass - Clear Lens', 'Gosave', 'GS-KMFB-C', 'Safety Glass - Clear Lens_Gosave_GS-KMFB-C', 'Pcs', 20, 10],
  ['APD-PG-OPR-B.1.3', 'B - Eye & Face Protection', 'Safety Glass - Smoke Lens', 'Gosave', 'GS-KMFB-C', 'Safety Glass - Smoke Lens_Gosave_GS-KMFB-C', 'Pcs', 15, 8],
  ['APD-PG-OPR-B.2.1', 'B - Eye & Face Protection', 'Welding Glass - Smoke', 'Aulekto', '10 FW 2 DIN GMNY', 'Welding Glass - Smoke_Aulekto_10 FW 2 DIN GMNY', 'Pcs', 18, 5],
  ['APD-PG-OPR-B.2.2', 'B - Eye & Face Protection', 'Welding Glass - Smoke', 'Aulekto', '11 FW 2 DIN GMNY', 'Welding Glass - Smoke_Aulekto_11 FW 2 DIN GMNY', 'Pcs', 12, 5],
  ['APD-PG-OPR-B.2.3', 'B - Eye & Face Protection', 'Welding Glass - Clear', 'Aulekto', 'Clear', 'Welding Glass - Clear_Aulekto_Clear', 'Pcs', 20, 5],
  ['APD-PG-OPR-B.3.1', 'B - Eye & Face Protection', 'Safety Googles', 'Leopard 101', 'Clear', 'Safety Googles_Leopard 101_Clear', 'Pcs', 14, 5],
  ['APD-PG-OPR-B.3.2', 'B - Eye & Face Protection', 'Safety Googles', 'Leopard 0305', 'Clear', 'Safety Googles_Leopard 0305_Clear', 'Pcs', 10, 5],
  ['APD-PG-OPR-B.3.3', 'B - Eye & Face Protection', 'Safety Googles', 'Wipro', 'Clear', 'Safety Googles_Wipro_Clear', 'Pcs', 10, 5],
  ['APD-PG-OPR-B.4.1', 'B - Eye & Face Protection', 'Welding Cap', 'Blue Eagle', 'Black', 'Welding Cap_Blue Eagle_Black', 'Unit', 8, 4],
  ['APD-PG-OPR-B.5.1', 'B - Eye & Face Protection', 'Fitter Cap', 'Gosave', 'Black', 'Fitter Cap_Gosave_Black', 'Unit', 8, 4],
  ['APD-PG-OPR-B.6.1', 'B - Eye & Face Protection', 'Fitter Glass', 'Gosave', 'Clear', 'Fitter Glass_Gosave_Clear', 'Pcs', 12, 5],

  // C - Respiratory Protection
  ['APD-PG-OPR-C.1.1', 'C - Respiratory Protection', 'Half Face Respirator - Reuseable', 'CIG', 'SK 10', 'Half Face Respirator - Reuseable_CIG_SK 10', 'Set', 14, 6],
  ['APD-PG-OPR-C.1.2', 'C - Respiratory Protection', 'Half Face Respirator - Reuseable', 'Shigematsu', 'GM 66 S', 'Half Face Respirator - Reuseable_Shigematsu_GM 66 S', 'Set', 4, 6],
  ['APD-PG-OPR-C.2.1', 'C - Respiratory Protection', 'Half Face Cartridge - Disposable', 'CIG', 'Amonia', 'Half Face Cartridge - Disposable_CIG_Amonia', 'Pcs', 20, 10],
  ['APD-PG-OPR-C.2.2', 'C - Respiratory Protection', 'Half Face Cartridge - Disposable', 'CIG', 'All Gasses', 'Half Face Cartridge - Disposable_CIG_All Gasses', 'Pcs', 20, 10],
  ['APD-PG-OPR-C.2.3', 'C - Respiratory Protection', 'Half Face Cartridge - Disposable', 'Shigematsu', 'Amonia', 'Half Face Cartridge - Disposable_Shigematsu_Amonia', 'Pcs', 18, 10],
  ['APD-PG-OPR-C.2.4', 'C - Respiratory Protection', 'Half Face Cartridge - Disposable', 'Shigematsu', 'SO/HS', 'Half Face Cartridge - Disposable_Shigematsu_SO/HS', 'Pcs', 18, 10],
  ['APD-PG-OPR-C.2.5', 'C - Respiratory Protection', 'Half Face Cartridge - Disposable', 'Shigematsu', 'AG/HG', 'Half Face Cartridge - Disposable_Shigematsu_AG/HG', 'Pcs', 15, 8],
  ['APD-PG-OPR-C.3.1', 'C - Respiratory Protection', 'Pre Filter - Disposable', 'Blue Eagle', 'White', 'Pre Filter - Disposable_Blue Eagle_White', 'Pcs', 30, 10],
  ['APD-PG-OPR-C.4.1', 'C - Respiratory Protection', 'Medic Respirator - Disposable', 'One Med', 'Blue', 'Medic Respirator - Disposable_One Med_Blue', 'Box', 10, 5],
  ['APD-PG-OPR-C.5.1', 'C - Respiratory Protection', 'General Respirator - Disposable', 'NO BRAND', 'White', 'General Respirator - Disposable_NO BRAND_White', 'Pcs', 40, 15],

  // D - Hearing Protection
  ['APD-PG-OPR-D.1.1', 'D - Hearing Protection', 'Earplug Cordless With Case', 'Gosave', 'Yellow', 'Earplug Cordless With Case_Gosave_Yellow', 'Pasang', 35, 10],

  // E - Hand & Arm Protection
  ['APD-PG-OPR-E.1.1', 'E - Hand & Arm Protection', 'Cotton Glove', 'NO BRAND', 'Grey', 'Cotton Glove_NO BRAND_Grey', 'Pasang', 120, 30],
  ['APD-PG-OPR-E.2.1', 'E - Hand & Arm Protection', 'Fitter Glove', 'NO BRAND', 'Blue', 'Fitter Glove_NO BRAND_Blue', 'Pasang', 40, 15],
  ['APD-PG-OPR-E.3.1', 'E - Hand & Arm Protection', 'Welder Glove Smaw', 'SMAGAV', 'Red', 'Welder Glove Smaw_SMAGAV_Red', 'Pasang', 24, 8],
  ['APD-PG-OPR-E.3.2', 'E - Hand & Arm Protection', 'Welder Glove Combonation', 'NO BRAND', 'White', 'Welder Glove Combonation_NO BRAND_White', 'Pasang', 16, 8],

  // F - Body & Overall Protection
  ['APD-PG-OPR-F.1.1', 'F - Body & Overall Protection', 'Full Body Harness', 'MSA V-FORM', 'Green', 'Full Body Harness_MSA V-FORM_Green', 'Set', 10, 4],
  ['APD-PG-OPR-F.2.1', 'F - Body & Overall Protection', 'Harness Safety Lanyard', 'MSA V-Series Standard Twin', 'Green', 'Harness Safety Lanyard_MSA V-Series Standard Twin_Green', 'Pcs', 10, 4],
  ['APD-PG-OPR-F.3.1', 'F - Body & Overall Protection', 'Full Body Harness + Lanyard', 'Excelent', 'Green', 'Full Body Harness + Lanyard_Excelent_Green', 'Set', 8, 4],
  ['APD-PG-OPR-F.4.1', 'F - Body & Overall Protection', 'Acid Suit', 'Klenguard', 'Yellow', 'Acid Suit_Klenguard_Yellow', 'Set', 8, 5],
  ['APD-PG-OPR-F.5.1', 'F - Body & Overall Protection', 'Hi-Vis Safety Vest', 'Enco', 'Orange', 'Hi-Vis Safety Vest_Enco_Orange', 'Pcs', 25, 10],

  // G - Feet & Leg Protection
  ['APD-PG-OPR-G.1.1', 'G - Feet & Leg Protection', 'Safety Shoes Woman For General Used', 'CHEETAH 4008', 'UK. 36', 'Safety Shoes Woman For General Used_CHEETAH 4008_UK. 36', 'Pasang', 4, 2],
  ['APD-PG-OPR-G.1.2', 'G - Feet & Leg Protection', 'Safety Shoes Woman For General Used', 'CHEETAH 4008', 'UK. 37', 'Safety Shoes Woman For General Used_CHEETAH 4008_UK. 37', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.1.3', 'G - Feet & Leg Protection', 'Safety Shoes Woman For General Used', 'CHEETAH 4008', 'UK. 38', 'Safety Shoes Woman For General Used_CHEETAH 4008_UK. 38', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.1.4', 'G - Feet & Leg Protection', 'Safety Shoes Woman For General Used', 'CHEETAH 4008', 'UK. 39/40', 'Safety Shoes Woman For General Used_CHEETAH 4008_UK. 39/40', 'Pasang', 5, 2],
  ['APD-PG-OPR-G.2.1', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'CHEETAH 7001', 'UK. 39/40', 'Safety Shoes Man For General Used_CHEETAH 7001_UK. 39/40', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.2.2', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'CHEETAH 7001', 'UK. 41', 'Safety Shoes Man For General Used_CHEETAH 7001_UK. 41', 'Pasang', 12, 4],
  ['APD-PG-OPR-G.2.3', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'CHEETAH 7001', 'UK. 42', 'Safety Shoes Man For General Used_CHEETAH 7001_UK. 42', 'Pasang', 14, 4],
  ['APD-PG-OPR-G.2.4', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'CHEETAH 7001', 'UK. 43', 'Safety Shoes Man For General Used_CHEETAH 7001_UK. 43', 'Pasang', 10, 4],
  ['APD-PG-OPR-G.2.5', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'CHEETAH 7001', 'UK. 44/45', 'Safety Shoes Man For General Used_CHEETAH 7001_UK. 44/45', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.2.6', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'CHEETAH 7001', 'UK. 46', 'Safety Shoes Man For General Used_CHEETAH 7001_UK. 46', 'Pasang', 3, 2],
  ['APD-PG-OPR-G.2.7', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'CHEETAH 7001', 'UK. 47', 'Safety Shoes Man For General Used_CHEETAH 7001_UK. 47', 'Pasang', 2, 1],
  ['APD-PG-OPR-G.3.1', 'G - Feet & Leg Protection', 'Safety Shoes Man 6" For General Used', 'CHEETAH 7110H', 'UK. 39/40', 'Safety Shoes Man 6" For General Used_CHEETAH 7110H_UK. 39/40', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.3.2', 'G - Feet & Leg Protection', 'Safety Shoes Man 6" For General Used', 'CHEETAH 7110H', 'UK. 41', 'Safety Shoes Man 6" For General Used_CHEETAH 7110H_UK. 41', 'Pasang', 12, 4],
  ['APD-PG-OPR-G.3.3', 'G - Feet & Leg Protection', 'Safety Shoes Man 6" For General Used', 'CHEETAH 7110H', 'UK. 42', 'Safety Shoes Man 6" For General Used_CHEETAH 7110H_UK. 42', 'Pasang', 14, 4],
  ['APD-PG-OPR-G.3.4', 'G - Feet & Leg Protection', 'Safety Shoes Man 6" For General Used', 'CHEETAH 7110H', 'UK. 43', 'Safety Shoes Man 6" For General Used_CHEETAH 7110H_UK. 43', 'Pasang', 10, 4],
  ['APD-PG-OPR-G.3.5', 'G - Feet & Leg Protection', 'Safety Shoes Man 6" For General Used', 'CHEETAH 7110H', 'UK. 44/45', 'Safety Shoes Man 6" For General Used_CHEETAH 7110H_UK. 44/45', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.3.6', 'G - Feet & Leg Protection', 'Safety Shoes Man 6" For General Used', 'CHEETAH 7110H', 'UK. 46', 'Safety Shoes Man 6" For General Used_CHEETAH 7110H_UK. 46', 'Pasang', 3, 2],
  ['APD-PG-OPR-G.3.7', 'G - Feet & Leg Protection', 'Safety Shoes Man 6" For General Used', 'CHEETAH 7110H', 'UK. 47', 'Safety Shoes Man 6" For General Used_CHEETAH 7110H_UK. 47', 'Pasang', 2, 1],
  ['APD-PG-OPR-G.4.1', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'TRACK RAKTAYOO A001H', 'UK. 39', 'Safety Shoes Man For General Used_TRACK RAKTAYOO A001H_UK. 39', 'Pasang', 5, 2],
  ['APD-PG-OPR-G.4.2', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'TRACK RAKTAYOO A001H', 'UK. 40', 'Safety Shoes Man For General Used_TRACK RAKTAYOO A001H_UK. 40', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.4.3', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'TRACK RAKTAYOO A001H', 'UK. 41', 'Safety Shoes Man For General Used_TRACK RAKTAYOO A001H_UK. 41', 'Pasang', 10, 4],
  ['APD-PG-OPR-G.4.4', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'TRACK RAKTAYOO A001H', 'UK. 42', 'Safety Shoes Man For General Used_TRACK RAKTAYOO A001H_UK. 42', 'Pasang', 10, 4],
  ['APD-PG-OPR-G.4.5', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'TRACK RAKTAYOO A001H', 'UK. 43', 'Safety Shoes Man For General Used_TRACK RAKTAYOO A001H_UK. 43', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.4.6', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'TRACK RAKTAYOO A001H', 'UK. 44', 'Safety Shoes Man For General Used_TRACK RAKTAYOO A001H_UK. 44', 'Pasang', 5, 2],
  ['APD-PG-OPR-G.4.7', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'TRACK RAKTAYOO A001H', 'UK. 45', 'Safety Shoes Man For General Used_TRACK RAKTAYOO A001H_UK. 45', 'Pasang', 3, 2],
  ['APD-PG-OPR-G.4.8', 'G - Feet & Leg Protection', 'Safety Shoes Man For General Used', 'TRACK RAKTAYOO A001H', 'UK. 46', 'Safety Shoes Man For General Used_TRACK RAKTAYOO A001H_UK. 46', 'Pasang', 2, 1],
  ['APD-PG-OPR-G.5.1', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'TOYOBO', 'UK. 39', 'Safety Rubber Boot For Chemical Usage_TOYOBO_UK. 39', 'Pasang', 4, 2],
  ['APD-PG-OPR-G.5.2', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'TOYOBO', 'UK. 40', 'Safety Rubber Boot For Chemical Usage_TOYOBO_UK. 40', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.5.3', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'TOYOBO', 'UK. 41', 'Safety Rubber Boot For Chemical Usage_TOYOBO_UK. 41', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.5.4', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'TOYOBO', 'UK. 42', 'Safety Rubber Boot For Chemical Usage_TOYOBO_UK. 42', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.5.5', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'TOYOBO', 'UK. 43', 'Safety Rubber Boot For Chemical Usage_TOYOBO_UK. 43', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.6.1', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'GOSAVE SPARTA', 'UK. 39', 'Safety Rubber Boot For Chemical Usage_GOSAVE SPARTA_UK. 39', 'Pasang', 12, 6],
  ['APD-PG-OPR-G.6.2', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'GOSAVE SPARTA', 'UK. 40', 'Safety Rubber Boot For Chemical Usage_GOSAVE SPARTA_UK. 40', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.6.3', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'GOSAVE SPARTA', 'UK. 41', 'Safety Rubber Boot For Chemical Usage_GOSAVE SPARTA_UK. 41', 'Pasang', 10, 4],
  ['APD-PG-OPR-G.6.4', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'GOSAVE SPARTA', 'UK. 42', 'Safety Rubber Boot For Chemical Usage_GOSAVE SPARTA_UK. 42', 'Pasang', 10, 4],
  ['APD-PG-OPR-G.6.5', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'GOSAVE SPARTA', 'UK. 43', 'Safety Rubber Boot For Chemical Usage_GOSAVE SPARTA_UK. 43', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.6.6', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'GOSAVE SPARTA', 'UK. 44', 'Safety Rubber Boot For Chemical Usage_GOSAVE SPARTA_UK. 44', 'Pasang', 5, 2],
  ['APD-PG-OPR-G.7.1', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'AP BOOTS S5', 'UK. 39', 'Safety Rubber Boot For Chemical Usage_AP BOOTS S5_UK. 39', 'Pasang', 4, 2],
  ['APD-PG-OPR-G.7.2', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'AP BOOTS S5', 'UK. 40', 'Safety Rubber Boot For Chemical Usage_AP BOOTS S5_UK. 40', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.7.3', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'AP BOOTS S5', 'UK. 41', 'Safety Rubber Boot For Chemical Usage_AP BOOTS S5_UK. 41', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.7.4', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'AP BOOTS S5', 'UK. 42', 'Safety Rubber Boot For Chemical Usage_AP BOOTS S5_UK. 42', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.7.5', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'AP BOOTS S5', 'UK. 43', 'Safety Rubber Boot For Chemical Usage_AP BOOTS S5_UK. 43', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.7.6', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'AP BOOTS S5', 'UK. 44', 'Safety Rubber Boot For Chemical Usage_AP BOOTS S5_UK. 44', 'Pasang', 4, 2],
  ['APD-PG-OPR-G.7.7', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'AP BOOTS S5', 'UK. 45', 'Safety Rubber Boot For Chemical Usage_AP BOOTS S5_UK. 45', 'Pasang', 3, 1],
  ['APD-PG-OPR-G.7.8', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'AP BOOTS S5', 'UK. 46', 'Safety Rubber Boot For Chemical Usage_AP BOOTS S5_UK. 46', 'Pasang', 2, 1],
  ['APD-PG-OPR-G.8.1', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'ENGO', 'UK. 39', 'Safety Rubber Boot For Chemical Usage_ENGO_UK. 39', 'Pasang', 4, 2],
  ['APD-PG-OPR-G.8.2', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'ENGO', 'UK. 40', 'Safety Rubber Boot For Chemical Usage_ENGO_UK. 40', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.8.3', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'ENGO', 'UK. 41', 'Safety Rubber Boot For Chemical Usage_ENGO_UK. 41', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.8.4', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'ENGO', 'UK. 42', 'Safety Rubber Boot For Chemical Usage_ENGO_UK. 42', 'Pasang', 8, 3],
  ['APD-PG-OPR-G.8.5', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'ENGO', 'UK. 43', 'Safety Rubber Boot For Chemical Usage_ENGO_UK. 43', 'Pasang', 6, 2],
  ['APD-PG-OPR-G.8.6', 'G - Feet & Leg Protection', 'Safety Rubber Boot For Chemical Usage', 'ENGO', 'UK. 44', 'Safety Rubber Boot For Chemical Usage_ENGO_UK. 44', 'Pasang', 4, 2],
];

export const OFFICIAL_MASTER_APD: MasterAPD[] = RAW_APD_TUPLES.map(
  ([sku, kategori, deskripsi, merk, ukuranTipeWarna, nameProduct, satuan, stokAwal, stokMin]) => ({
    Kode_APD: sku,
    Nama_Product: nameProduct,
    Merk_Tipe: `${merk} · ${ukuranTipeWarna}`,
    Satuan: satuan,
    Stok_Awal_Migrasi: stokAwal,
    Stok_Minimum_Alert: stokMin,
    Kategori: kategori,
    Deskripsi_APD: deskripsi,
    Ukuran_Tipe_Warna: ukuranTipeWarna,
  })
);
