import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  PackageCheck,
  PackagePlus,
  Plus,
  Save,
  Search,
  Trash2,
  Truck,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  HseDataset,
  MasterAPD,
  MasterOK,
  StatusKedatanganP2B,
  TransaksiMasuk,
  UserRole,
} from '../types/hse';
import {
  getMasukArrivedQty,
  getMasukDeliveryStatus,
  getMasukKarantinaQty,
  getMasukOrderedQty,
  getMasukReadyQty,
  getMasukShortageQty,
} from '../utils/hseCalculations';
import { DocumentCameraPdfPicker } from './DocumentCameraPdfPicker';
import { ReferenceDirectoryModal } from './ReferenceDirectoryModal';
import { SearchableOption, SearchableSelect } from './SearchableSelect';
import { StokMasukSubmitInput } from './StokMasukTab';

export interface PartialArrivalItemInput {
  id_masuk: string;
  qty_datang: number;
}

export interface RecordPartialDeliveryInput {
  no_pp: string;
  tanggal_datang: string;
  no_surat_jalan: string;
  keterangan: string;
  lulus_riksama: boolean;
  fileRiksama: File | null;
  items: PartialArrivalItemInput[];
}

interface RekapPembelianP2bTabProps {
  userRole: UserRole;
  dataset: HseDataset;
  isConnectedDrive: boolean;
  isSubmitting: boolean;
  initialArrivalPp?: string | null;
  onClearInitialArrivalPp?: () => void;
  onSubmitPembelian: (input: StokMasukSubmitInput, onReset: () => void) => void;
  onRecordPartialDelivery: (input: RecordPartialDeliveryInput, onReset: () => void) => void;
  onSaveMasterOK?: (item: MasterOK, originalKode: string | null, onDone: () => void) => void;
  onDeleteMasterOK?: (kodeOk: string) => void;
  onSaveMasterAPD?: (item: MasterAPD, originalKode: string | null, onDone: () => void) => void;
  onDeleteMasterAPD?: (kodeApd: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

type InitialArrivalMode = 'BELUM_DATANG' | 'SAMPAI_SEBAGIAN' | 'LENGKAP';

interface OrderItemFormRow {
  rowKey: string;
  kode_apd: string;
  qty_dipesan: number;
  arrivalMode: InitialArrivalMode;
  qty_datang_awal: number;
}

interface PpOrderGroup {
  groupKey: string;
  no_pp: string;
  no_po: string;
  tanggal_pp: string;
  vendor_p2b: string;
  kode_ok: string;
  departemen: string;
  unit_kerja: string;
  uraian_pekerjaan: string;
  estimasi_bulan?: number;
  link_pp: string;
  nama_file_pp: string;
  link_riksama: string;
  nama_file_riksama: string;
  totalOrdered: number;
  totalArrived: number;
  totalShortage: number;
  status: StatusKedatanganP2B;
  items: TransaksiMasuk[];
}

function formatTanggalIndo(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatNumberId(val?: number): string {
  if (val === undefined || val === null || Number.isNaN(val) || val <= 0) return '—';
  return new Intl.NumberFormat('id-ID').format(val);
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const RekapPembelianP2bTab: React.FC<RekapPembelianP2bTabProps> = ({
  userRole,
  dataset,
  isConnectedDrive,
  isSubmitting,
  initialArrivalPp,
  onClearInitialArrivalPp,
  onSubmitPembelian,
  onRecordPartialDelivery,
  onSaveMasterOK,
  onDeleteMasterOK,
  onSaveMasterAPD,
  onDeleteMasterAPD,
  onNotify,
}) => {
  const canEdit = userRole === 'ADMIN_IT_K3' || userRole === 'PIC_APD';
  const today = new Date().toISOString().slice(0, 10);

  const activeMasterOK = useMemo(
    () => dataset.masterOK.filter((o) => o.Status !== 'USANG'),
    [dataset.masterOK]
  );
  const activeMasterAPD = useMemo(
    () => dataset.masterAPD.filter((a) => a.Status !== 'USANG'),
    [dataset.masterAPD]
  );

  const okMap = useMemo(
    () => new Map(dataset.masterOK.map((o) => [String(o.Kode_OK), o])),
    [dataset.masterOK]
  );
  const apdMap = useMemo(
    () => new Map(dataset.masterAPD.map((a) => [a.Kode_APD, a])),
    [dataset.masterAPD]
  );

  // Active workspace form panel: 'ORDER' (input rekapan pembelian P2B), 'ARRIVAL' (input datang sebagian), or 'NONE'
  const [activePanel, setActivePanel] = useState<'ORDER' | 'ARRIVAL' | 'NONE'>(
    canEdit ? 'ORDER' : 'NONE'
  );

  // --- Form A: Input Rekapan Pembelian P2B ---
  const [tanggalPP, setTanggalPP] = useState(today);
  const [noPP, setNoPP] = useState('');
  const [noPO, setNoPO] = useState('');
  const [vendorP2B, setVendorP2B] = useState('');
  const [filterUnitKerja, setFilterUnitKerja] = useState('ALL');
  const [kodeOK, setKodeOK] = useState(activeMasterOK[0]?.Kode_OK || dataset.masterOK[0]?.Kode_OK || '');
  const [uraianPekerjaan, setUraianPekerjaan] = useState(
    activeMasterOK[0]?.Nama_Pekerjaan || dataset.masterOK[0]?.Nama_Pekerjaan || ''
  );
  const [estimasiBulan, setEstimasiBulan] = useState('');
  const [verifiedHSE, setVerifiedHSE] = useState(true);
  const [filePP, setFilePP] = useState<File | null>(null);
  const [fileRiksama, setFileRiksama] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [orderItems, setOrderItems] = useState<OrderItemFormRow[]>(() => [
    {
      rowKey: 'p2b-item-1',
      kode_apd: activeMasterAPD[0]?.Kode_APD || dataset.masterAPD[0]?.Kode_APD || '',
      qty_dipesan: 10,
      arrivalMode: 'BELUM_DATANG',
      qty_datang_awal: 0,
    },
  ]);

  // --- Form B: Input Kedatangan Barang (Sampai Sebagian / Susulan) ---
  const [selectedArrivalGroupKey, setSelectedArrivalGroupKey] = useState('');
  const [arrivalDate, setArrivalDate] = useState(today);
  const [arrivalSuratJalan, setArrivalSuratJalan] = useState('');
  const [arrivalNote, setArrivalNote] = useState('');
  const [arrivalLulusRiksama, setArrivalLulusRiksama] = useState(true);
  const [arrivalFileRiksama, setArrivalFileRiksama] = useState<File | null>(null);
  const [arrivalFileKey, setArrivalFileKey] = useState(0);
  const [arrivalQtyById, setArrivalQtyById] = useState<Record<string, number>>({});
  const arrivalPanelRef = useRef<HTMLDivElement | null>(null);

  // --- Table Filter & Expand History ---
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'KURANG' | 'SAMPAI_SEBAGIAN' | 'BELUM_DATANG' | 'LENGKAP'
  >('ALL');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [refModalTab, setRefModalTab] = useState<'OK' | 'APD'>('OK');

  // --- Dropdown Options ---
  const uniqueUnitKerja = useMemo(
    () => Array.from(new Set(activeMasterOK.map((o) => o.Unit_Kerja).filter(Boolean))).sort(),
    [activeMasterOK]
  );

  const okDropdownOptions = useMemo<SearchableOption[]>(() => {
    const source =
      filterUnitKerja === 'ALL'
        ? activeMasterOK
        : activeMasterOK.filter((o) => o.Unit_Kerja === filterUnitKerja);
    return source.map((o) => ({
      value: o.Kode_OK,
      code: `OK ${o.Kode_OK}`,
      label: o.Unit_Kerja,
      sublabel: [
        o.Nama_Pekerjaan,
        o.PIC_Pengawas ? `PIC: ${o.PIC_Pengawas}` : '',
        o.Area_Kerja || '',
      ]
        .filter(Boolean)
        .join(' · '),
      meta: o.Jumlah_Tenaga !== undefined ? `${o.Jumlah_Tenaga} org` : '',
      searchText: `${o.Kode_OK} ${o.Unit_Kerja} ${o.Nama_Pekerjaan || ''} ${o.Area_Kerja || ''} ${o.PIC_Pengawas || ''}`,
    }));
  }, [activeMasterOK, filterUnitKerja]);

  const apdDropdownOptions = useMemo<SearchableOption[]>(() => {
    return activeMasterAPD.map((a) => ({
      value: a.Kode_APD,
      code: a.Kode_APD,
      label: a.Nama_Product,
      sublabel: [a.Deskripsi_APD, a.Merk_Tipe, a.Kategori].filter(Boolean).join(' · '),
      meta: a.Satuan,
      group: a.Kategori || 'Lainnya',
      searchText: `${a.Kode_APD} ${a.Nama_Product} ${a.Deskripsi_APD || ''} ${a.Merk_Tipe} ${a.Ukuran_Tipe_Warna || ''} ${a.Kategori || ''}`,
    }));
  }, [activeMasterAPD]);

  const selectedOK = useMemo(() => okMap.get(String(kodeOK)), [okMap, kodeOK]);

  // --- Group TransaksiMasuk by PP ---
  const ppGroups = useMemo<PpOrderGroup[]>(() => {
    const map = new Map<string, TransaksiMasuk[]>();
    const order: string[] = [];

    const sorted = [...dataset.masuk].sort((a, b) => {
      const dateCmp = String(b.Tanggal_Masuk || '').localeCompare(String(a.Tanggal_Masuk || ''));
      if (dateCmp !== 0) return dateCmp;
      return String(b.ID_Masuk || '').localeCompare(String(a.ID_Masuk || ''));
    });

    sorted.forEach((row) => {
      const ppKey = (row.No_PP || '').trim() || row.ID_Masuk;
      if (!map.has(ppKey)) {
        map.set(ppKey, []);
        order.push(ppKey);
      }
      map.get(ppKey)!.push(row);
    });

    return order.map((key) => {
      const items = map.get(key)!;
      const head = items[0];
      const withPo = items.find((i) => i.No_PO?.trim());
      const withVendor = items.find((i) => i.Vendor_P2B?.trim());
      const withLinkPP = items.find((i) => i.Link_Bukti_Beli?.trim());
      const withNamePP = items.find((i) => i.Nama_File_PP?.trim());
      const withLinkRiksama = items.find((i) => i.Link_BA_Riksama?.trim());
      const withNameRiksama = items.find((i) => i.Nama_File_Riksama?.trim());
      const withUraian = items.find((i) => i.Uraian_Pekerjaan?.trim());
      const withEstimasi = items.find(
        (i) => i.Estimasi_Bulan !== undefined && Number(i.Estimasi_Bulan) > 0
      );

      const totalOrdered = items.reduce((sum, i) => sum + getMasukOrderedQty(i), 0);
      const totalArrived = items.reduce((sum, i) => sum + getMasukArrivedQty(i), 0);
      const totalShortage = items.reduce((sum, i) => sum + getMasukShortageQty(i), 0);

      let status: StatusKedatanganP2B = 'LENGKAP';
      if (totalShortage > 0) {
        status = totalArrived > 0 ? 'SAMPAI_SEBAGIAN' : 'BELUM_DATANG';
      }

      return {
        groupKey: key,
        no_pp: head.No_PP || head.ID_Masuk,
        no_po: withPo?.No_PO || '',
        tanggal_pp: head.Tanggal_Masuk,
        vendor_p2b: withVendor?.Vendor_P2B || '',
        kode_ok: head.Kode_OK,
        departemen: head.Departemen,
        unit_kerja: head.Unit_Kerja,
        uraian_pekerjaan: withUraian?.Uraian_Pekerjaan || '',
        estimasi_bulan: withEstimasi?.Estimasi_Bulan,
        link_pp: withLinkPP?.Link_Bukti_Beli || '',
        nama_file_pp: withNamePP?.Nama_File_PP || '',
        link_riksama: withLinkRiksama?.Link_BA_Riksama || '',
        nama_file_riksama: withNameRiksama?.Nama_File_Riksama || '',
        totalOrdered,
        totalArrived,
        totalShortage,
        status,
        items,
      };
    });
  }, [dataset.masuk]);

  // Groups that still have at least 1 item with shortage > 0
  const incompleteGroups = useMemo(
    () => ppGroups.filter((g) => g.totalShortage > 0),
    [ppGroups]
  );

  // Handle jump from StokMasukTab to record partial arrival for a specific PP
  useEffect(() => {
    if (!initialArrivalPp) return;
    const match = ppGroups.find(
      (g) => g.no_pp.trim().toLowerCase() === initialArrivalPp.trim().toLowerCase()
    );
    if (match) {
      setSelectedArrivalGroupKey(match.groupKey);
      const initQtys: Record<string, number> = {};
      match.items.forEach((it) => {
        initQtys[it.ID_Masuk] = 0;
      });
      setArrivalQtyById(initQtys);
      setActivePanel('ARRIVAL');
      setTimeout(() => {
        arrivalPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
    onClearInitialArrivalPp?.();
  }, [initialArrivalPp, ppGroups, onClearInitialArrivalPp]);

  // Keep selectedArrivalGroupKey valid when groups update
  const selectedArrivalGroup = useMemo(
    () =>
      ppGroups.find((g) => g.groupKey === selectedArrivalGroupKey) ||
      incompleteGroups[0] ||
      null,
    [ppGroups, incompleteGroups, selectedArrivalGroupKey]
  );

  // Summary KPIs across ALL P2B purchases
  const kpiStats = useMemo(() => {
    let totalOrdered = 0;
    let totalArrived = 0;
    let totalShortage = 0;
    let partialItemCount = 0;
    let pendingItemCount = 0;
    let completeItemCount = 0;

    dataset.masuk.forEach((m) => {
      const ordered = getMasukOrderedQty(m);
      const arrived = getMasukArrivedQty(m);
      const shortage = getMasukShortageQty(m);
      const st = getMasukDeliveryStatus(m);
      totalOrdered += ordered;
      totalArrived += arrived;
      totalShortage += shortage;
      if (st === 'SAMPAI_SEBAGIAN') partialItemCount += 1;
      else if (st === 'BELUM_DATANG') pendingItemCount += 1;
      else completeItemCount += 1;
    });

    const pctFulfilled =
      totalOrdered > 0 ? Math.min(100, Math.round((totalArrived / totalOrdered) * 100)) : 100;

    return {
      totalPP: ppGroups.length,
      totalItems: dataset.masuk.length,
      totalOrdered,
      totalArrived,
      totalShortage,
      partialItemCount,
      pendingItemCount,
      completeItemCount,
      pctFulfilled,
    };
  }, [dataset.masuk, ppGroups.length]);

  // Filtered groups for table
  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ppGroups.filter((g) => {
      if (statusFilter === 'KURANG' && g.totalShortage <= 0) return false;
      if (statusFilter === 'SAMPAI_SEBAGIAN' && g.status !== 'SAMPAI_SEBAGIAN') return false;
      if (statusFilter === 'BELUM_DATANG' && g.status !== 'BELUM_DATANG') return false;
      if (statusFilter === 'LENGKAP' && g.status !== 'LENGKAP') return false;

      if (!q) return true;
      const inHeader = `${g.no_pp} ${g.no_po} ${g.vendor_p2b} ${g.kode_ok} ${g.unit_kerja} ${g.uraian_pekerjaan}`
        .toLowerCase()
        .includes(q);
      if (inHeader) return true;
      return g.items.some((item) => {
        const apd = apdMap.get(item.Kode_APD);
        return `${item.Kode_APD} ${apd?.Nama_Product || ''} ${apd?.Merk_Tipe || ''}`
          .toLowerCase()
          .includes(q);
      });
    });
  }, [ppGroups, statusFilter, searchQuery, apdMap]);

  // --- Handlers: Form A (Rekapan Pembelian P2B) ---
  const handleSelectKodeOk = (nextOk: string) => {
    setKodeOK(nextOk);
    const matched = okMap.get(String(nextOk));
    if (matched) {
      setUraianPekerjaan(matched.Nama_Pekerjaan || '');
    }
  };

  const handleSelectUnitFilter = (nextUnit: string) => {
    setFilterUnitKerja(nextUnit);
    if (nextUnit !== 'ALL') {
      const first = activeMasterOK.find((o) => o.Unit_Kerja === nextUnit);
      if (first) handleSelectKodeOk(first.Kode_OK);
    }
  };

  const handleAddOrderItemRow = () => {
    const usedCodes = new Set(orderItems.map((r) => r.kode_apd));
    const nextApd = activeMasterAPD.find((a) => !usedCodes.has(a.Kode_APD)) || activeMasterAPD[0];
    setOrderItems((prev) => [
      ...prev,
      {
        rowKey: `p2b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kode_apd: nextApd?.Kode_APD || '',
        qty_dipesan: 10,
        arrivalMode: 'BELUM_DATANG',
        qty_datang_awal: 0,
      },
    ]);
  };

  const handleUpdateOrderItemRow = (rowKey: string, patch: Partial<OrderItemFormRow>) => {
    setOrderItems((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;
        const next = { ...row, ...patch };
        if (next.arrivalMode === 'BELUM_DATANG') {
          next.qty_datang_awal = 0;
        } else if (next.arrivalMode === 'LENGKAP') {
          next.qty_datang_awal = next.qty_dipesan;
        } else {
          // SAMPAI_SEBAGIAN: clamp between 1 and qty_dipesan - 1 (or 0 if qty_dipesan <= 1)
          const maxPartial = Math.max(0, next.qty_dipesan - 1);
          if (next.qty_datang_awal <= 0 && maxPartial >= 1) {
            next.qty_datang_awal = Math.min(maxPartial, Math.max(1, Math.floor(next.qty_dipesan / 2)));
          } else if (next.qty_datang_awal > next.qty_dipesan) {
            next.qty_datang_awal = next.qty_dipesan;
          }
        }
        return next;
      })
    );
  };

  const handleRemoveOrderItemRow = (rowKey: string) => {
    setOrderItems((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.rowKey !== rowKey)));
  };

  const orderFormTotals = useMemo(() => {
    let ordered = 0;
    let arrived = 0;
    orderItems.forEach((r) => {
      const o = Math.max(0, Number(r.qty_dipesan || 0));
      const a =
        r.arrivalMode === 'BELUM_DATANG'
          ? 0
          : r.arrivalMode === 'LENGKAP'
            ? o
            : Math.min(o, Math.max(0, Number(r.qty_datang_awal || 0)));
      ordered += o;
      arrived += a;
    });
    return { ordered, arrived, shortage: Math.max(0, ordered - arrived) };
  }, [orderItems]);

  const handleSubmitOrderForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noPP.trim()) {
      onNotify('error', 'Nomor PP ke Departemen P2B wajib diisi.');
      return;
    }

    const validItems = orderItems
      .filter((r) => r.kode_apd && r.qty_dipesan > 0)
      .map((r) => {
        const qtyOrdered = Math.max(1, Number(r.qty_dipesan));
        const qtyArrived =
          r.arrivalMode === 'BELUM_DATANG'
            ? 0
            : r.arrivalMode === 'LENGKAP'
              ? qtyOrdered
              : Math.min(qtyOrdered, Math.max(0, Number(r.qty_datang_awal || 0)));
        return {
          kode_apd: r.kode_apd,
          qty_dipesan: qtyOrdered,
          qty_masuk: qtyArrived,
        };
      });

    if (validItems.length === 0) {
      onNotify('error', 'Tambahkan minimal 1 item barang APD dengan jumlah dipesan minimal 1.');
      return;
    }

    const parsedEstimasi = estimasiBulan.trim()
      ? Number(estimasiBulan.replace(/[^0-9]/g, ''))
      : undefined;

    onSubmitPembelian(
      {
        tanggal_masuk: tanggalPP,
        no_pp: noPP.trim(),
        no_po: noPO.trim(),
        vendor_p2b: vendorP2B.trim(),
        kode_ok: kodeOK,
        departemen: selectedOK?.Departemen || '-',
        unit_kerja: selectedOK?.Unit_Kerja || '-',
        uraian_pekerjaan: uraianPekerjaan.trim(),
        estimasi_bulan: parsedEstimasi && !Number.isNaN(parsedEstimasi) ? parsedEstimasi : undefined,
        point: '',
        items: validItems,
        verified_hse: verifiedHSE && orderFormTotals.arrived > 0,
        filePP,
        fileRiksama,
      },
      () => {
        setNoPP('');
        setNoPO('');
        setVendorP2B('');
        setEstimasiBulan('');
        setFilePP(null);
        setFileRiksama(null);
        setFileInputKey((k) => k + 1);
        setOrderItems([
          {
            rowKey: `p2b-${Date.now()}`,
            kode_apd: activeMasterAPD[0]?.Kode_APD || '',
            qty_dipesan: 10,
            arrivalMode: 'BELUM_DATANG',
            qty_datang_awal: 0,
          },
        ]);
      }
    );
  };

  // --- Handlers: Form B (Input Barang Datang Sebagian / Susulan) ---
  const openArrivalForGroup = (group: PpOrderGroup, focusItemId?: string) => {
    setSelectedArrivalGroupKey(group.groupKey);
    const nextMap: Record<string, number> = {};
    group.items.forEach((it) => {
      const shortage = getMasukShortageQty(it);
      if (focusItemId) {
        nextMap[it.ID_Masuk] = it.ID_Masuk === focusItemId ? Math.min(shortage, Math.max(1, Math.floor(shortage / 2) || shortage)) : 0;
      } else {
        nextMap[it.ID_Masuk] = 0;
      }
    });
    setArrivalQtyById(nextMap);
    setArrivalDate(today);
    setArrivalSuratJalan('');
    setArrivalNote('');
    setArrivalLulusRiksama(true);
    setArrivalFileRiksama(null);
    setArrivalFileKey((k) => k + 1);
    setActivePanel('ARRIVAL');
    setTimeout(() => {
      arrivalPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSwitchArrivalGroup = (groupKey: string) => {
    setSelectedArrivalGroupKey(groupKey);
    const group = ppGroups.find((g) => g.groupKey === groupKey);
    const nextMap: Record<string, number> = {};
    group?.items.forEach((it) => {
      nextMap[it.ID_Masuk] = 0;
    });
    setArrivalQtyById(nextMap);
  };

  const handleFillAllRemainingForArrival = () => {
    if (!selectedArrivalGroup) return;
    const nextMap: Record<string, number> = {};
    selectedArrivalGroup.items.forEach((it) => {
      nextMap[it.ID_Masuk] = getMasukShortageQty(it);
    });
    setArrivalQtyById(nextMap);
  };

  const arrivalPreviewSummary = useMemo(() => {
    if (!selectedArrivalGroup) {
      return { totalNewIncoming: 0, itemCount: 0, remainingAfter: 0 };
    }
    let totalNewIncoming = 0;
    let itemCount = 0;
    let remainingAfter = 0;

    selectedArrivalGroup.items.forEach((it) => {
      const incoming = Math.max(0, Number(arrivalQtyById[it.ID_Masuk] || 0));
      const shortageNow = getMasukShortageQty(it);
      if (incoming > 0) {
        totalNewIncoming += incoming;
        itemCount += 1;
      }
      remainingAfter += Math.max(0, shortageNow - incoming);
    });

    return { totalNewIncoming, itemCount, remainingAfter };
  }, [selectedArrivalGroup, arrivalQtyById]);

  const handleSubmitPartialArrival = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedArrivalGroup) {
      onNotify('error', 'Pilih Nomor PP P2B terlebih dahulu.');
      return;
    }

    const itemsToSubmit: PartialArrivalItemInput[] = selectedArrivalGroup.items
      .map((it) => ({
        id_masuk: it.ID_Masuk,
        qty_datang: Math.max(0, Number(arrivalQtyById[it.ID_Masuk] || 0)),
      }))
      .filter((x) => x.qty_datang > 0);

    if (itemsToSubmit.length === 0) {
      onNotify('error', 'Isi jumlah barang yang baru datang minimal pada 1 item (> 0).');
      return;
    }

    onRecordPartialDelivery(
      {
        no_pp: selectedArrivalGroup.no_pp,
        tanggal_datang: arrivalDate,
        no_surat_jalan: arrivalSuratJalan.trim(),
        keterangan: arrivalNote.trim(),
        lulus_riksama: arrivalLulusRiksama,
        fileRiksama: arrivalFileRiksama,
        items: itemsToSubmit,
      },
      () => {
        setArrivalQtyById({});
        setArrivalSuratJalan('');
        setArrivalNote('');
        setArrivalFileRiksama(null);
        setArrivalFileKey((k) => k + 1);
      }
    );
  };

  const toggleHistoryExpand = (idMasuk: string) => {
    setExpandedHistoryIds((prev) => ({ ...prev, [idMasuk]: !prev[idMasuk] }));
  };

  const handleExportCsv = () => {
    const headers = [
      'No_PP',
      'No_PO',
      'Tanggal_PP',
      'Vendor_P2B',
      'Kode_OK',
      'Unit_Kerja',
      'Kode_APD',
      'Nama_Barang',
      'Satuan',
      'Qty_Dipesan',
      'Qty_Sudah_Datang',
      'Qty_Kekurangan',
      'Persen_Datang',
      'Status_Kedatangan',
      'Jumlah_Tahap_Datang',
    ];

    const lines = [headers.join(',')];
    filteredGroups.forEach((g) => {
      g.items.forEach((it) => {
        const apd = apdMap.get(it.Kode_APD);
        const ordered = getMasukOrderedQty(it);
        const arrived = getMasukArrivedQty(it);
        const shortage = getMasukShortageQty(it);
        const pct = ordered > 0 ? Math.min(100, Math.round((arrived / ordered) * 100)) : 100;
        const st = getMasukDeliveryStatus(it);
        const stLabel =
          st === 'LENGKAP'
            ? 'Lengkap'
            : st === 'SAMPAI_SEBAGIAN'
              ? 'Sampai Sebagian'
              : 'Belum Datang';
        const stages = it.Riwayat_Kedatangan?.length || (arrived > 0 ? 1 : 0);

        lines.push(
          [
            g.no_pp,
            g.no_po,
            g.tanggal_pp,
            g.vendor_p2b,
            g.kode_ok,
            g.unit_kerja,
            it.Kode_APD,
            apd?.Nama_Product || it.Kode_APD,
            apd?.Satuan || 'Unit',
            ordered,
            arrived,
            shortage,
            `${pct}%`,
            stLabel,
            stages,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });
    });

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap_Pembelian_P2B_Kekurangan_${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('info', 'File CSV Rekapan Pembelian P2B & Kekurangan Barang berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Rekap Pesanan P2B</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0B1F30]">
            {kpiStats.totalPP}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {kpiStats.totalItems} item APD · {kpiStats.completeItemCount} lengkap
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Diminta / Dipesan</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {kpiStats.totalOrdered.toLocaleString('id-ID')}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Total unit permintaan ke P2B</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Sudah Datang</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-emerald-700">
              {kpiStats.totalArrived.toLocaleString('id-ID')}
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-slate-500">
              ({kpiStats.pctFulfilled}%)
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Otomatis sinkron ke Stok Masuk & Ready
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Kekurangan (Belum Datang)</div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              kpiStats.totalShortage > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {kpiStats.totalShortage > 0
              ? `-${kpiStats.totalShortage.toLocaleString('id-ID')}`
              : '0'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {kpiStats.partialItemCount} item sampai sebagian · {kpiStats.pendingItemCount} belum
            datang
          </div>
        </div>
      </div>

      {/* Mode Switcher Bar (Input Pembelian P2B vs Input Kedatangan Parsial) */}
      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === 'ORDER' ? 'NONE' : 'ORDER')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activePanel === 'ORDER'
                  ? 'bg-[#0B1F30] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:border-[#0B1F30] hover:text-[#0B1F30]'
              }`}
            >
              <PackagePlus className="h-3.5 w-3.5" />
              Input Rekapan Pembelian P2B
            </button>

            <button
              type="button"
              onClick={() => {
                if (activePanel === 'ARRIVAL') {
                  setActivePanel('NONE');
                } else {
                  if (!selectedArrivalGroupKey && incompleteGroups[0]) {
                    handleSwitchArrivalGroup(incompleteGroups[0].groupKey);
                  }
                  setActivePanel('ARRIVAL');
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activePanel === 'ARRIVAL'
                  ? 'bg-[#087E8B] text-white'
                  : 'border border-[#087E8B]/40 bg-[#087E8B]/5 text-[#087E8B] hover:bg-[#087E8B] hover:text-white'
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              Input Barang Sampai Sebagian ({incompleteGroups.length} PP Kurang)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRefModalTab('OK');
                setRefModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Ref. Kode OK ({dataset.masterOK.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setRefModalTab('APD');
                setRefModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Ref. Kode APD ({dataset.masterAPD.length})
            </button>
          </div>
        </div>
      )}

      {/* Panel A: Input Rekapan Pembelian Barang via P2B */}
      {canEdit && activePanel === 'ORDER' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1F30]">
                Input Rekapan Pembelian Barang melalui Departemen P2B
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Catat jumlah permintaan barang yang dipesan ke P2B. Anda dapat menandai pesanan
                sebagai <strong>Belum Datang</strong>, <strong>Sampai Sebagian</strong> (otomatis
                menghitung kekurangan), atau <strong>Lengkap</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('NONE')}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Tutup form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmitOrderForm} className="mt-5 space-y-5">
            {/* Header Fields */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Nomor PP (ke P2B) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={noPP}
                  onChange={(e) => setNoPP(e.target.value)}
                  placeholder="Contoh: 92/III/PP/2026"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Tanggal Pesan / PP <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={tanggalPP}
                  onChange={(e) => setTanggalPP(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Nomor PO P2B (Opsional)
                </label>
                <input
                  type="text"
                  value={noPO}
                  onChange={(e) => setNoPO(e.target.value)}
                  placeholder="Kosongkan jika PO belum terbit"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Vendor / Rekanan P2B (Opsional)
                </label>
                <input
                  type="text"
                  value={vendorP2B}
                  onChange={(e) => setVendorP2B(e.target.value)}
                  placeholder="Mis. PT Mitra Safety Nusantara"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Filter Unit Kerja
                </label>
                <select
                  value={filterUnitKerja}
                  onChange={(e) => handleSelectUnitFilter(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                >
                  <option value="ALL">Semua Unit Kerja ({uniqueUnitKerja.length})</option>
                  {uniqueUnitKerja.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-700">
                  Kode OK <span className="text-red-500">*</span>
                </label>
                <div className="mt-1.5">
                  <SearchableSelect
                    value={kodeOK}
                    options={okDropdownOptions}
                    onChange={handleSelectKodeOk}
                    placeholder="Cari Kode OK atau Unit Kerja..."
                    searchPlaceholder="Ketik Kode OK, Unit, atau PIC..."
                    ariaLabel="Pilih Kode OK Pembelian P2B"
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Uraian Pekerjaan
                </label>
                <input
                  type="text"
                  value={uraianPekerjaan}
                  onChange={(e) => setUraianPekerjaan(e.target.value)}
                  placeholder="Otomatis dari Kode OK"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Estimasi / Bulan (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={estimasiBulan}
                  onChange={(e) => setEstimasiBulan(e.target.value)}
                  placeholder="Opsional"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                />
              </div>
            </div>

            {selectedOK && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-slate-100 py-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5 text-[#087E8B]" />
                  PIC: <strong className="text-slate-900">{selectedOK.PIC_Pengawas || '—'}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Unit: <strong className="text-slate-900">{selectedOK.Unit_Kerja}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Area:{' '}
                  <strong className="text-slate-900">
                    {selectedOK.Area_Kerja || selectedOK.Departemen}
                  </strong>
                </span>
              </div>
            )}

            {/* Multi-Item Order Builder with Initial Delivery Status & Live Shortage */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-[#0B1F30]">
                    Daftar Barang APD yang Dipesan ke P2B
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Masukkan jumlah permintaan (dipesan) dan status kedatangan awal setiap barang.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddOrderItemRow}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F30] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#13324d] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Item Barang
                </button>
              </div>

              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                {orderItems.map((row, index) => {
                  const apd = apdMap.get(row.kode_apd);
                  const arrivedPreview =
                    row.arrivalMode === 'BELUM_DATANG'
                      ? 0
                      : row.arrivalMode === 'LENGKAP'
                        ? row.qty_dipesan
                        : Math.min(row.qty_dipesan, Math.max(0, row.qty_datang_awal));
                  const shortagePreview = Math.max(0, row.qty_dipesan - arrivedPreview);

                  return (
                    <div
                      key={row.rowKey}
                      className="grid grid-cols-1 gap-3 bg-white p-3.5 lg:grid-cols-12 lg:items-center"
                    >
                      <div className="lg:col-span-4">
                        <div className="mb-1 text-[11px] font-medium text-slate-500">
                          #{index + 1} Barang APD
                        </div>
                        <SearchableSelect
                          value={row.kode_apd}
                          options={apdDropdownOptions}
                          onChange={(val) => handleUpdateOrderItemRow(row.rowKey, { kode_apd: val })}
                          placeholder="Pilih Kode & Nama Barang APD..."
                          searchPlaceholder="Cari SKU, Merk, Ukuran..."
                          showGroupTabs
                          ariaLabel={`Barang APD baris ${index + 1}`}
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Qty Dipesan ({apd?.Satuan || 'Unit'})
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={row.qty_dipesan}
                          onChange={(e) =>
                            handleUpdateOrderItemRow(row.rowKey, {
                              qty_dipesan: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs font-bold tabular-nums text-slate-900 focus:border-[#087E8B] focus:outline-none"
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Status Kedatangan Awal
                        </label>
                        <select
                          value={row.arrivalMode}
                          onChange={(e) =>
                            handleUpdateOrderItemRow(row.rowKey, {
                              arrivalMode: e.target.value as InitialArrivalMode,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
                        >
                          <option value="BELUM_DATANG">Belum Datang (0)</option>
                          <option value="SAMPAI_SEBAGIAN">Sampai Sebagian</option>
                          <option value="LENGKAP">Sudah Lengkap</option>
                        </select>
                      </div>

                      <div className="lg:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Sudah Datang
                        </label>
                        {row.arrivalMode === 'SAMPAI_SEBAGIAN' ? (
                          <input
                            type="number"
                            min={0}
                            max={row.qty_dipesan}
                            value={row.qty_datang_awal}
                            onChange={(e) =>
                              handleUpdateOrderItemRow(row.rowKey, {
                                qty_datang_awal: Math.min(
                                  row.qty_dipesan,
                                  Math.max(0, Number(e.target.value) || 0)
                                ),
                              })
                            }
                            className="w-full rounded-lg border border-[#087E8B] bg-teal-50/30 px-3 py-2 font-mono text-xs font-bold tabular-nums text-emerald-800 focus:outline-none"
                          />
                        ) : (
                          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-semibold tabular-nums text-slate-600">
                            {arrivedPreview} {apd?.Satuan || 'Unit'}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:justify-end">
                        <div className="text-right">
                          <div className="text-[11px] text-slate-500">Kekurangan</div>
                          <div
                            className={`font-mono text-sm font-bold tabular-nums ${
                              shortagePreview > 0 ? 'text-red-700' : 'text-emerald-700'
                            }`}
                          >
                            {shortagePreview > 0 ? `-${shortagePreview}` : '0 (Lengkap)'}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveOrderItemRow(row.rowKey)}
                          disabled={orderItems.length <= 1}
                          className="rounded-md p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
                          aria-label="Hapus item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Order Form Totals Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-2.5 text-xs">
                <span className="text-slate-600">
                  Ringkasan Pesanan ({orderItems.length} jenis barang):
                </span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
                  <span className="text-slate-700">
                    Dipesan: <strong className="text-[#0B1F30]">{orderFormTotals.ordered}</strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-emerald-700">
                    Datang Awal: <strong>{orderFormTotals.arrived}</strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span
                    className={
                      orderFormTotals.shortage > 0
                        ? 'font-bold text-red-700'
                        : 'font-bold text-emerald-700'
                    }
                  >
                    Kekurangan: {orderFormTotals.shortage > 0 ? `-${orderFormTotals.shortage}` : '0'}
                  </span>
                </div>
              </div>
            </div>

            {/* Side-by-Side Document Upload (Foto Kamera HP -> Otomatis PDF) */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <DocumentCameraPdfPicker
                docType="PP"
                title="Upload Dokumen PP ke P2B (Foto Kamera HP → PDF)"
                subtitle="Foto langsung dari kamera HP atau pilih file; otomatis tersimpan sebagai PDF di folder 01_Dokumen_PP_P2B"
                value={filePP}
                onChange={(f) => setFilePP(f)}
                docNumber={noPP || 'PP'}
                tanggal={tanggalPP}
                kodeOk={kodeOK}
                unitKerja={selectedOK?.Unit_Kerja}
                resetSignal={fileInputKey}
                accent="navy"
              />

              <DocumentCameraPdfPicker
                docType="RIKSAMA"
                title="Upload BA Riksama (jika sudah ada barang datang)"
                subtitle="Foto langsung dari kamera HP jadi PDF & tersimpan rapi di folder 02_BA_Riksama_K3"
                value={fileRiksama}
                onChange={(f) => {
                  setFileRiksama(f);
                  if (f) setVerifiedHSE(true);
                }}
                docNumber={noPP || 'RIKSAMA'}
                tanggal={tanggalPP}
                kodeOk={kodeOK}
                unitKerja={selectedOK?.Unit_Kerja}
                resetSignal={fileInputKey}
                accent="teal"
              />
            </div>

            {orderFormTotals.arrived > 0 && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={verifiedHSE}
                  onChange={(e) => setVerifiedHSE(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#087E8B] focus:ring-[#087E8B]"
                />
                <span>
                  <strong className="text-slate-900">
                    Barang yang sudah datang (+{orderFormTotals.arrived} unit) langsung Lulus
                    Riksama K3:
                  </strong>{' '}
                  Centang agar jumlah yang sudah datang langsung menambah saldo{' '}
                  <strong>Stok Ready</strong>. Kekurangan ({orderFormTotals.shortage} unit) tetap
                  tercatat menunggu kedatangan susulan.
                </span>
              </label>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Upload className="h-3.5 w-3.5 text-slate-400" />
                {isConnectedDrive
                  ? 'Tersinkronisasi otomatis ke Google Sheets & Google Drive.'
                  : 'Tersimpan otomatis di penyimpanan lokal & terhubung ke Stok Masuk dan Cek Stok Ready.'}
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#087E8B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="h-4 w-4" />
                {isSubmitting
                  ? 'Menyimpan...'
                  : `Simpan Rekapan P2B (${orderFormTotals.ordered} Dipesan · Kurang ${orderFormTotals.shortage})`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Panel B: Input Barang Telah Sampai Sebagian / Susulan */}
      {canEdit && activePanel === 'ARRIVAL' && (
        <div ref={arrivalPanelRef} className="rounded-xl border border-[#087E8B]/40 bg-white p-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2 text-[#0B1F30]">
                <Truck className="h-4 w-4 text-[#087E8B]" />
                <h2 className="font-display text-base font-bold">
                  Input Kedatangan Barang P2B (Sampai Sebagian / Susulan)
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Pilih Nomor PP yang masih memiliki kekurangan, masukkan jumlah barang yang baru
                sampai pada tahap ini, lalu sistem akan menghitung sisa kekurangan secara otomatis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('NONE')}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Tutup panel kedatangan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {incompleteGroups.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <div className="mt-2 text-sm font-semibold text-slate-900">
                Seluruh Pesanan P2B Sudah Lengkap
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Tidak ada pesanan barang yang masih memiliki kekurangan. Tambahkan rekapan pembelian
                P2B baru terlebih dahulu jika ada pesanan baru.
              </p>
              <button
                type="button"
                onClick={() => setActivePanel('ORDER')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F30] px-4 py-2 text-xs font-semibold text-white hover:bg-[#13324d]"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                Input Rekapan Pembelian P2B
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitPartialArrival} className="mt-5 space-y-5">
              {/* Select PP & Arrival Metadata */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Pilih Nomor PP P2B yang Datang <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedArrivalGroup?.groupKey || ''}
                    onChange={(e) => handleSwitchArrivalGroup(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  >
                    {incompleteGroups.map((g) => (
                      <option key={g.groupKey} value={g.groupKey}>
                        {g.no_pp} {g.no_po ? `(PO: ${g.no_po})` : ''} — OK {g.kode_ok} · Kurang{' '}
                        {g.totalShortage} dari {g.totalOrdered} unit
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Datang <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={arrivalDate}
                    onChange={(e) => setArrivalDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    No. Surat Jalan
                  </label>
                  <input
                    type="text"
                    value={arrivalSuratJalan}
                    onChange={(e) => setArrivalSuratJalan(e.target.value)}
                    placeholder="Mis. SJ-004/XII"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Catatan Tahap Kedatangan
                  </label>
                  <input
                    type="text"
                    value={arrivalNote}
                    onChange={(e) => setArrivalNote(e.target.value)}
                    placeholder="Mis. Pengiriman parsial tahap 1"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#087E8B] focus:outline-none"
                  />
                </div>
              </div>

              {/* Per-Item Partial Arrival Table */}
              {selectedArrivalGroup && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-600">
                      <strong className="font-mono text-[#0B1F30]">
                        {selectedArrivalGroup.no_pp}
                      </strong>{' '}
                      <span aria-hidden="true">·</span> {selectedArrivalGroup.unit_kerja} (OK{' '}
                      {selectedArrivalGroup.kode_ok})
                      {selectedArrivalGroup.vendor_p2b && (
                        <>
                          {' '}
                          <span aria-hidden="true">·</span> Vendor:{' '}
                          <strong className="text-slate-800">
                            {selectedArrivalGroup.vendor_p2b}
                          </strong>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleFillAllRemainingForArrival}
                        className="rounded-md border border-[#087E8B]/40 bg-[#087E8B]/5 px-2.5 py-1 text-xs font-semibold text-[#087E8B] transition-colors hover:bg-[#087E8B] hover:text-white whitespace-nowrap"
                      >
                        Isi Semua Sisa Kekurangan
                      </button>
                      <button
                        type="button"
                        onClick={() => setArrivalQtyById({})}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                      >
                        Reset 0
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                          <th className="px-3.5 py-2.5">Barang APD</th>
                          <th className="px-3 py-2.5 text-right whitespace-nowrap">Dipesan</th>
                          <th className="px-3 py-2.5 text-right whitespace-nowrap">Sudah Datang</th>
                          <th className="px-3 py-2.5 text-right whitespace-nowrap">
                            Kekurangan Saat Ini
                          </th>
                          <th className="px-3 py-2.5 text-right whitespace-nowrap">
                            Input Baru Datang
                          </th>
                          <th className="px-3.5 py-2.5 text-right whitespace-nowrap">
                            Sisa Kekurangan Baru
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedArrivalGroup.items.map((item) => {
                          const apd = apdMap.get(item.Kode_APD);
                          const ordered = getMasukOrderedQty(item);
                          const arrived = getMasukArrivedQty(item);
                          const shortage = getMasukShortageQty(item);
                          const incoming = Math.max(0, Number(arrivalQtyById[item.ID_Masuk] || 0));
                          const newShortage = Math.max(0, shortage - incoming);

                          return (
                            <tr key={item.ID_Masuk} className="hover:bg-slate-50/70">
                              <td className="px-3.5 py-2.5">
                                <div className="font-semibold text-slate-900">
                                  {apd?.Nama_Product || item.Kode_APD}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  {item.Kode_APD} · {apd?.Satuan || 'Unit'}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-800">
                                {ordered}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-700">
                                {arrived}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-red-700">
                                {shortage > 0 ? `-${shortage}` : '0'}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                {shortage <= 0 ? (
                                  <span className="text-[11px] font-medium text-emerald-700">
                                    Sudah lengkap
                                  </span>
                                ) : (
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <input
                                      type="number"
                                      min={0}
                                      max={shortage}
                                      value={incoming === 0 ? '' : incoming}
                                      placeholder="0"
                                      onChange={(e) => {
                                        const val = Math.min(
                                          shortage,
                                          Math.max(0, Number(e.target.value) || 0)
                                        );
                                        setArrivalQtyById((prev) => ({
                                          ...prev,
                                          [item.ID_Masuk]: val,
                                        }));
                                      }}
                                      className="w-24 rounded-md border border-[#087E8B] bg-white px-2.5 py-1.5 text-right font-mono text-xs font-bold tabular-nums text-[#0B1F30] focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setArrivalQtyById((prev) => ({
                                          ...prev,
                                          [item.ID_Masuk]: shortage,
                                        }))
                                      }
                                      className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
                                      title="Isi sisa kekurangan penuh"
                                    >
                                      Pas ({shortage})
                                    </button>
                                  </div>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-mono font-bold tabular-nums">
                                {shortage <= 0 ? (
                                  <span className="text-emerald-700">0 (Lengkap)</span>
                                ) : newShortage === 0 ? (
                                  <span className="text-emerald-700">0 · Jadi Lengkap</span>
                                ) : (
                                  <span className="text-amber-700">
                                    Kurang {newShortage}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Upload BA Riksama Tahap Ini + Verifikasi */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <DocumentCameraPdfPicker
                  docType="RIKSAMA"
                  title="Upload BA Riksama / Surat Jalan Tahap Ini (Kamera → PDF)"
                  subtitle="Foto surat jalan/BA Riksama langsung jadi PDF di folder 02_BA_Riksama_K3"
                  value={arrivalFileRiksama}
                  onChange={(f) => setArrivalFileRiksama(f)}
                  docNumber={selectedArrivalGroup?.no_pp || 'PARSIAL'}
                  tanggal={arrivalDate}
                  kodeOk={selectedArrivalGroup?.kode_ok}
                  unitKerja={selectedArrivalGroup?.unit_kerja}
                  resetSignal={arrivalFileKey}
                  accent="teal"
                />

                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={arrivalLulusRiksama}
                    onChange={(e) => setArrivalLulusRiksama(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#087E8B] focus:ring-[#087E8B]"
                  />
                  <span>
                    <strong className="text-slate-900">
                      Lulus Riksama K3 (langsung tambah Stok Ready):
                    </strong>{' '}
                    Jumlah yang baru datang akan langsung masuk ke stok siap pakai. Biarkan kosong
                    jika masih perlu pemeriksaan (karantina).
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="font-mono text-xs tabular-nums text-slate-600">
                  Baru datang:{' '}
                  <strong className="text-emerald-700">
                    +{arrivalPreviewSummary.totalNewIncoming} unit
                  </strong>{' '}
                  ({arrivalPreviewSummary.itemCount} item) <span aria-hidden="true">·</span> Sisa
                  kekurangan PP setelah simpan:{' '}
                  <strong
                    className={
                      arrivalPreviewSummary.remainingAfter > 0
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }
                  >
                    {arrivalPreviewSummary.remainingAfter} unit
                  </strong>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || arrivalPreviewSummary.totalNewIncoming <= 0}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#087E8B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                >
                  <Check className="h-4 w-4" />
                  {isSubmitting
                    ? 'Menyimpan...'
                    : `Simpan Kedatangan (+${arrivalPreviewSummary.totalNewIncoming} Unit)`}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Main Monitoring Table: Rekapan Pembelian P2B & Kekurangan Barang */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0B1F30]">
              Rekapan pembelian, kedatangan dan kekurangan barang
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Menampilkan {filteredGroups.length} Nomor PP · Selisih antara jumlah dipesan dan sudah
              datang ditampilkan otomatis sebagai kekurangan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari No. PP, PO, Vendor, Barang..."
                className="w-52 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  ['ALL', 'Semua'],
                  ['KURANG', 'Masih Kurang'],
                  ['SAMPAI_SEBAGIAN', 'Sebagian'],
                  ['BELUM_DATANG', 'Belum Datang'],
                  ['LENGKAP', 'Lengkap'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === val
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0B1F30] hover:text-[#0B1F30] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                <th className="px-4 py-3 whitespace-nowrap">No. PP / PO & Tgl</th>
                <th className="px-3 py-3 whitespace-nowrap">Kode OK & Unit</th>
                <th className="px-3 py-3 whitespace-nowrap">Nama Barang APD</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">Dipesan</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">Sudah Datang</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">Kekurangan</th>
                <th className="px-3 py-3 whitespace-nowrap">Status Kedatangan</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Aksi & Riwayat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Tidak ada rekapan pembelian P2B yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredGroups.map((group) =>
                  group.items.map((item, idx) => {
                    const apd = apdMap.get(item.Kode_APD);
                    const ordered = getMasukOrderedQty(item);
                    const arrived = getMasukArrivedQty(item);
                    const ready = getMasukReadyQty(item);
                    const karantina = getMasukKarantinaQty(item);
                    const shortage = getMasukShortageQty(item);
                    const status = getMasukDeliveryStatus(item);
                    const pct = ordered > 0 ? Math.min(100, Math.round((arrived / ordered) * 100)) : 100;
                    const history = item.Riwayat_Kedatangan || [];
                    const isExpanded = Boolean(expandedHistoryIds[item.ID_Masuk]);
                    const isFirst = idx === 0;
                    const isLast = idx === group.items.length - 1;

                    return (
                      <React.Fragment key={item.ID_Masuk}>
                        <tr
                          className={`${
                            isLast ? 'border-b border-slate-300' : 'border-b border-slate-100'
                          } hover:bg-slate-50/60`}
                        >
                          {/* 1. No. PP / PO / Vendor */}
                          <td className="px-4 py-3 align-top whitespace-nowrap">
                            {isFirst ? (
                              <div>
                                <div className="font-mono font-bold text-[#0B1F30]">
                                  {group.no_pp}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500">
                                  {formatTanggalIndo(group.tanggal_pp)}
                                  {group.no_po ? ` · PO: ${group.no_po}` : ' · Menunggu PO'}
                                </div>
                                {group.vendor_p2b && (
                                  <div className="mt-0.5 text-[11px] font-medium text-slate-600">
                                    Vendor: {group.vendor_p2b}
                                  </div>
                                )}
                                {group.estimasi_bulan ? (
                                  <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-400">
                                    Est: Rp {formatNumberId(group.estimasi_bulan)}
                                  </div>
                                ) : null}
                              </div>
                            ) : (
                              <span className="font-mono text-[11px] text-slate-400">
                                ↳ {group.no_pp}
                              </span>
                            )}
                          </td>

                          {/* 2. Kode OK & Unit */}
                          <td className="px-3 py-3 align-top">
                            <div className="font-mono font-semibold text-slate-800 whitespace-nowrap">
                              OK {group.kode_ok || '—'}
                            </div>
                            <div className="mt-0.5 max-w-[180px] truncate text-[11px] text-slate-500">
                              {okMap.get(String(group.kode_ok))?.Unit_Kerja || group.unit_kerja}
                            </div>
                          </td>

                          {/* 3. Barang APD */}
                          <td className="px-3 py-3 align-top">
                            <div className="font-semibold text-slate-900">
                              {apd?.Nama_Product || item.Kode_APD}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {item.Kode_APD}
                              {apd?.Satuan ? ` · ${apd.Satuan}` : ''}
                            </div>
                          </td>

                          {/* 4. Dipesan (Permintaan) */}
                          <td className="px-3 py-3 text-right align-top font-mono text-sm font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                            {ordered}
                          </td>

                          {/* 5. Sudah Datang */}
                          <td className="px-3 py-3 text-right align-top whitespace-nowrap">
                            <div className="font-mono text-sm font-bold tabular-nums text-emerald-700">
                              {arrived}
                            </div>
                            {arrived > 0 && (
                              <div className="mt-0.5 text-[10px] text-slate-500">
                                {karantina > 0
                                  ? `Ready ${ready} · Karantina ${karantina}`
                                  : `Ready ${ready}`}
                              </div>
                            )}
                          </td>

                          {/* 6. Kekurangan */}
                          <td className="px-3 py-3 text-right align-top whitespace-nowrap">
                            {shortage > 0 ? (
                              <div>
                                <div className="font-mono text-sm font-bold tabular-nums text-red-700">
                                  -{shortage}
                                </div>
                                <div className="mt-0.5 text-[10px] font-medium text-red-600">
                                  Kurang {shortage} {apd?.Satuan || 'unit'}
                                </div>
                              </div>
                            ) : (
                              <div className="font-mono text-sm font-bold tabular-nums text-emerald-700">
                                0
                              </div>
                            )}
                          </td>

                          {/* 7. Status & Progress Bar (Zero-Pill) */}
                          <td className="min-w-[165px] px-3 py-3 align-top">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                              {status === 'LENGKAP' ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Lengkap
                                </span>
                              ) : status === 'SAMPAI_SEBAGIAN' ? (
                                <span className="inline-flex items-center gap-1 text-amber-700">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  Sampai Sebagian
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-slate-600">
                                  <Clock className="h-3.5 w-3.5" />
                                  Belum Datang
                                </span>
                              )}
                              <span className="font-mono tabular-nums text-slate-500">{pct}%</span>
                            </div>

                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full transition-all ${
                                  status === 'LENGKAP'
                                    ? 'bg-emerald-600'
                                    : status === 'SAMPAI_SEBAGIAN'
                                      ? 'bg-amber-500'
                                      : 'bg-slate-300'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>

                          {/* 8. Aksi & Riwayat Kedatangan */}
                          <td className="px-4 py-3 text-right align-top whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {canEdit && shortage > 0 && (
                                <button
                                  type="button"
                                  disabled={isSubmitting}
                                  onClick={() => openArrivalForGroup(group, item.ID_Masuk)}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#087E8B] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-50 whitespace-nowrap"
                                >
                                  <Truck className="h-3 w-3" />
                                  Input Datang
                                </button>
                              )}

                              {(history.length > 0 || arrived > 0) && (
                                <button
                                  type="button"
                                  onClick={() => toggleHistoryExpand(item.ID_Masuk)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:border-slate-400 hover:text-slate-900 whitespace-nowrap"
                                >
                                  Riwayat ({history.length || 1})
                                  {isExpanded ? (
                                    <ChevronUp className="h-3 w-3" />
                                  ) : (
                                    <ChevronDown className="h-3 w-3" />
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Expandable Partial Delivery History Sub-Row */}
                        {isExpanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={8} className="px-6 py-3">
                              <div className="text-[11px] font-semibold text-slate-700">
                                Rincian Kedatangan Bertahap — {apd?.Nama_Product || item.Kode_APD}{' '}
                                ({group.no_pp})
                              </div>

                              {history.length === 0 ? (
                                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                                  <span className="font-mono">
                                    Tahap 1 · {formatTanggalIndo(item.Tanggal_Masuk)}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono font-semibold text-emerald-700">
                                    +{arrived} {apd?.Satuan || 'unit'}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {item.Status_Riksama === 'LULUS_RIKSAMA'
                                      ? 'Lulus Riksama (Stok Ready)'
                                      : 'Menunggu Riksama (Karantina)'}
                                  </span>
                                  {item.Link_BA_Riksama && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <a
                                        href={item.Link_BA_Riksama}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[#087E8B] hover:underline"
                                      >
                                        {item.Nama_File_Riksama || 'BA Riksama'}
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    </>
                                  )}
                                </div>
                              ) : (
                                <div className="mt-2 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
                                  {history.map((h, hIdx) => (
                                    <div
                                      key={h.id}
                                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs"
                                    >
                                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-slate-700">
                                        <span className="font-mono font-semibold text-[#0B1F30]">
                                          Tahap {hIdx + 1}
                                        </span>
                                        <span aria-hidden="true" className="text-slate-300">
                                          ·
                                        </span>
                                        <span className="font-mono text-slate-600">
                                          {formatTanggalIndo(h.tanggal)}
                                        </span>
                                        <span aria-hidden="true" className="text-slate-300">
                                          ·
                                        </span>
                                        <span className="font-mono font-bold text-emerald-700">
                                          +{h.qty_datang} {apd?.Satuan || 'unit'}
                                        </span>
                                        {h.no_surat_jalan && (
                                          <>
                                            <span aria-hidden="true" className="text-slate-300">
                                              ·
                                            </span>
                                            <span className="font-mono text-slate-600">
                                              SJ: {h.no_surat_jalan}
                                            </span>
                                          </>
                                        )}
                                        {h.keterangan && (
                                          <>
                                            <span aria-hidden="true" className="text-slate-300">
                                              ·
                                            </span>
                                            <span className="text-slate-500">{h.keterangan}</span>
                                          </>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-3 text-[11px]">
                                        <span
                                          className={
                                            h.lulus_riksama
                                              ? 'inline-flex items-center gap-1 font-semibold text-emerald-700'
                                              : 'inline-flex items-center gap-1 font-semibold text-amber-700'
                                          }
                                        >
                                          <PackageCheck className="h-3.5 w-3.5" />
                                          {h.lulus_riksama
                                            ? 'Lulus Riksama (Ready)'
                                            : 'Karantina K3'}
                                        </span>
                                        {h.link_riksama && (
                                          <a
                                            href={h.link_riksama}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 font-medium text-[#087E8B] hover:underline"
                                          >
                                            {h.nama_file_riksama || 'Lampiran'}
                                            <ExternalLink className="h-3 w-3" />
                                          </a>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reference Directory Modal */}
      <ReferenceDirectoryModal
        open={refModalOpen}
        initialTab={refModalTab}
        masterOK={dataset.masterOK}
        masterAPD={dataset.masterAPD}
        isBusy={isSubmitting}
        onClose={() => setRefModalOpen(false)}
        onSelectOk={(okRow) => {
          setFilterUnitKerja('ALL');
          handleSelectKodeOk(okRow.Kode_OK);
        }}
        onSelectApd={(apdRow) => {
          setOrderItems((prev) => [
            ...prev,
            {
              rowKey: `p2b-ref-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              kode_apd: apdRow.Kode_APD,
              qty_dipesan: 10,
              arrivalMode: 'BELUM_DATANG',
              qty_datang_awal: 0,
            },
          ]);
        }}
        onSaveOk={onSaveMasterOK}
        onDeleteOk={onDeleteMasterOK}
        onSaveApd={onSaveMasterAPD}
        onDeleteApd={onDeleteMasterAPD}
      />
    </div>
  );
};
