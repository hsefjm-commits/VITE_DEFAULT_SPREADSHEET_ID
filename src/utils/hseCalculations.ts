import {
  HseDataset,
  MasterOK,
  RekapCutoffRow,
  StatusKedatanganP2B,
  TransaksiKeluar,
  TransaksiMasuk,
} from '../types/hse';

export function formatTimestampId(prefix: 'IN' | 'OUT' | 'CFG' | 'REQ' | 'TRK' | 'DTG'): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const ymd = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const hms = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `${prefix}-${ymd}-${hms}`;
}

export function getMasukOrderedQty(m: TransaksiMasuk): number {
  if (m.Qty_Dipesan !== undefined && m.Qty_Dipesan !== null && !Number.isNaN(Number(m.Qty_Dipesan))) {
    return Math.max(0, Number(m.Qty_Dipesan));
  }
  return Math.max(0, Number(m.Qty_Masuk || 0));
}

export function getMasukArrivedQty(m: TransaksiMasuk): number {
  if (Array.isArray(m.Riwayat_Kedatangan) && m.Riwayat_Kedatangan.length > 0) {
    return m.Riwayat_Kedatangan.reduce((sum, k) => sum + Math.max(0, Number(k.qty_datang || 0)), 0);
  }
  return Math.max(0, Number(m.Qty_Masuk || 0));
}

export function getMasukReadyQty(m: TransaksiMasuk): number {
  if (Array.isArray(m.Riwayat_Kedatangan) && m.Riwayat_Kedatangan.length > 0) {
    return m.Riwayat_Kedatangan.filter((k) => k.lulus_riksama).reduce(
      (sum, k) => sum + Math.max(0, Number(k.qty_datang || 0)),
      0
    );
  }
  return m.Status_Riksama === 'LULUS_RIKSAMA' ? Math.max(0, Number(m.Qty_Masuk || 0)) : 0;
}

export function getMasukKarantinaQty(m: TransaksiMasuk): number {
  if (Array.isArray(m.Riwayat_Kedatangan) && m.Riwayat_Kedatangan.length > 0) {
    return m.Riwayat_Kedatangan.filter((k) => !k.lulus_riksama).reduce(
      (sum, k) => sum + Math.max(0, Number(k.qty_datang || 0)),
      0
    );
  }
  return m.Status_Riksama === 'KARANTINA_BELUM_VERIF' ? Math.max(0, Number(m.Qty_Masuk || 0)) : 0;
}

export function getMasukShortageQty(m: TransaksiMasuk): number {
  return Math.max(0, getMasukOrderedQty(m) - getMasukArrivedQty(m));
}

export function getMasukDeliveryStatus(m: TransaksiMasuk): StatusKedatanganP2B {
  const ordered = getMasukOrderedQty(m);
  const arrived = getMasukArrivedQty(m);
  if (ordered <= 0) return 'LENGKAP';
  if (arrived <= 0) return 'BELUM_DATANG';
  if (arrived < ordered) return 'SAMPAI_SEBAGIAN';
  return 'LENGKAP';
}

function matchesOrgFilter(
  item: { Departemen: string; Unit_Kerja: string; Kode_OK: string },
  dept: string,
  unit: string,
  ok: string
): boolean {
  if (dept !== 'SEMUA' && item.Departemen !== dept) return false;
  if (unit !== 'SEMUA' && item.Unit_Kerja !== unit) return false;
  if (ok !== 'SEMUA' && String(item.Kode_OK) !== String(ok)) return false;
  return true;
}

