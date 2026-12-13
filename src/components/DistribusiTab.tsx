import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  History,
  IdCard,
  PackageCheck,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  HseDataset,
  JenisTransaksiKeluar,
  MasterAPD,
  MasterPekerja,
  RekapCutoffRow,
  StatusApdLama,
} from '../types/hse';
import {
  countUsedRoutineQuota,
  getMasukReadyQty,
  isApdInHiradc,
  resolveAnnualQuota,
} from '../utils/hseCalculations';
import { SearchableOption, SearchableSelect } from './SearchableSelect';

export interface DistribusiSubmitInput {
  pekerja: MasterPekerja;
  tanggal_keluar: string;
  kode_apd: string;
  qty_keluar: number;
  jenis_transaksi: JenisTransaksiKeluar;
  status_apd_lama: StatusApdLama;
  override_hiradc: string;
  sisa_kuota: number;
  fileFotoLama: File | null;
  fileFotoTerima: File | null;
}

interface DistribusiTabProps {
  dataset: HseDataset;
  rekapRows: RekapCutoffRow[];
  isConnectedDrive: boolean;
  isSubmitting: boolean;
  onSubmitKeluar: (input: DistribusiSubmitInput, onReset: () => void) => void;
  onAddMasterPekerja?: (pekerja: MasterPekerja, onReset: () => void) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface WorkerEntitlementItem {
  kode_apd: string;
  apd: MasterAPD | null;
  isEntitled: boolean;
  sourceLabel: 'Hak Khusus' | 'Matriks HIRADC OK' | 'Riwayat Diterima';
  totalReceivedQty: number;
  receivedCount: number;
  exchangeCountThisYear: number;
  totalExchangeCountAllTime: number;
  lastReceivedDate: string | null;
  lastReceivedYear: number | null;
  lastJenis: JenisTransaksiKeluar | null;
  quotaLimit: number;
  quotaUsed: number;
  quotaRemaining: number;
  stokReady: number;
  exchangeStatus: 'WAJIB_TUKAR' | 'SIAP_TUKAR' | 'BELUM_DITERIMA' | 'KUOTA_HABIS';
  exchangeReason: string;
}

const JENIS_LABEL: Record<JenisTransaksiKeluar, string> = {
  BARU: 'Penerimaan Baru',
  TUKAR_RUTIN: 'Tukar Rutin',
  RUSAK: 'Penggantian Rusak',
  PENARIKAN_LANGSUNG: 'Penarikan Langsung',
};

const STATUS_LAMA_LABEL: Record<StatusApdLama, string> = {
  TIDAK_BERLAKU: 'Tidak Berlaku',
  DITARIK_DIMUSNAHKAN: 'Ditarik & Dimusnahkan',
  DITARIK_KARANTINA: 'Ditarik & Dikarantina',
  HILANG_TERCATAT: 'Hilang (Berita Acara)',
};

function normalizeLookupToken(val?: string): string {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[\s.-]/g, '');
}

function parseCodeList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const DistribusiTab: React.FC<DistribusiTabProps> = ({
  dataset,
  rekapRows,
  isConnectedDrive,
  isSubmitting,
  onSubmitKeluar,
  onAddMasterPekerja,
  onNotify,
}) => {
  const activeMasterAPD = useMemo(
    () => dataset.masterAPD.filter((a) => a.Status !== 'USANG'),
    [dataset.masterAPD]
  );
  const activeMasterOK = useMemo(
    () => dataset.masterOK.filter((o) => o.Status !== 'USANG'),
    [dataset.masterOK]
  );

  const today = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getFullYear();

  // Badge / NIK KTP lookup state
  const [lookupInput, setLookupInput] = useState('');
  const [selectedPekerja, setSelectedPekerja] = useState<MasterPekerja | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Quick-register worker modal/drawer state
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [qaBadge, setQaBadge] = useState('');
  const [qaNikKtp, setQaNikKtp] = useState('');
  const [qaNik, setQaNik] = useState('');
  const [qaNama, setQaNama] = useState('');
  const [qaJabatan, setQaJabatan] = useState('');
  const [qaKodeOk, setQaKodeOk] = useState(activeMasterOK[0]?.Kode_OK || '');

  // Transaction form state
  const formSectionRef = useRef<HTMLDivElement | null>(null);
  const [tanggal, setTanggal] = useState(today);
  const [kodeAPD, setKodeAPD] = useState(
    activeMasterAPD[0]?.Kode_APD || dataset.masterAPD[0]?.Kode_APD || ''
  );
  const [qty, setQty] = useState(1);
  const [jenis, setJenis] = useState<JenisTransaksiKeluar>('TUKAR_RUTIN');
  const [statusLama, setStatusLama] = useState<StatusApdLama>('DITARIK_DIMUSNAHKAN');
  const [overrideHiradc, setOverrideHiradc] = useState('');
  const [fileFotoLama, setFileFotoLama] = useState<File | null>(null);
  const [fileFotoTerima, setFileFotoTerima] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  // All-worker exchange summary filters
  const [recapSearch, setRecapSearch] = useState('');
  const [recapYear, setRecapYear] = useState<string>('ALL');
  const [recapType, setRecapType] = useState<'ALL' | 'TUKAR' | 'BARU'>('ALL');

  const apdMap = useMemo(
    () => new Map(dataset.masterAPD.map((a) => [a.Kode_APD.toUpperCase(), a])),
    [dataset.masterAPD]
  );

  const okMap = useMemo(
    () => new Map(dataset.masterOK.map((o) => [String(o.Kode_OK), o])),
    [dataset.masterOK]
  );

  const pekerjaMap = useMemo(
    () => new Map(dataset.pekerja.map((p) => [String(p.NIK), p])),
    [dataset.pekerja]
  );

  // Live stock ready map across all Masuk & Keluar so ready balance is always real-time
  const liveStockMap = useMemo(() => {
    const masukMap = new Map<string, number>();
    dataset.masuk.forEach((m) => {
      const readyQty = getMasukReadyQty(m);
      if (readyQty > 0) {
        masukMap.set(m.Kode_APD, (masukMap.get(m.Kode_APD) || 0) + readyQty);
      }
    });
    const keluarMap = new Map<string, number>();
    dataset.keluar.forEach((k) => {
      if (k.Jenis_Transaksi !== 'PENARIKAN_LANGSUNG') {
        keluarMap.set(k.Kode_APD, (keluarMap.get(k.Kode_APD) || 0) + Number(k.Qty_Keluar || 0));
      }
    });
    const result = new Map<string, number>();
    dataset.masterAPD.forEach((a) => {
      const bal = Math.max(
        0,
        Number(a.Stok_Awal_Migrasi || 0) +
          (masukMap.get(a.Kode_APD) || 0) -
          (keluarMap.get(a.Kode_APD) || 0)
      );
      result.set(a.Kode_APD, bal);
    });
    return result;
  }, [dataset.masterAPD, dataset.masuk, dataset.keluar]);

  useEffect(() => {
    if (
      activeMasterAPD.length > 0 &&
      (!kodeAPD || !activeMasterAPD.some((a) => a.Kode_APD === kodeAPD))
    ) {
      setKodeAPD(activeMasterAPD[0].Kode_APD);
    }
  }, [activeMasterAPD, kodeAPD]);

  // Keep selectedPekerja synced if dataset.pekerja is updated
  useEffect(() => {
    if (!selectedPekerja) return;
    const latest = dataset.pekerja.find((p) => String(p.NIK) === String(selectedPekerja.NIK));
    if (latest && latest !== selectedPekerja) {
      setSelectedPekerja(latest);
    }
  }, [dataset.pekerja, selectedPekerja]);

  const matchedSuggestions = useMemo(() => {
    const q = lookupInput.trim().toLowerCase();
    const qNorm = normalizeLookupToken(lookupInput);
    if (!q) return dataset.pekerja.slice(0, 8);
    return dataset.pekerja
      .filter((p) => {
        const badgeNorm = normalizeLookupToken(p.No_Badge);
        const ktpNorm = normalizeLookupToken(p.NIK_KTP);
        const nikNorm = normalizeLookupToken(p.NIK);
        return (
          (qNorm && (badgeNorm.includes(qNorm) || ktpNorm.includes(qNorm) || nikNorm.includes(qNorm))) ||
          p.Nama_Pekerja.toLowerCase().includes(q) ||
          (p.Jabatan || '').toLowerCase().includes(q) ||
          p.Departemen.toLowerCase().includes(q) ||
          p.Unit_Kerja.toLowerCase().includes(q) ||
          String(p.Kode_OK).toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [dataset.pekerja, lookupInput]);

  const selectWorker = (worker: MasterPekerja) => {
    setSelectedPekerja(worker);
    setLookupInput(worker.No_Badge || worker.NIK_KTP || worker.NIK);
    setShowSuggestions(false);
  };

  const handleLookupWorker = () => {
    const raw = lookupInput.trim();
    if (!raw) {
      onNotify('error', 'Masukkan Nomor Badge, Nomor NIK KTP, atau nama pekerja terlebih dahulu.');
      return;
    }
    const norm = normalizeLookupToken(raw);
    const exact = dataset.pekerja.find(
      (p) =>
        normalizeLookupToken(p.No_Badge) === norm ||
        normalizeLookupToken(p.NIK_KTP) === norm ||
        normalizeLookupToken(p.NIK) === norm
    );
    const found = exact || matchedSuggestions[0];
    if (!found) {
      setSelectedPekerja(null);
      onNotify(
        'error',
        `Nomor Badge / NIK KTP "${raw}" tidak ditemukan di data pekerja. Gunakan tombol "Daftarkan Pekerja Baru" untuk menambahkan.`
      );
      return;
    }
    selectWorker(found);
  };

  const tahunTransaksi = Number(tanggal.slice(0, 4)) || currentYear;

  const unitOkRecord = useMemo(() => {
    if (!selectedPekerja) return null;
    return okMap.get(String(selectedPekerja.Kode_OK)) || null;
  }, [okMap, selectedPekerja]);

  const workerHistory = useMemo(() => {
    if (!selectedPekerja) return [];
    return dataset.keluar
      .filter((k) => String(k.NIK) === String(selectedPekerja.NIK))
      .slice()
      .sort((a, b) => String(b.Tanggal_Keluar).localeCompare(String(a.Tanggal_Keluar)));
  }, [dataset.keluar, selectedPekerja]);

  // Build complete APD Entitlement & Exchange Status matrix for the selected worker
  const workerEntitlements = useMemo<WorkerEntitlementItem[]>(() => {
    if (!selectedPekerja) return [];

    const customCodes = parseCodeList(selectedPekerja.Hak_APD);
    const hiradcCodes = parseCodeList(unitOkRecord?.Mapping_Kode_APD_HIRADC);
    const receivedCodes = Array.from(
      new Set(
        workerHistory
          .filter((h) => h.Jenis_Transaksi !== 'PENARIKAN_LANGSUNG')
          .map((h) => h.Kode_APD)
      )
    );

    const codeSourceMap = new Map<string, WorkerEntitlementItem['sourceLabel']>();
    customCodes.forEach((c) => codeSourceMap.set(c.toUpperCase(), 'Hak Khusus'));
    hiradcCodes.forEach((c) => {
      if (!codeSourceMap.has(c.toUpperCase())) {
        codeSourceMap.set(c.toUpperCase(), 'Matriks HIRADC OK');
      }
    });
    receivedCodes.forEach((c) => {
      if (!codeSourceMap.has(c.toUpperCase())) {
        codeSourceMap.set(c.toUpperCase(), 'Riwayat Diterima');
      }
    });

    const allCodes = Array.from(codeSourceMap.entries());

    return allCodes.map(([upperCode, sourceLabel]) => {
      const apd = apdMap.get(upperCode) || null;
      const canonicalCode = apd?.Kode_APD || upperCode;

      const txsForApd = workerHistory.filter(
        (h) =>
          h.Jenis_Transaksi !== 'PENARIKAN_LANGSUNG' &&
          h.Kode_APD.toUpperCase() === upperCode
      );

      const totalReceivedQty = txsForApd.reduce((sum, t) => sum + Number(t.Qty_Keluar || 0), 0);
      const receivedCount = txsForApd.length;
      const exchangeTxs = txsForApd.filter(
        (t) => t.Jenis_Transaksi === 'TUKAR_RUTIN' || t.Jenis_Transaksi === 'RUSAK'
      );
      const exchangeCountThisYear = exchangeTxs.filter((t) =>
        String(t.Tanggal_Keluar || '').startsWith(String(tahunTransaksi))
      ).length;
      const totalExchangeCountAllTime = exchangeTxs.length;

      const latestTx = txsForApd[0] || null; // workerHistory is sorted descending
      const lastReceivedDate = latestTx?.Tanggal_Keluar || null;
      const lastReceivedYear = lastReceivedDate ? Number(lastReceivedDate.slice(0, 4)) : null;

      const resolvedQuota = resolveAnnualQuota(
        dataset,
        tahunTransaksi,
        canonicalCode,
        selectedPekerja.Kode_OK,
        selectedPekerja.Unit_Kerja
      );
      const quotaUsed = countUsedRoutineQuota(
        dataset,
        selectedPekerja.NIK,
        canonicalCode,
        tahunTransaksi
      );
      const quotaRemaining = Math.max(0, resolvedQuota.kuota - quotaUsed);

      const stokReady =
        liveStockMap.get(canonicalCode) ??
        rekapRows.find((r) => r.kode_apd === canonicalCode)?.stok_akhir ??
        0;

      // Determine whether this APD must be exchanged, is ready for exchange, not yet issued, or quota exhausted
      let exchangeStatus: WorkerEntitlementItem['exchangeStatus'];
      let exchangeReason: string;

      if (receivedCount === 0) {
        exchangeStatus = 'BELUM_DITERIMA';
        exchangeReason = 'Menjadi hak pekerja namun belum pernah diterima';
      } else if (
        lastReceivedYear !== null &&
        lastReceivedYear < tahunTransaksi &&
        quotaRemaining > 0
      ) {
        exchangeStatus = 'WAJIB_TUKAR';
        exchangeReason = `Diterima tahun ${lastReceivedYear} · Periode tukar ${tahunTransaksi} tersedia (${quotaRemaining}x)`;
      } else if (quotaRemaining > 0) {
        exchangeStatus = 'SIAP_TUKAR';
        exchangeReason = `Sudah diterima · Sisa kuota tukar ${tahunTransaksi}: ${quotaRemaining}/${resolvedQuota.kuota}x`;
      } else {
        exchangeStatus = 'KUOTA_HABIS';
        exchangeReason = `Kuota tukar rutin ${tahunTransaksi} sudah terpakai (${quotaUsed}/${resolvedQuota.kuota}x)`;
      }

      return {
        kode_apd: canonicalCode,
        apd,
        isEntitled: sourceLabel !== 'Riwayat Diterima',
        sourceLabel,
        totalReceivedQty,
        receivedCount,
        exchangeCountThisYear,
        totalExchangeCountAllTime,
        lastReceivedDate,
        lastReceivedYear,
        lastJenis: latestTx?.Jenis_Transaksi || null,
        quotaLimit: resolvedQuota.kuota,
        quotaUsed,
        quotaRemaining,
        stokReady,
        exchangeStatus,
        exchangeReason,
      };
    });
  }, [selectedPekerja, unitOkRecord, workerHistory, apdMap, dataset, tahunTransaksi, liveStockMap, rekapRows]);

  const itemsMustExchange = useMemo(
    () =>
      workerEntitlements.filter(
        (i) => i.exchangeStatus === 'WAJIB_TUKAR' || i.exchangeStatus === 'SIAP_TUKAR'
      ),
    [workerEntitlements]
  );

  const itemsReceived = useMemo(
    () => workerEntitlements.filter((i) => i.receivedCount > 0),
    [workerEntitlements]
  );

  const itemsNotYetReceived = useMemo(
    () => workerEntitlements.filter((i) => i.receivedCount === 0),
    [workerEntitlements]
  );

  const prefillTransaction = (
    targetKodeApd: string,
    targetJenis: JenisTransaksiKeluar,
    targetStatusLama: StatusApdLama
  ) => {
    setKodeAPD(targetKodeApd);
    setJenis(targetJenis);
    setStatusLama(targetStatusLama);
    setQty(1);
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const quotaInfo = useMemo(() => {
    if (!selectedPekerja || !kodeAPD) return null;
    const resolved = resolveAnnualQuota(
      dataset,
      tahunTransaksi,
      kodeAPD,
      selectedPekerja.Kode_OK,
      selectedPekerja.Unit_Kerja
    );
    const used = countUsedRoutineQuota(dataset, selectedPekerja.NIK, kodeAPD, tahunTransaksi);
    return {
      limit: resolved.kuota,
      source: resolved.source,
      used,
      remaining: Math.max(0, resolved.kuota - used),
    };
  }, [dataset, selectedPekerja, kodeAPD, tahunTransaksi]);

  const hiradcCompliant = useMemo(() => {
    if (!selectedPekerja || !kodeAPD) return true;
    const customList = parseCodeList(selectedPekerja.Hak_APD).map((c) => c.toUpperCase());
    if (customList.includes(kodeAPD.trim().toUpperCase())) return true;
    return isApdInHiradc(dataset.masterOK, selectedPekerja.Kode_OK, kodeAPD);
  }, [dataset.masterOK, selectedPekerja, kodeAPD]);

  const selectedApdStock = useMemo(() => {
    if (!kodeAPD) return null;
    return liveStockMap.get(kodeAPD) ?? null;
  }, [liveStockMap, kodeAPD]);

  const resetForm = () => {
    setQty(1);
    setOverrideHiradc('');
    setFileFotoLama(null);
    setFileFotoTerima(null);
    setFileInputKey((k) => k + 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPekerja) {
      onNotify('error', 'Panggil pekerja dengan Nomor Badge atau NIK KTP terlebih dahulu.');
      return;
    }

    if ((jenis === 'TUKAR_RUTIN' || jenis === 'RUSAK') && statusLama === 'TIDAK_BERLAKU') {
      onNotify(
        'error',
        'Kriteria SMK3 6.1.8: Untuk Tukar Rutin atau Penggantian Rusak, wajib memilih Status APD Lama.'
      );
      return;
    }

    if (!hiradcCompliant && !overrideHiradc.trim()) {
      onNotify(
        'error',
        'APD di luar matriks HIRADC unit pekerja. Isi Catatan Override HIRADC terlebih dahulu.'
      );
      return;
    }

    if (selectedApdStock !== null && qty > selectedApdStock) {
      onNotify(
        'error',
        `Stok ready ${kodeAPD} saat ini (${selectedApdStock}) tidak mencukupi permintaan (${qty}).`
      );
      return;
    }

    let sisaKuota = quotaInfo ? quotaInfo.remaining : 0;
    if (jenis === 'TUKAR_RUTIN' && quotaInfo) {
      if (qty > quotaInfo.remaining) {
        onNotify(
          'error',
          `Kuota Tukar Rutin ${tahunTransaksi} tidak mencukupi (batas ${quotaInfo.limit}x/tahun, terpakai ${quotaInfo.used}x, sisa ${quotaInfo.remaining}x). Gunakan Penggantian Rusak jika insiden.`
        );
        return;
      }
      sisaKuota = Math.max(0, quotaInfo.remaining - qty);
    }

    onSubmitKeluar(
      {
        pekerja: selectedPekerja,
        tanggal_keluar: tanggal,
        kode_apd: kodeAPD,
        qty_keluar: Number(qty),
        jenis_transaksi: jenis,
        status_apd_lama: statusLama,
        override_hiradc: overrideHiradc.trim(),
        sisa_kuota: sisaKuota,
        fileFotoLama,
        fileFotoTerima,
      },
      resetForm
    );
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddMasterPekerja) return;
    const okRow = okMap.get(String(qaKodeOk));
    const cleanNik = qaNik.trim() || qaBadge.trim() || qaNikKtp.trim();
    if (!cleanNik || !qaNama.trim()) return;
    const newWorker: MasterPekerja = {
      NIK: cleanNik,
      No_Badge: qaBadge.trim(),
      NIK_KTP: qaNikKtp.trim(),
      Nama_Pekerja: qaNama.trim(),
      Jabatan: qaJabatan.trim(),
      Departemen: okRow?.Departemen || '',
      Unit_Kerja: okRow?.Unit_Kerja || '',
      Kode_OK: qaKodeOk,
      Hak_APD: '',
    };
    onAddMasterPekerja(newWorker, () => {
      setShowQuickAdd(false);
      setQaBadge('');
      setQaNikKtp('');
      setQaNik('');
      setQaNama('');
      setQaJabatan('');
      selectWorker(newWorker);
    });
  };

  // All-worker APD Exchange & Distribution Recap grouped by (NIK + Kode_APD + Tahun)
  const availableRecapYears = useMemo(() => {
    const years = new Set<string>([String(currentYear)]);
    dataset.keluar.forEach((k) => {
      if (k.Jenis_Transaksi === 'PENARIKAN_LANGSUNG') return;
      const y = String(k.Tanggal_Keluar || '').slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [dataset.keluar, currentYear]);

  const allWorkerExchangeRecap = useMemo(() => {
    interface RecapRow {
      key: string;
      nik: string;
      noBadge: string;
      nikKtp: string;
      namaPekerja: string;
      jabatan: string;
      departemen: string;
      unitKerja: string;
      kodeOk: string;
      kodeApd: string;
      apdNama: string;
      apdSpec: string;
      satuan: string;
      tahun: string;
      jumlahTukar: number;
      jumlahBaru: number;
      totalTransaksi: number;
      totalQty: number;
      tanggalTerakhir: string;
      jenisTerakhir: JenisTransaksiKeluar;
    }

    const grouped = new Map<string, RecapRow>();

    dataset.keluar.forEach((k) => {
      if (k.Jenis_Transaksi === 'PENARIKAN_LANGSUNG') return;
      const tahun = String(k.Tanggal_Keluar || '').slice(0, 4) || String(currentYear);
      if (recapYear !== 'ALL' && tahun !== recapYear) return;
      if (recapType === 'TUKAR' && k.Jenis_Transaksi !== 'TUKAR_RUTIN' && k.Jenis_Transaksi !== 'RUSAK') {
        return;
      }
      if (recapType === 'BARU' && k.Jenis_Transaksi !== 'BARU') return;

      const worker = pekerjaMap.get(String(k.NIK));
      const apd = apdMap.get(k.Kode_APD.toUpperCase());
      const key = `${k.NIK}__${k.Kode_APD.toUpperCase()}__${tahun}`;
      const existing = grouped.get(key);
      const isExchange = k.Jenis_Transaksi === 'TUKAR_RUTIN' || k.Jenis_Transaksi === 'RUSAK';

      if (existing) {
        existing.jumlahTukar += isExchange ? 1 : 0;
        existing.jumlahBaru += k.Jenis_Transaksi === 'BARU' ? 1 : 0;
        existing.totalTransaksi += 1;
        existing.totalQty += Number(k.Qty_Keluar || 0);
        if (String(k.Tanggal_Keluar) >= existing.tanggalTerakhir) {
          existing.tanggalTerakhir = k.Tanggal_Keluar;
          existing.jenisTerakhir = k.Jenis_Transaksi;
        }
      } else {
        grouped.set(key, {
          key,
          nik: k.NIK,
          noBadge: worker?.No_Badge || '',
          nikKtp: worker?.NIK_KTP || '',
          namaPekerja: worker?.Nama_Pekerja || k.Nama_Pekerja,
          jabatan: worker?.Jabatan || '—',
          departemen: worker?.Departemen || k.Departemen,
          unitKerja: worker?.Unit_Kerja || k.Unit_Kerja,
          kodeOk: worker?.Kode_OK || k.Kode_OK,
          kodeApd: k.Kode_APD,
          apdNama: apd?.Nama_Product || k.Kode_APD,
          apdSpec: [apd?.Merk_Tipe, apd?.Ukuran_Tipe_Warna].filter(Boolean).join(' · '),
          satuan: apd?.Satuan || 'Unit',
          tahun,
          jumlahTukar: isExchange ? 1 : 0,
          jumlahBaru: k.Jenis_Transaksi === 'BARU' ? 1 : 0,
          totalTransaksi: 1,
          totalQty: Number(k.Qty_Keluar || 0),
          tanggalTerakhir: k.Tanggal_Keluar,
          jenisTerakhir: k.Jenis_Transaksi,
        });
      }
    });

    const q = recapSearch.trim().toLowerCase();
    return Array.from(grouped.values())
      .filter((row) => {
        if (!q) return true;
        return `${row.namaPekerja} ${row.nik} ${row.noBadge} ${row.nikKtp} ${row.jabatan} ${row.departemen} ${row.unitKerja} ${row.kodeOk} ${row.kodeApd} ${row.apdNama} ${row.apdSpec} ${row.tahun}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.tanggalTerakhir.localeCompare(a.tanggalTerakhir));
  }, [dataset.keluar, pekerjaMap, apdMap, recapYear, recapType, recapSearch, currentYear]);

  const okSelectOptions = useMemo<SearchableOption[]>(
    () =>
      activeMasterOK.map((o) => ({
        value: o.Kode_OK,
        code: `OK ${o.Kode_OK}`,
        label: o.Unit_Kerja,
        sublabel: [o.Nama_Pekerjaan, o.Area_Kerja].filter(Boolean).join(' · '),
        searchText: `${o.Kode_OK} ${o.Unit_Kerja} ${o.Departemen} ${o.Nama_Pekerjaan || ''}`,
      })),
    [activeMasterOK]
  );

  return (
    <div className="space-y-6">
      {/* Section 1: Panggilan Pekerja via Nomor Badge / NIK KTP */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#0B1F30]">
              <IdCard className="h-4 w-4 text-[#087E8B]" />
              <h2 className="font-display text-base font-bold">
                Panggil Pekerja — Nomor Badge atau Nomor NIK KTP
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Ketik atau scan Nomor Badge / NIK KTP untuk menampilkan nama, departemen, jabatan,
              Kode OK, daftar APD hak pekerja, serta APD yang harus ditukar.
            </p>
          </div>

          {onAddMasterPekerja && (
            <button
              type="button"
              onClick={() => setShowQuickAdd((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#087E8B]/40 bg-[#087E8B]/5 px-3.5 py-2 text-xs font-semibold text-[#087E8B] transition-colors hover:bg-[#087E8B] hover:text-white whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {showQuickAdd ? 'Tutup Form Pekerja' : 'Daftarkan Pekerja Baru'}
            </button>
          )}
        </div>

        {/* Lookup Input Bar */}
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-start">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={lookupInput}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setLookupInput(e.target.value);
                setShowSuggestions(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleLookupWorker();
                } else if (e.key === 'Escape') {
                  setShowSuggestions(false);
                }
              }}
              placeholder="Ketik No. Badge, NIK KTP (16 digit), NIK, atau Nama Pekerja..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-9 font-mono text-sm text-slate-900 focus:border-[#087E8B] focus:outline-none"
            />
            {lookupInput && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => {
                  setLookupInput('');
                  setSelectedPekerja(null);
                  setShowSuggestions(false);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Instant Worker Suggestion Dropdown */}
            {showSuggestions && matchedSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 z-20 mt-1.5 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-500">
                  <span>Pilih Pekerja Terdaftar ({matchedSuggestions.length})</span>
                  <button
                    type="button"
                    onClick={() => setShowSuggestions(false)}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    Tutup
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {matchedSuggestions.map((p) => (
                    <button
                      key={p.NIK}
                      type="button"
                      onClick={() => selectWorker(p)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">
                          {p.Nama_Pekerja}{' '}
                          {p.Jabatan && (
                            <span className="font-normal text-slate-500">· {p.Jabatan}</span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                          <span className="font-mono font-semibold text-[#087E8B]">
                            Badge: {p.No_Badge || p.NIK}
                          </span>
                          {p.NIK_KTP && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">KTP: {p.NIK_KTP}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{p.Departemen}</span>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-[#0B1F30] whitespace-nowrap">
                        OK {p.Kode_OK}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLookupWorker}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B1F30] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#133550] whitespace-nowrap"
          >
            <Search className="h-3.5 w-3.5" />
            Panggil Pekerja
          </button>
        </div>

        {/* Quick Worker Shortcuts (Only populated once worker data is updated) */}
        {dataset.pekerja.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
            <span className="font-medium text-slate-600">Panggil Cepat:</span>
            {dataset.pekerja.slice(0, 6).map((p) => {
              const isSelected = selectedPekerja?.NIK === p.NIK;
              return (
                <button
                  key={p.NIK}
                  type="button"
                  onClick={() => selectWorker(p)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'border-[#087E8B] bg-[#087E8B] font-semibold text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#087E8B] hover:text-[#087E8B]'
                  }`}
                >
                  <span className="font-mono">{p.No_Badge || p.NIK}</span>
                  <span aria-hidden="true">·</span>
                  <span>{p.Nama_Pekerja}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Inline Quick-Register Worker Form */}
        {showQuickAdd && onAddMasterPekerja && (
          <form
            onSubmit={handleQuickAddSubmit}
            className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 md:grid-cols-12"
          >
            <div className="md:col-span-12 text-xs font-semibold text-slate-800">
              Daftarkan Pekerja Baru (Langsung Tersedia untuk Penukaran APD)
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700">
                No. Badge <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={qaBadge}
                onChange={(e) => setQaBadge(e.target.value)}
                placeholder="T.20601"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-700">
                NIK KTP (16 Digit)
              </label>
              <input
                type="text"
                value={qaNikKtp}
                onChange={(e) => setQaNikKtp(e.target.value)}
                placeholder="352516..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700">NIK Karyawan</label>
              <input
                type="text"
                value={qaNik}
                onChange={(e) => setQaNik(e.target.value)}
                placeholder="100601"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-700">
                Nama Lengkap <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={qaNama}
                onChange={(e) => setQaNama(e.target.value)}
                placeholder="Nama pekerja"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700">Jabatan</label>
              <input
                type="text"
                value={qaJabatan}
                onChange={(e) => setQaJabatan(e.target.value)}
                placeholder="Operator / Teknisi"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>
            <div className="md:col-span-9">
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Kode OK & Unit Kerja <span className="text-red-500">*</span>
              </label>
              <SearchableSelect
                value={qaKodeOk}
                options={okSelectOptions}
                onChange={setQaKodeOk}
                placeholder="Pilih Kode OK..."
                searchPlaceholder="Cari Kode OK atau Unit Kerja..."
                ariaLabel="Pilih Kode OK pekerja baru"
              />
            </div>
            <div className="flex items-end md:col-span-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#087E8B] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Simpan & Panggil
              </button>
            </div>
          </form>
        )}

        {/* Active Worker Identity Card (Shown Immediately After Badge / NIK KTP Lookup) */}
        {selectedPekerja && (
          <div className="mt-5 rounded-xl bg-[#0B1F30] p-5 text-white">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <BadgeCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span className="font-mono font-semibold text-emerald-300">
                    Badge: {selectedPekerja.No_Badge || selectedPekerja.NIK}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">
                    NIK KTP: {selectedPekerja.NIK_KTP || 'Belum diisi'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-400">NIK: {selectedPekerja.NIK}</span>
                </div>

                <h3 className="font-display text-xl font-bold tracking-tight text-white">
                  {selectedPekerja.Nama_Pekerja}
                </h3>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-[#FFB400]" />
                    <span className="text-slate-400">Jabatan:</span>
                    <strong className="text-white">
                      {selectedPekerja.Jabatan || 'Tenaga Operasional'}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-[#FFB400]" />
                    <span className="text-slate-400">Departemen:</span>
                    <strong className="text-white">{selectedPekerja.Departemen || '—'}</strong>
                  </span>
                  <span className="text-slate-300">
                    Unit: <strong className="text-white">{selectedPekerja.Unit_Kerja}</strong>
                  </span>
                  <span className="font-mono font-semibold text-[#FFB400]">
                    Kode OK {selectedPekerja.Kode_OK}
                  </span>
                </div>

                {unitOkRecord && (
                  <div className="text-[11px] text-slate-400">
                    {unitOkRecord.Nama_Pekerjaan ? `Pekerjaan: ${unitOkRecord.Nama_Pekerjaan}` : ''}
                    {unitOkRecord.Area_Kerja ? ` · Area: ${unitOkRecord.Area_Kerja}` : ''}
                    {unitOkRecord.PIC_Pengawas ? ` · PIC Pengawas: ${unitOkRecord.PIC_Pengawas}` : ''}
                  </div>
                )}
              </div>

              {/* 4 Compact Summary Counters */}
              <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3 sm:grid-cols-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                <div>
                  <div className="text-[11px] text-slate-400">Hak APD</div>
                  <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-white">
                    {workerEntitlements.filter((e) => e.isEntitled).length}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Diterima</div>
                  <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-emerald-400">
                    {itemsReceived.length}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Harus / Siap Tukar</div>
                  <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-[#FFB400]">
                    {itemsMustExchange.length}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Belum Diambil</div>
                  <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-slate-300">
                    {itemsNotYetReceived.length}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Automatic Entitlement & Must-Exchange Panels (Visible when worker is called) */}
      {selectedPekerja && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left Panel: Hak APD & APD yang Sudah Diterima */}
          <div className="rounded-xl border border-slate-200 bg-white xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
              <div>
                <div className="flex items-center gap-2 text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-[#087E8B]" />
                  <h3 className="text-sm font-semibold">
                    APD Hak Pekerja & Status Penerimaan (OK {selectedPekerja.Kode_OK})
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Berdasarkan matriks HIRADC Kode OK, jabatan, dan hak khusus pekerja untuk periode{' '}
                  <span className="font-mono font-semibold text-slate-700">{tahunTransaksi}</span>.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-600">
                {workerEntitlements.length} jenis
              </span>
            </div>

            {workerEntitlements.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                Kode OK ini belum memiliki pemetaan matriks HIRADC APD. Anda tetap dapat memilih APD
                secara langsung pada form transaksi di bawah.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {workerEntitlements.map((item) => {
                  const isDue = item.exchangeStatus === 'WAJIB_TUKAR';
                  const isReadyExchange = item.exchangeStatus === 'SIAP_TUKAR';
                  const isUnissued = item.exchangeStatus === 'BELUM_DITERIMA';
                  return (
                    <div
                      key={item.kode_apd}
                      className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="font-mono font-semibold text-slate-800">
                            {item.kode_apd}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.sourceLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              item.stokReady > 0 ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            Stok Ready: {item.stokReady} {item.apd?.Satuan || 'Unit'}
                          </span>
                        </div>

                        <div className="mt-0.5 truncate text-xs font-semibold text-slate-900">
                          {item.apd?.Nama_Product || item.kode_apd}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                          {item.receivedCount > 0 ? (
                            <span className="font-medium text-emerald-700">
                              Sudah Diterima ({item.totalReceivedQty} {item.apd?.Satuan || 'Unit'} ·
                              Terakhir {item.lastReceivedDate})
                            </span>
                          ) : (
                            <span className="font-medium text-slate-600">Belum Diterima</span>
                          )}
                          <span>
                            Kuota {tahunTransaksi}:{' '}
                            <strong className="font-mono tabular-nums text-slate-800">
                              Sisa {item.quotaRemaining}/{item.quotaLimit}x
                            </strong>
                          </span>
                          {item.totalExchangeCountAllTime > 0 && (
                            <span>
                              Riwayat Tukar:{' '}
                              <strong className="font-mono tabular-nums text-slate-800">
                                {item.totalExchangeCountAllTime}x
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {isUnissued ? (
                          <button
                            type="button"
                            disabled={item.stokReady <= 0}
                            onClick={() =>
                              prefillTransaction(item.kode_apd, 'BARU', 'TIDAK_BERLAKU')
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#087E8B] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-45 whitespace-nowrap"
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                            Ambil Baru
                          </button>
                        ) : (
                          <>
                            {(isDue || isReadyExchange) && (
                              <button
                                type="button"
                                disabled={item.stokReady <= 0}
                                onClick={() =>
                                  prefillTransaction(
                                    item.kode_apd,
                                    'TUKAR_RUTIN',
                                    'DITARIK_DIMUSNAHKAN'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0B1F30] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#133550] disabled:opacity-45 whitespace-nowrap"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Tukar Rutin
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={item.stokReady <= 0}
                              onClick={() =>
                                prefillTransaction(item.kode_apd, 'RUSAK', 'DITARIK_KARANTINA')
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-amber-600 hover:text-amber-700 disabled:opacity-45 whitespace-nowrap"
                            >
                              Tukar Rusak
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Panel: APD yang Harus / Layak Ditukar */}
          <div className="rounded-xl border border-slate-200 bg-white xl:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
              <div>
                <div className="flex items-center gap-2 text-slate-900">
                  <RefreshCw className="h-4 w-4 text-amber-600" />
                  <h3 className="text-sm font-semibold">
                    APD yang Harus / Siap Ditukar ({itemsMustExchange.length})
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Wajib menyerahkan APD lama (SMK3 6.1.8) sebelum unit baru diterbitkan.
                </p>
              </div>
            </div>

            {itemsMustExchange.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
                <p className="mt-2 text-xs font-semibold text-slate-800">
                  Tidak ada APD yang jatuh tempo atau wajib tukar rutin saat ini.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Jika APD pekerja rusak karena insiden kerja, pilih tombol{' '}
                  <strong>Tukar Rusak</strong> pada daftar hak APD di samping.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {itemsMustExchange.map((item) => {
                  const isOverdue = item.exchangeStatus === 'WAJIB_TUKAR';
                  return (
                    <div
                      key={item.kode_apd}
                      className="flex flex-col gap-2.5 px-5 py-3.5 transition-colors hover:bg-slate-50/80"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span
                              className={`font-semibold ${
                                isOverdue ? 'text-red-700' : 'text-amber-700'
                              }`}
                            >
                              {isOverdue ? 'Harus Tukar (Periode Baru)' : 'Siap Tukar Rutin'}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono text-slate-600">{item.kode_apd}</span>
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-900">
                            {item.apd?.Nama_Product || item.kode_apd}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {item.exchangeReason}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={item.stokReady <= 0}
                          onClick={() =>
                            prefillTransaction(
                              item.kode_apd,
                              'TUKAR_RUTIN',
                              'DITARIK_DIMUSNAHKAN'
                            )
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#087E8B] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-45 whitespace-nowrap"
                        >
                          Proses Tukar
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-slate-500">
                        <span>
                          Terima terakhir:{' '}
                          <span className="font-mono text-slate-700">
                            {item.lastReceivedDate || '—'}
                          </span>
                        </span>
                        <span>
                          Stok Gudang:{' '}
                          <span
                            className={`font-mono font-semibold tabular-nums ${
                              item.stokReady > 0 ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {item.stokReady} {item.apd?.Satuan || 'Unit'}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section 3: Form Eksekusi Penukaran / Distribusi APD + Log Riwayat Pekerja */}
      <div ref={formSectionRef} className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Form Distribusi / Penukaran */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-7">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Form Proses Penukaran & Distribusi APD (SMK3 6.1.7–6.1.8)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Klik <strong>Proses Tukar / Ambil Baru</strong> dari panel di atas atau pilih APD
              secara manual. Stok ready berkurang otomatis setelah transaksi disimpan.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-700">
                Tanggal Transaksi
              </label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-5">
              <label className="block text-xs font-semibold text-slate-700">
                Kode & Jenis APD{' '}
                {selectedApdStock !== null && (
                  <span
                    className={`font-mono font-semibold ${
                      selectedApdStock > 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    (Stok Ready: {selectedApdStock})
                  </span>
                )}
              </label>
              <div className="mt-1.5">
                <SearchableSelect
                  value={kodeAPD}
                  options={activeMasterAPD.map<SearchableOption>((a) => {
                    const stok = liveStockMap.get(a.Kode_APD) ?? a.Stok_Awal_Migrasi;
                    return {
                      value: a.Kode_APD,
                      code: a.Kode_APD,
                      label: a.Nama_Product,
                      sublabel: [a.Deskripsi_APD, a.Merk_Tipe].filter(Boolean).join(' · '),
                      meta: `Ready: ${stok} ${a.Satuan}`,
                      group: a.Kategori || 'Lainnya',
                      searchText: `${a.Kode_APD} ${a.Nama_Product} ${a.Deskripsi_APD || ''} ${a.Merk_Tipe} ${a.Ukuran_Tipe_Warna || ''} ${a.Kategori || ''}`,
                    };
                  })}
                  onChange={setKodeAPD}
                  placeholder="Pilih Kode & Jenis APD..."
                  searchPlaceholder="Cari SKU, Nama APD, Merk, Ukuran..."
                  showGroupTabs
                  ariaLabel="Pilih Kode & Jenis APD"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">Qty Keluar</label>
              <input
                type="number"
                required
                min={1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            {/* Live Compliance Banner when worker selected */}
            {selectedPekerja && (
              <div className="md:col-span-12 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div
                  className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                    hiradcCompliant
                      ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                      : 'border-amber-300 bg-amber-50 text-amber-900'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    {hiradcCompliant ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    )}
                    {hiradcCompliant
                      ? 'Sesuai Hak APD & Matriks HIRADC'
                      : 'Di Luar Matriks HIRADC Unit — Wajib Catatan Override'}
                  </div>
                  <div className="mt-0.5 text-[11px] opacity-80 truncate">
                    Standar OK {selectedPekerja.Kode_OK}:{' '}
                    {unitOkRecord?.Mapping_Kode_APD_HIRADC || 'Terbuka'}
                  </div>
                </div>

                {quotaInfo && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800">
                    <div className="font-semibold">
                      Kuota Tukar Rutin {tahunTransaksi}:{' '}
                      <span className="font-mono">
                        Sisa {quotaInfo.remaining} / {quotaInfo.limit}x
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Terpakai {quotaInfo.used}x · Aturan: {quotaInfo.source}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-700">Jenis Transaksi</label>
              <select
                required
                value={jenis}
                onChange={(e) => {
                  const next = e.target.value as JenisTransaksiKeluar;
                  setJenis(next);
                  if (next === 'BARU') {
                    setStatusLama('TIDAK_BERLAKU');
                  } else if (statusLama === 'TIDAK_BERLAKU') {
                    setStatusLama('DITARIK_DIMUSNAHKAN');
                  }
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              >
                <option value="TUKAR_RUTIN">Tukar Rutin (Kuota Tahunan)</option>
                <option value="BARU">Penerimaan Baru (Hak Awal)</option>
                <option value="RUSAK">Penggantian Rusak / Insiden</option>
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-700">
                Status APD Lama (6.1.8)
              </label>
              <select
                value={statusLama}
                onChange={(e) => setStatusLama(e.target.value as StatusApdLama)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              >
                <option value="TIDAK_BERLAKU">Tidak Berlaku (Penerimaan Baru)</option>
                <option value="DITARIK_DIMUSNAHKAN">Ditarik & Dimusnahkan</option>
                <option value="DITARIK_KARANTINA">Ditarik & Dikarantina</option>
                <option value="HILANG_TERCATAT">Hilang (Berita Acara)</option>
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-700">
                Foto APD Lama {isConnectedDrive ? '(Drive)' : ''}
              </label>
              <input
                key={`lama-${fileInputKey}`}
                type="file"
                accept="image/*"
                onChange={(e) => setFileFotoLama(e.target.files?.[0] || null)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700 file:mr-2 file:rounded file:border-0 file:bg-slate-100 file:px-2 file:py-1 file:text-xs file:font-medium"
              />
            </div>

            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-700">
                Foto Tanda Terima {isConnectedDrive ? '(Google Drive)' : ''}
              </label>
              <input
                key={`terima-${fileInputKey}`}
                type="file"
                accept="image/*"
                onChange={(e) => setFileFotoTerima(e.target.files?.[0] || null)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700 file:mr-2 file:rounded file:border-0 file:bg-slate-100 file:px-2 file:py-1 file:text-xs file:font-medium"
              />
            </div>

            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-700">
                Catatan Override HIRADC
              </label>
              <input
                type="text"
                value={overrideHiradc}
                onChange={(e) => setOverrideHiradc(e.target.value)}
                placeholder="Wajib diisi jika APD di luar matriks HIRADC unit"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 md:col-span-12">
              <div className="text-xs text-slate-500">
                {selectedPekerja ? (
                  <span>
                    Penerima:{' '}
                    <strong className="text-slate-900">{selectedPekerja.Nama_Pekerja}</strong> (
                    <span className="font-mono">
                      {selectedPekerja.No_Badge || selectedPekerja.NIK}
                    </span>{' '}
                    · OK {selectedPekerja.Kode_OK})
                  </span>
                ) : (
                  <span className="text-amber-700">
                    Panggil Nomor Badge / NIK KTP pada kotak di atas sebelum memproses transaksi.
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !selectedPekerja}
                className="inline-flex items-center gap-2 rounded-lg bg-[#087E8B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-50 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                {isSubmitting ? 'Memproses...' : 'Simpan Penukaran / Distribusi'}
              </button>
            </div>
          </form>
        </div>

        {/* Right: Selected Worker Chronological History */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#087E8B]" />
              <h3 className="text-sm font-semibold text-slate-900">
                Riwayat APD Pekerja Terpilih
              </h3>
            </div>
            {selectedPekerja && (
              <span className="font-mono text-xs text-slate-500">
                {workerHistory.length} transaksi
              </span>
            )}
          </div>

          {!selectedPekerja ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Panggil Nomor Badge atau NIK KTP pekerja di atas untuk melihat seluruh histori
              penerimaan & penukaran APD pekerja tersebut.
            </div>
          ) : workerHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Belum ada riwayat penerimaan atau penukaran APD untuk{' '}
              <strong className="text-slate-800">{selectedPekerja.Nama_Pekerja}</strong>.
            </div>
          ) : (
            <div className="mt-2 max-h-[420px] divide-y divide-slate-100 overflow-y-auto pr-1">
              {workerHistory.map((h) => {
                const apd = apdMap.get(h.Kode_APD.toUpperCase());
                return (
                  <div key={h.ID_Keluar} className="py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">{h.Kode_APD}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {h.Tanggal_Keluar}
                      </span>
                    </div>
                    <div className="mt-0.5 font-medium text-slate-800">
                      {apd?.Nama_Product || h.Kode_APD}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-600">
                      <span className="font-semibold text-[#087E8B]">
                        {JENIS_LABEL[h.Jenis_Transaksi] || h.Jenis_Transaksi}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Qty {h.Qty_Keluar}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Sisa Kuota:{' '}
                        <strong className="font-mono text-slate-900">
                          {h.Sisa_Kuota_Tahun_Ini}x
                        </strong>
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>APD Lama: {STATUS_LAMA_LABEL[h.Status_APD_Lama] || h.Status_APD_Lama}</span>
                      {h.Link_Foto_APD_Lama && (
                        <a
                          href={h.Link_Foto_APD_Lama}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[#087E8B] hover:underline"
                        >
                          Foto Lama
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {h.Link_Foto_Terima && (
                        <a
                          href={h.Link_Foto_Terima}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-medium text-[#087E8B] hover:underline"
                        >
                          Tanda Terima
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Section 4: Rekap Seluruh Pekerja yang Pernah Tukar / Terima APD (per Tahun & Berapa Kali Tukar) */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-slate-900">
              <History className="h-4 w-4 text-[#087E8B]" />
              <h3 className="text-sm font-semibold">
                Rekap Penukaran & Penerimaan APD per Pekerja ({allWorkerExchangeRecap.length} baris)
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Pantau siapa saja yang sudah menukar APD, spesifikasi jenis APD, tahun penukaran, dan
              jumlah berapa kali tukar per tahun.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={recapSearch}
                onChange={(e) => setRecapSearch(e.target.value)}
                placeholder="Cari nama, badge, KTP, APD..."
                className="w-52 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <select
              value={recapYear}
              onChange={(e) => setRecapYear(e.target.value)}
              aria-label="Filter Tahun Penukaran"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            >
              <option value="ALL">Semua Tahun</option>
              {availableRecapYears.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  ['ALL', 'Semua'],
                  ['TUKAR', 'Tukar APD'],
                  ['BARU', 'Baru'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setRecapType(val)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    recapType === val
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-3 font-semibold">Nama Pekerja · Badge / NIK KTP</th>
                <th className="px-4 py-3 font-semibold">Departemen · Jabatan · Kode OK</th>
                <th className="px-4 py-3 font-semibold">Spesifikasi APD</th>
                <th className="px-4 py-3 text-center font-semibold">Tahun</th>
                <th className="px-4 py-3 text-right font-semibold">Jumlah Tukar</th>
                <th className="px-4 py-3 text-right font-semibold">Total Unit</th>
                <th className="px-4 py-3 font-semibold">Tanggal Terakhir</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allWorkerExchangeRecap.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada data penukaran atau distribusi APD sesuai filter saat ini.
                  </td>
                </tr>
              ) : (
                allWorkerExchangeRecap.map((row) => {
                  const workerObj = pekerjaMap.get(String(row.nik));
                  return (
                    <tr key={row.key} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{row.namaPekerja}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {row.noBadge ? `Badge ${row.noBadge}` : `NIK ${row.nik}`}
                          {row.nikKtp ? ` · KTP ${row.nikKtp}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{row.departemen}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {row.jabatan} ·{' '}
                          <span className="font-mono font-semibold text-[#0B1F30]">
                            OK {row.kodeOk}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{row.apdNama}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          <span className="font-mono text-slate-700">{row.kodeApd}</span>
                          {row.apdSpec ? ` · ${row.apdSpec}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-semibold tabular-nums text-slate-800">
                        {row.tahun}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.jumlahTukar > 0 ? (
                          <span className="font-bold text-[#087E8B]">{row.jumlahTukar}x tukar</span>
                        ) : (
                          <span className="text-slate-500">Baru ({row.jumlahBaru}x)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {row.totalQty} {row.satuan}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                        {row.tanggalTerakhir}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {workerObj && (
                          <button
                            type="button"
                            onClick={() => {
                              selectWorker(workerObj);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="font-semibold text-[#087E8B] hover:underline"
                          >
                            Panggil
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