export function computeRekapCutoff(
  dataset: HseDataset,
  bulan: string, // YYYY-MM
  dept: string,
  unit: string,
  ok: string
): RekapCutoffRow[] {
  const startDate = `${bulan}-01`;
  const [yStr, mStr] = bulan.split('-');
  const lastDay = new Date(Number(yStr), Number(mStr), 0).getDate();
  const endDate = `${bulan}-${String(lastDay).padStart(2, '0')}`;

  return dataset.masterAPD.map((apd) => {
    let masukSebelum = 0;
    let masukBulan = 0;
    let karantinaBulan = 0;

    dataset.masuk
      .filter((m: TransaksiMasuk) => m.Kode_APD === apd.Kode_APD && matchesOrgFilter(m, dept, unit, ok))
      .forEach((m) => {
        if (Array.isArray(m.Riwayat_Kedatangan) && m.Riwayat_Kedatangan.length > 0) {
          m.Riwayat_Kedatangan.forEach((k) => {
            const qty = Math.max(0, Number(k.qty_datang || 0));
            const tgl = k.tanggal || m.Tanggal_Masuk;
            if (k.lulus_riksama) {
              if (tgl < startDate) masukSebelum += qty;
              else if (tgl >= startDate && tgl <= endDate) masukBulan += qty;
            } else if (tgl >= startDate && tgl <= endDate) {
              karantinaBulan += qty;
            }
          });
        } else {
          const qty = Math.max(0, Number(m.Qty_Masuk || 0));
          if (m.Status_Riksama === 'LULUS_RIKSAMA') {
            if (m.Tanggal_Masuk < startDate) masukSebelum += qty;
            else if (m.Tanggal_Masuk >= startDate && m.Tanggal_Masuk <= endDate) masukBulan += qty;
          } else if (m.Tanggal_Masuk >= startDate && m.Tanggal_Masuk <= endDate) {
            karantinaBulan += qty;
          }
        }
      });

    const keluarSebelum = dataset.keluar
      .filter(
        (k: TransaksiKeluar) =>
          k.Jenis_Transaksi !== 'PENARIKAN_LANGSUNG' &&
          k.Kode_APD === apd.Kode_APD &&
          k.Tanggal_Keluar < startDate &&
          matchesOrgFilter(k, dept, unit, ok)
      )
      .reduce((acc, k) => acc + Number(k.Qty_Keluar || 0), 0);

    const stokAwal = Number(apd.Stok_Awal_Migrasi || 0) + masukSebelum - keluarSebelum;

    const keluarBulan = dataset.keluar
      .filter(
        (k: TransaksiKeluar) =>
          k.Jenis_Transaksi !== 'PENARIKAN_LANGSUNG' &&
          k.Kode_APD === apd.Kode_APD &&
          k.Tanggal_Keluar >= startDate &&
          k.Tanggal_Keluar <= endDate &&
          matchesOrgFilter(k, dept, unit, ok)
      )
      .reduce((acc, k) => acc + Number(k.Qty_Keluar || 0), 0);

    const stokAkhir = stokAwal + masukBulan - keluarBulan;
    const minAlert = Number(apd.Stok_Minimum_Alert || 5);

    // Aggregate which Kode OK ordered / supplied this APD (from Transaksi_Masuk)
    const okMap = new Map<
      string,
      { kode_ok: string; unit_kerja: string; qty_masuk: number; no_po: string }
    >();
    dataset.masuk
      .filter((m) => m.Kode_APD === apd.Kode_APD && matchesOrgFilter(m, dept, unit, ok))
      .forEach((m) => {
        const key = String(m.Kode_OK || '').trim();
        if (!key) return;
        const prev = okMap.get(key);
        if (prev) {
          prev.qty_masuk += Number(m.Qty_Masuk || 0);
          if (!prev.no_po && m.No_PO) prev.no_po = m.No_PO;
        } else {
          okMap.set(key, {
            kode_ok: key,
            unit_kerja: m.Unit_Kerja || '',
            qty_masuk: Number(m.Qty_Masuk || 0),
            no_po: m.No_PO || m.No_PP || '',
          });
        }
      });

    // Also collect Kode OKs that map this APD in Master_OK HIRADC
    const hiradcOkList = dataset.masterOK
      .filter((o) =>
        o.Mapping_Kode_APD_HIRADC.split(',')
          .map((s) => s.trim().toUpperCase())
          .includes(apd.Kode_APD.trim().toUpperCase())
      )
      .map((o) => String(o.Kode_OK));

    return {
      kode_apd: apd.Kode_APD,
      nama_product: apd.Nama_Product,
      merk_tipe: apd.Merk_Tipe,
      satuan: apd.Satuan || 'Unit',
      stok_awal: stokAwal,
      masuk_1_31: masukBulan,
      keluar_1_31: keluarBulan,
      stok_akhir: stokAkhir,
      karantina_riksama: karantinaBulan,
      stok_minimum: minAlert,
      status: stokAkhir <= minAlert ? 'CRITICAL LOW' : 'AMAN',
      order_ok_list: Array.from(okMap.values()),
      hiradc_ok_list: hiradcOkList,
    };
  });
}

/** Resolve annual quota priority: KODE_APD > KODE_OK > UNIT_KERJA > GLOBAL (default 1) */
export function resolveAnnualQuota(
  dataset: HseDataset,
  tahun: number,
  kodeApd: string,
  kodeOk: string,
  unitKerja: string
): { kuota: number; source: string } {
  const byYear = dataset.kuotaConfig.filter((c) => Number(c.Tahun) === Number(tahun));

  const byApd = byYear.find(
    (c) => c.Scope === 'KODE_APD' && c.Scope_ID.toUpperCase() === kodeApd.toUpperCase()
  );
  if (byApd) return { kuota: byApd.Kuota_Per_Tahun, source: `KODE_APD (${kodeApd})` };

  const byOk = byYear.find(
    (c) => c.Scope === 'KODE_OK' && String(c.Scope_ID) === String(kodeOk)
  );
  if (byOk) return { kuota: byOk.Kuota_Per_Tahun, source: `KODE_OK (${kodeOk})` };

  const byUnit = byYear.find(
    (c) => c.Scope === 'UNIT_KERJA' && c.Scope_ID.toLowerCase() === unitKerja.toLowerCase()
  );
  if (byUnit) return { kuota: byUnit.Kuota_Per_Tahun, source: `UNIT_KERJA (${unitKerja})` };

  const byGlobal = byYear.find((c) => c.Scope === 'GLOBAL');
  if (byGlobal) return { kuota: byGlobal.Kuota_Per_Tahun, source: 'GLOBAL' };

  return { kuota: 1, source: 'DEFAULT (1x/Tahun)' };
}

/** Count how many TUKAR_RUTIN redemptions a worker already used for an APD in a given year */
export function countUsedRoutineQuota(
  dataset: HseDataset,
  nik: string,
  kodeApd: string,
  tahun: number
): number {
  return dataset.keluar
    .filter(
      (k) =>
        String(k.NIK) === String(nik) &&
        k.Kode_APD === kodeApd &&
        k.Jenis_Transaksi === 'TUKAR_RUTIN' &&
        k.Tanggal_Keluar.startsWith(String(tahun))
    )
    .reduce((sum, k) => sum + Number(k.Qty_Keluar || 1), 0);
}

/** Check if APD is mapped in unit HIRADC matrix */
export function isApdInHiradc(masterOK: MasterOK[], kodeOk: string, kodeApd: string): boolean {
  const okRow = masterOK.find((o) => String(o.Kode_OK) === String(kodeOk));
  if (!okRow || !okRow.Mapping_Kode_APD_HIRADC.trim()) return true;
  const list = okRow.Mapping_Kode_APD_HIRADC.split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  return list.includes(kodeApd.trim().toUpperCase());
}
