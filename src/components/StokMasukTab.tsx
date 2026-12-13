import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileCheck2,
  FileText,
  MapPin,
  Plus,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  Truck,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { HseDataset, MasterAPD, MasterOK, PermintaanStok, TransaksiMasuk } from '../types/hse';
import {
  getMasukArrivedQty,
  getMasukOrderedQty,
  getMasukShortageQty,
} from '../utils/hseCalculations';
import { convertImagesToStampedPdfFile, isImageFile } from '../utils/cameraToPdf';
import { DocumentCameraPdfPicker } from './DocumentCameraPdfPicker';
import { ReferenceDirectoryModal } from './ReferenceDirectoryModal';
import { SearchableOption, SearchableSelect } from './SearchableSelect';

export interface StokMasukItemInput {
  kode_apd: string;
  qty_masuk: number;
  qty_dipesan?: number;
}

export interface StokMasukSubmitInput {
  tanggal_masuk: string;
  no_pp: string;
  no_po: string;
  vendor_p2b?: string;
  kode_ok: string;
  departemen: string;
  unit_kerja: string;
  uraian_pekerjaan: string;
  estimasi_bulan?: number;
  point?: string;
  items: StokMasukItemInput[];
  verified_hse: boolean;
  filePP: File | null;
  fileRiksama: File | null;
  linked_request_id?: string;
}

export interface UpdatePpGroupInput {
  entryIds: string[];
  no_pp: string;
  no_po?: string;
  filePP?: File | null;
  fileRiksama?: File | null;
  approveRiksama?: boolean;
}

interface StokMasukTabProps {
  dataset: HseDataset;
  isConnectedDrive: boolean;
  isSubmitting: boolean;
  prefillRequest?: PermintaanStok | null;
  onClearPrefill?: () => void;
  prefillApdKode?: string | null;
  onClearPrefillApd?: () => void;
  onSubmitMasuk: (input: StokMasukSubmitInput, onReset: () => void) => void;
  onUpdatePpGroup: (input: UpdatePpGroupInput) => void;
  onOpenEditReferensi?: () => void;
  onOpenPartialArrivalForPp?: (noPp: string) => void;
  onSaveMasterOK?: (item: MasterOK, originalKode: string | null, onDone: () => void) => void;
  onDeleteMasterOK?: (kodeOk: string) => void;
  onSaveMasterAPD?: (item: MasterAPD, originalKode: string | null, onDone: () => void) => void;
  onDeleteMasterAPD?: (kodeApd: string) => void;
}

interface FormItemRow {
  rowKey: string;
  kode_apd: string;
  qty_masuk: number;
}

interface PpGroup {
  groupKey: string;
  no_pp: string;
  tanggal_pp: string;
  kode_ok: string;
  departemen: string;
  unit_kerja: string;
  uraian_pekerjaan: string;
  estimasi_bulan?: number;
  point: string;
  no_po: string;
  link_pp: string;
  nama_file_pp: string;
  link_riksama: string;
  nama_file_riksama: string;
  allVerified: boolean;
  totalQty: number;
  items: TransaksiMasuk[];
}

function formatNumberId(val?: number): string {
  if (val === undefined || val === null || Number.isNaN(val) || val <= 0) return '—';
  return new Intl.NumberFormat('id-ID').format(val);
}

function formatTanggalIndo(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const StokMasukTab: React.FC<StokMasukTabProps> = ({
  dataset,
  isConnectedDrive,
  isSubmitting,
  prefillRequest,
  onClearPrefill,
  prefillApdKode,
  onClearPrefillApd,
  onSubmitMasuk,
  onUpdatePpGroup,
  onOpenEditReferensi,
  onOpenPartialArrivalForPp,
  onSaveMasterOK,
  onDeleteMasterOK,
  onSaveMasterAPD,
  onDeleteMasterAPD,
}) => {
  const activeMasterOK = useMemo(
    () => dataset.masterOK.filter((o) => o.Status !== 'USANG'),
    [dataset.masterOK]
  );
  const activeMasterAPD = useMemo(
    () => dataset.masterAPD.filter((a) => a.Status !== 'USANG'),
    [dataset.masterAPD]
  );

  const today = new Date().toISOString().slice(0, 10);
  const [tanggal, setTanggal] = useState(today);
  const [noPP, setNoPP] = useState('');
  const [noPO, setNoPO] = useState('');
  const [filterUnitKerja, setFilterUnitKerja] = useState('ALL');
  const [kodeOK, setKodeOK] = useState(activeMasterOK[0]?.Kode_OK || dataset.masterOK[0]?.Kode_OK || '');
  const [uraianPekerjaan, setUraianPekerjaan] = useState(
    activeMasterOK[0]?.Nama_Pekerjaan || dataset.masterOK[0]?.Nama_Pekerjaan || ''
  );
  const lastAutoUraianRef = useRef<string>(
    activeMasterOK[0]?.Nama_Pekerjaan || dataset.masterOK[0]?.Nama_Pekerjaan || ''
  );
  const [estimasiBulan, setEstimasiBulan] = useState('');
  const [pointVal, setPointVal] = useState('');
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [refModalTab, setRefModalTab] = useState<'OK' | 'APD'>('OK');

  const [itemRows, setItemRows] = useState<FormItemRow[]>(() => [
    {
      rowKey: 'item-1',
      kode_apd: activeMasterAPD[0]?.Kode_APD || dataset.masterAPD[0]?.Kode_APD || '',
      qty_masuk: 1,
    },
  ]);

  const [verifiedHSE, setVerifiedHSE] = useState(false);
  const [filePP, setFilePP] = useState<File | null>(null);
  const [fileRiksama, setFileRiksama] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  // Table filter & inline editing states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LULUS' | 'KARANTINA'>('ALL');
  const [editingPoGroupKey, setEditingPoGroupKey] = useState<string | null>(null);
  const [editingPoValue, setEditingPoValue] = useState('');

  // Hidden file pickers for inline per-PP upload (Link PP & Link Riksama side-by-side)
  const inlinePpInputRef = useRef<HTMLInputElement | null>(null);
  const inlineRiksamaInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadGroupRef = useRef<PpGroup | null>(null);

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
        o.Area_Kerja ? o.Area_Kerja : '',
      ]
        .filter(Boolean)
        .join(' · '),
      meta: o.Jumlah_Tenaga !== undefined ? `${o.Jumlah_Tenaga} org` : o.Area_Kerja || '',
      searchText: `${o.Kode_OK} ${o.Unit_Kerja} ${o.Nama_Pekerjaan || ''} ${o.Area_Kerja || ''} ${o.PIC_Pengawas || ''} ${o.No_Badge_Pengawas || ''}`,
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

  const handleSelectKodeOk = (nextOkCode: string) => {
    setKodeOK(nextOkCode);
    const matched = dataset.masterOK.find((o) => String(o.Kode_OK) === String(nextOkCode));
    if (matched) {
      const nextUraian = matched.Nama_Pekerjaan || '';
      setUraianPekerjaan(nextUraian);
      lastAutoUraianRef.current = nextUraian;
    }
  };

  const handleSelectUnitFilter = (nextUnit: string) => {
    setFilterUnitKerja(nextUnit);
    if (nextUnit !== 'ALL') {
      const firstInUnit = activeMasterOK.find((o) => o.Unit_Kerja === nextUnit);
      if (firstInUnit && firstInUnit.Kode_OK !== kodeOK) {
        handleSelectKodeOk(firstInUnit.Kode_OK);
      }
    }
  };

  const okMap = useMemo(
    () => new Map(dataset.masterOK.map((o) => [String(o.Kode_OK), o])),
    [dataset.masterOK]
  );

  const apdMap = useMemo(
    () => new Map(dataset.masterAPD.map((a) => [a.Kode_APD, a])),
    [dataset.masterAPD]
  );

  // Automatically reflect any updates, renames, obsolete status changes, or deletions in Reference Data
  useEffect(() => {
    if (filterUnitKerja !== 'ALL' && !uniqueUnitKerja.includes(filterUnitKerja)) {
      setFilterUnitKerja('ALL');
    }

    if (activeMasterOK.length > 0) {
      const matched = okMap.get(String(kodeOK));
      if (!matched || matched.Status === 'USANG') {
        const replacement =
          matched?.Kode_Pengganti && okMap.get(String(matched.Kode_Pengganti))?.Status !== 'USANG'
            ? okMap.get(String(matched.Kode_Pengganti))!
            : activeMasterOK[0];
        setKodeOK(replacement.Kode_OK);
        const fallbackUraian = replacement.Nama_Pekerjaan || '';
        setUraianPekerjaan(fallbackUraian);
        lastAutoUraianRef.current = fallbackUraian;
      } else {
        const latestUraian = matched.Nama_Pekerjaan || '';
        if (
          latestUraian !== lastAutoUraianRef.current &&
          (uraianPekerjaan === '' || uraianPekerjaan === lastAutoUraianRef.current)
        ) {
          setUraianPekerjaan(latestUraian);
          lastAutoUraianRef.current = latestUraian;
        }
      }
    }

    if (activeMasterAPD.length > 0) {
      setItemRows((prev) =>
        prev.map((row) => {
          const current = row.kode_apd ? apdMap.get(row.kode_apd) : undefined;
          if (current && current.Status !== 'USANG') return row;
          const replacementKode =
            current?.Kode_Pengganti && apdMap.get(current.Kode_Pengganti)?.Status !== 'USANG'
              ? current.Kode_Pengganti
              : activeMasterAPD[0].Kode_APD;
          return { ...row, kode_apd: replacementKode };
        })
      );
    }
  }, [
    activeMasterOK,
    activeMasterAPD,
    uniqueUnitKerja,
    filterUnitKerja,
    kodeOK,
    okMap,
    apdMap,
    uraianPekerjaan,
  ]);

  useEffect(() => {
    if (prefillRequest) {
      setNoPP(prefillRequest.No_PP || '');
      setNoPO(prefillRequest.No_PO || '');
      setKodeOK(prefillRequest.Kode_OK);
      setUraianPekerjaan(prefillRequest.Catatan_Safety || '');
      setItemRows([
        {
          rowKey: `prefill-${prefillRequest.ID_Permintaan}`,
          kode_apd: prefillRequest.Kode_APD,
          qty_masuk: Math.max(1, Number(prefillRequest.Qty_Diminta || 1)),
        },
      ]);
    }
  }, [prefillRequest]);

  useEffect(() => {
    if (prefillApdKode) {
      setItemRows([
        {
          rowKey: `prefill-apd-${Date.now()}`,
          kode_apd: prefillApdKode,
          qty_masuk: 1,
        },
      ]);
      onClearPrefillApd?.();
    }
  }, [prefillApdKode, onClearPrefillApd]);

  const selectedOK = okMap.get(String(kodeOK));

  const handleAddItemRow = () => {
    const usedCodes = new Set(itemRows.map((r) => r.kode_apd));
    const nextApd =
      activeMasterAPD.find((a) => !usedCodes.has(a.Kode_APD))?.Kode_APD ||
      activeMasterAPD[0]?.Kode_APD ||
      '';
    setItemRows((prev) => [
      ...prev,
      {
        rowKey: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kode_apd: nextApd,
        qty_masuk: 1,
      },
    ]);
  };

  const handleRemoveItemRow = (rowKey: string) => {
    setItemRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.rowKey !== rowKey)));
  };

  const handleUpdateItemRow = (rowKey: string, patch: Partial<FormItemRow>) => {
    setItemRows((prev) => prev.map((r) => (r.rowKey === rowKey ? { ...r, ...patch } : r)));
  };

  const totalFormQty = useMemo(
    () => itemRows.reduce((sum, r) => sum + Math.max(0, Number(r.qty_masuk) || 0), 0),
    [itemRows]
  );

  const resetForm = () => {
    setTanggal(today);
    setNoPP('');
    setNoPO('');
    setUraianPekerjaan('');
    setEstimasiBulan('');
    setPointVal('');
    setItemRows([
      {
        rowKey: `item-${Date.now()}`,
        kode_apd: activeMasterAPD[0]?.Kode_APD || '',
        qty_masuk: 1,
      },
    ]);
    setVerifiedHSE(false);
    setFilePP(null);
    setFileRiksama(null);
    setFileInputKey((k) => k + 1);
    onClearPrefill?.();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = itemRows
      .filter((r) => r.kode_apd && Number(r.qty_masuk) > 0)
      .map((r) => ({
        kode_apd: r.kode_apd,
        qty_masuk: Math.max(1, Math.floor(Number(r.qty_masuk))),
      }));

    if (validItems.length === 0) return;

    const parsedEstimasi = estimasiBulan.replace(/[^0-9]/g, '');

    onSubmitMasuk(
      {
        tanggal_masuk: tanggal,
        no_pp: noPP.trim(),
        no_po: noPO.trim(),
        kode_ok: kodeOK,
        departemen: selectedOK?.Departemen || '',
        unit_kerja: selectedOK?.Unit_Kerja || '',
        uraian_pekerjaan: uraianPekerjaan.trim(),
        estimasi_bulan: parsedEstimasi ? Number(parsedEstimasi) : undefined,
        point: pointVal.trim(),
        items: validItems,
        verified_hse: verifiedHSE,
        filePP,
        fileRiksama,
        linked_request_id: prefillRequest?.ID_Permintaan,
      },
      resetForm
    );
  };

  // Group TransaksiMasuk entries by No_PP so multi-item purchases render as grouped spreadsheet rows
  const ppGroups = useMemo<PpGroup[]>(() => {
    const orderedKeys: string[] = [];
    const map = new Map<string, TransaksiMasuk[]>();

    dataset.masuk.forEach((entry) => {
      const normalizedPP = (entry.No_PP || '').trim();
      const key = normalizedPP
        ? `${normalizedPP}__${entry.Kode_OK || ''}`
        : `SINGLE__${entry.ID_Masuk}`;
      if (!map.has(key)) {
        orderedKeys.push(key);
        map.set(key, []);
      }
      map.get(key)!.push(entry);
    });

    return orderedKeys
      .slice()
      .reverse()
      .map((key) => {
        const items = map.get(key)!;
        const first = items[0];
        const linkPP = items.find((i) => i.Link_Bukti_Beli)?.Link_Bukti_Beli || '';
        const namaFilePP = items.find((i) => i.Nama_File_PP)?.Nama_File_PP || '';
        const linkRiksama = items.find((i) => i.Link_BA_Riksama)?.Link_BA_Riksama || '';
        const namaFileRiksama = items.find((i) => i.Nama_File_Riksama)?.Nama_File_Riksama || '';
        const noPo = items.find((i) => i.No_PO)?.No_PO || '';
        const uraian = items.find((i) => i.Uraian_Pekerjaan)?.Uraian_Pekerjaan || '';
        const est = items.find((i) => i.Estimasi_Bulan)?.Estimasi_Bulan;
        const point = items.find((i) => i.Point)?.Point || '';
        const allVerified = items.every((i) => i.Status_Riksama === 'LULUS_RIKSAMA');
        const totalQty = items.reduce((sum, i) => sum + (Number(i.Qty_Masuk) || 0), 0);

        return {
          groupKey: key,
          no_pp: first.No_PP || first.ID_Masuk,
          tanggal_pp: first.Tanggal_Masuk,
          kode_ok: first.Kode_OK,
          departemen: first.Departemen,
          unit_kerja: first.Unit_Kerja,
          uraian_pekerjaan: uraian,
          estimasi_bulan: est,
          point,
          no_po: noPo,
          link_pp: linkPP,
          nama_file_pp: namaFilePP,
          link_riksama: linkRiksama,
          nama_file_riksama: namaFileRiksama,
          allVerified,
          totalQty,
          items,
        };
      });
  }, [dataset.masuk]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ppGroups.filter((g) => {
      if (statusFilter === 'LULUS' && !g.allVerified) return false;
      if (statusFilter === 'KARANTINA' && g.allVerified) return false;
      if (!q) return true;
      const itemMatch = g.items.some((item) => {
        const apd = apdMap.get(item.Kode_APD);
        return (
          item.Kode_APD.toLowerCase().includes(q) ||
          (apd?.Nama_Product || '').toLowerCase().includes(q)
        );
      });
      return (
        g.no_pp.toLowerCase().includes(q) ||
        g.no_po.toLowerCase().includes(q) ||
        g.kode_ok.toLowerCase().includes(q) ||
        g.unit_kerja.toLowerCase().includes(q) ||
        g.uraian_pekerjaan.toLowerCase().includes(q) ||
        itemMatch
      );
    });
  }, [ppGroups, searchQuery, statusFilter, apdMap]);

  const summaryStats = useMemo(() => {
    const totalPP = ppGroups.length;
    const totalLulus = ppGroups.filter((g) => g.allVerified).length;
    const totalMenunggu = totalPP - totalLulus;
    const totalUnitMasuk = dataset.masuk.reduce((sum, m) => sum + (Number(m.Qty_Masuk) || 0), 0);
    return { totalPP, totalLulus, totalMenunggu, totalUnitMasuk };
  }, [ppGroups, dataset.masuk]);

  const triggerInlineUpload = (group: PpGroup, kind: 'PP' | 'RIKSAMA') => {
    pendingUploadGroupRef.current = group;
    if (kind === 'PP') {
      if (inlinePpInputRef.current) {
        inlinePpInputRef.current.value = '';
        inlinePpInputRef.current.click();
      }
    } else {
      if (inlineRiksamaInputRef.current) {
        inlineRiksamaInputRef.current.value = '';
        inlineRiksamaInputRef.current.click();
      }
    }
  };

  const handleInlinePpFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const group = pendingUploadGroupRef.current;
    if (files.length === 0 || !group) return;
    let fileToUpload = files[0];
    if (files.every((f) => isImageFile(f))) {
      fileToUpload = await convertImagesToStampedPdfFile(files, {
        docType: 'PP',
        docNumber: group.no_pp,
        tanggal: group.tanggal_pp,
        kodeOk: group.kode_ok,
        unitKerja: group.unit_kerja,
      });
    }
    onUpdatePpGroup({
      entryIds: group.items.map((i) => i.ID_Masuk),
      no_pp: group.no_pp,
      filePP: fileToUpload,
    });
  };

  const handleInlineRiksamaFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const group = pendingUploadGroupRef.current;
    if (files.length === 0 || !group) return;
    let fileToUpload = files[0];
    if (files.every((f) => isImageFile(f))) {
      fileToUpload = await convertImagesToStampedPdfFile(files, {
        docType: 'RIKSAMA',
        docNumber: group.no_pp,
        tanggal: group.tanggal_pp,
        kodeOk: group.kode_ok,
        unitKerja: group.unit_kerja,
      });
    }
    onUpdatePpGroup({
      entryIds: group.items.map((i) => i.ID_Masuk),
      no_pp: group.no_pp,
      fileRiksama: fileToUpload,
      approveRiksama: true,
    });
  };

  const handleSaveInlinePo = (group: PpGroup) => {
    onUpdatePpGroup({
      entryIds: group.items.map((i) => i.ID_Masuk),
      no_pp: group.no_pp,
      no_po: editingPoValue.trim(),
    });
    setEditingPoGroupKey(null);
    setEditingPoValue('');
  };

  return (
    <div className="space-y-6">
      {/* Hidden File Inputs for Inline Per-PP Document Uploads (auto-converts photos to PDF) */}
      <input
        ref={inlinePpInputRef}
        type="file"
        accept=".pdf,image/*,.xlsx,.xls,.doc,.docx"
        multiple
        onChange={handleInlinePpFileSelected}
        className="hidden"
      />
      <input
        ref={inlineRiksamaInputRef}
        type="file"
        accept=".pdf,image/*,.xlsx,.xls,.doc,.docx"
        multiple
        onChange={handleInlineRiksamaFileSelected}
        className="hidden"
      />

      {/* Compact Top KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Dokumen PP (P2B)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0B1F30]">
            {summaryStats.totalPP}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {dataset.masuk.length} baris item APD tercatat
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Unit Pembelian</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            +{summaryStats.totalUnitMasuk}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Akumulasi seluruh item PP</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Lulus Riksama (Ready)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#087E8B]">
            {summaryStats.totalLulus}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">PP terverifikasi masuk stok</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Menunggu Riksama / PO</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-amber-700">
            {summaryStats.totalMenunggu}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Proses P2B / karantina K3</div>
        </div>
      </div>

      {/* Multi-Item PP Procurement & Side-by-Side Document Upload Form */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1F30]">
              Input Pembelian PP ke Departemen P2B & Update Stok Masuk Multi-Item
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Pilih Unit Kerja / Kode OK dari dropdown referensi otomatis ({dataset.masterOK.length}{' '}
              Kode OK & {dataset.masterAPD.length} SKU APD), tambahkan beberapa item sekaligus, lalu
              unggah Dokumen PP & Riksama secara berdampingan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRefModalTab('OK');
                setRefModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Referensi Kode OK ({dataset.masterOK.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setRefModalTab('APD');
                setRefModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Referensi Kode APD ({dataset.masterAPD.length})
            </button>
            {onOpenEditReferensi && (
              <button
                type="button"
                onClick={onOpenEditReferensi}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#087E8B]/40 bg-[#087E8B]/5 px-3 py-1.5 text-xs font-semibold text-[#087E8B] transition-colors hover:bg-[#087E8B] hover:text-white whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Data Referensi
              </button>
            )}
          </div>
        </div>

        {prefillRequest && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#087E8B]/30 bg-[#087E8B]/5 px-4 py-3 text-xs text-slate-800">
            <span>
              Memproses pengadaan PP untuk permintaan{' '}
              <strong className="font-mono text-[#0B1F30]">{prefillRequest.ID_Permintaan}</strong>{' '}
              dari <strong>{prefillRequest.Pemohon_Nama}</strong> (OK {prefillRequest.Kode_OK} ·{' '}
              {prefillRequest.Qty_Diminta} unit). Anda tetap dapat menambahkan item lain dalam PP
              yang sama.
            </span>
            <button
              type="button"
              onClick={onClearPrefill}
              className="font-semibold text-slate-600 hover:text-slate-900 hover:underline whitespace-nowrap"
            >
              Lepaskan Tautan
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Section 1: Header Pengajuan PP with Smart Cascading Unit Kerja & Searchable Kode OK */}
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
                placeholder="Contoh: 77/III/PP/2026"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Tanggal PP <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">
                Filter Unit Kerja (Opsional)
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
                Kode OK (Cari Kode / Unit / PIC) <span className="text-red-500">*</span>
              </label>
              <div className="mt-1.5">
                <SearchableSelect
                  value={kodeOK}
                  options={okDropdownOptions}
                  onChange={handleSelectKodeOk}
                  placeholder="Cari Kode OK, Unit Kerja, atau PIC..."
                  searchPlaceholder="Ketik Kode OK (mis. 34, PCS14), Unit, atau PIC..."
                  ariaLabel="Pilih Kode OK"
                />
              </div>
            </div>

            {/* Live Auto-Filled Reference Bar for Selected Kode OK */}
            {selectedOK && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 md:col-span-12">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-[#087E8B]" />
                    <span className="text-slate-500">PIC Pengawas:</span>
                    <strong className="text-slate-900">
                      {selectedOK.PIC_Pengawas || '—'}
                    </strong>
                    {selectedOK.No_Badge_Pengawas && (
                      <span className="font-mono text-[11px] text-slate-500">
                        ({selectedOK.No_Badge_Pengawas})
                      </span>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#087E8B]" />
                    <span className="text-slate-500">Area Kerja:</span>
                    <strong className="text-slate-900">
                      {selectedOK.Area_Kerja || selectedOK.Departemen || '—'}
                    </strong>
                  </span>
                </div>
                <div className="inline-flex items-center gap-1.5 font-mono font-semibold tabular-nums text-[#0B1F30] whitespace-nowrap">
                  <Users className="h-3.5 w-3.5 text-[#087E8B]" />
                  <span>
                    Jumlah Tenaga: {selectedOK.Jumlah_Tenaga ?? '—'} orang
                  </span>
                </div>
              </div>
            )}

            <div className="md:col-span-5">
              <label className="block text-xs font-semibold text-slate-700">
                Uraian Pekerjaan (Otomatis dari Kode OK — dapat diedit)
              </label>
              <input
                type="text"
                value={uraianPekerjaan}
                onChange={(e) => setUraianPekerjaan(e.target.value)}
                placeholder="Otomatis terisi sesuai Nama Pekerjaan Kode OK"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700">
                Estimasi / Bulan (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={estimasiBulan}
                onChange={(e) => setEstimasiBulan(e.target.value)}
                placeholder="Contoh: 220855000"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Point (Opsional)
              </label>
              <input
                type="text"
                value={pointVal}
                onChange={(e) => setPointVal(e.target.value)}
                placeholder="Opsional"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nomor PO (Opsional)
              </label>
              <input
                type="text"
                value={noPO}
                onChange={(e) => setNoPO(e.target.value)}
                placeholder="No. PO P2B"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>
          </div>

          {/* Section 2: Multi-Item Barang Builder (Tambah Beberapa Item Sekaligus dalam 1 PP) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <h3 className="text-xs font-bold text-[#0B1F30]">
                  Daftar Item Barang APD dalam Nomor PP Ini
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Cari berdasarkan Kode SKU, Nama APD, Merk, Ukuran, atau filter kategori A–G.
                  Tambahkan beberapa item sekaligus dalam satu PP.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItemRow}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F30] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#13324d] whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Item Barang
              </button>
            </div>

            <div className="space-y-2">
              {itemRows.map((row, index) => {
                const selectedApd = apdMap.get(row.kode_apd);
                return (
                  <div
                    key={row.rowKey}
                    className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-white p-3 md:grid-cols-12 md:items-center"
                  >
                    <div className="font-mono text-xs font-semibold text-slate-400 md:col-span-1">
                      #{index + 1}
                    </div>

                    <div className="md:col-span-7">
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 md:hidden">
                        Kode & Nama Barang APD
                      </label>
                      <SearchableSelect
                        value={row.kode_apd}
                        options={apdDropdownOptions}
                        onChange={(val) => handleUpdateItemRow(row.rowKey, { kode_apd: val })}
                        placeholder="Pilih Kode & Nama Barang APD..."
                        searchPlaceholder="Cari SKU (mis. G.3.3), CHEETAH, UK. 42, Helmet..."
                        showGroupTabs
                        ariaLabel={`Pilih Barang APD baris ${index + 1}`}
                      />
                      {selectedApd && (
                        <div className="mt-1 truncate text-[11px] text-slate-500">
                          {selectedApd.Kategori ? `${selectedApd.Kategori} · ` : ''}
                          {selectedApd.Merk_Tipe}
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-500 md:hidden">
                        Total (Qty)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          required
                          min={1}
                          value={row.qty_masuk}
                          onChange={(e) =>
                            handleUpdateItemRow(row.rowKey, {
                              qty_masuk: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          aria-label={`Jumlah item ${index + 1}`}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs font-semibold text-slate-900 focus:border-[#087E8B] focus:outline-none"
                        />
                        <span className="shrink-0 text-[11px] text-slate-500">
                          {selectedApd?.Satuan || 'Unit'}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-end md:col-span-2">
                      <button
                        type="button"
                        onClick={() => handleRemoveItemRow(row.rowKey)}
                        disabled={itemRows.length <= 1}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
              <span>
                Unit Tujuan: <strong className="text-slate-900">{selectedOK?.Unit_Kerja || '-'}</strong>{' '}
                ({selectedOK?.Area_Kerja || selectedOK?.Departemen || '-'})
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#0B1F30]">
                {itemRows.length} jenis barang · Total +{totalFormQty} unit
              </span>
            </div>
          </div>

          {/* Section 3: Side-by-Side Document Upload with Mobile Camera -> Auto PDF */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <DocumentCameraPdfPicker
              docType="PP"
              title="1. Upload Dokumen PP (Foto Kamera HP → PDF)"
              subtitle="Foto langsung dari HP atau pilih berkas; otomatis jadi PDF A4 & tersimpan di folder 01_Dokumen_PP_P2B"
              value={filePP}
              onChange={(f) => setFilePP(f)}
              docNumber={noPP || 'PP'}
              tanggal={tanggal}
              kodeOk={kodeOK}
              unitKerja={selectedOK?.Unit_Kerja}
              resetSignal={fileInputKey}
              accent="navy"
            />

            <DocumentCameraPdfPicker
              docType="RIKSAMA"
              title="2. Upload Dokumen BA Riksama (Foto Kamera HP → PDF)"
              subtitle="Foto BA Riksama langsung jadi PDF resmi & diarsipkan di folder 02_BA_Riksama_K3"
              value={fileRiksama}
              onChange={(f) => {
                setFileRiksama(f);
                if (f) setVerifiedHSE(true);
              }}
              docNumber={noPP || 'RIKSAMA'}
              tanggal={tanggal}
              kodeOk={kodeOK}
              unitKerja={selectedOK?.Unit_Kerja}
              resetSignal={fileInputKey}
              accent="teal"
            />
          </div>

          {/* Verification Checkbox */}
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={verifiedHSE}
              onChange={(e) => setVerifiedHSE(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#087E8B] focus:ring-[#087E8B]"
            />
            <span>
              <strong className="text-slate-900">
                Barang Sudah Datang & Lulus Riksama K3 (SMK3 6.1.6):
              </strong>{' '}
              Centang jika barang sudah diterima dan lulus pemeriksaan fisik agar seluruh item pada
              PP ini langsung masuk <strong>Stok Ready</strong>. Biarkan kosong jika PP baru
              diajukan ke Departemen P2B (otomatis masuk status Menunggu Riksama).
            </span>
          </label>

          {/* Footer Submit Action */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Upload className="h-3.5 w-3.5 text-slate-400" />
              {isConnectedDrive
                ? 'Dokumen PP & Riksama diunggah otomatis ke folder 01_Stok_Masuk_Riksama di Google Drive.'
                : 'Mode lokal aktif: dokumen dapat dilihat langsung dan akan tersinkronisasi saat Google Drive terhubung.'}
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#087E8B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              {isSubmitting
                ? 'Menyimpan...'
                : `Simpan PP (${itemRows.length} Item · +${totalFormQty} Unit)`}
            </button>
          </div>
        </form>
      </div>

      {/* Spreadsheet-Model Grouped Table: Exact Column Order Matching User Reference */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0B1F30]">
              Daftar Pembelian PP ke Departemen P2B, Nomor PO & Dokumen Riksama
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Menampilkan {filteredGroups.length} Nomor PP · Unggah atau perbarui Dokumen PP, Nomor
              PO, dan Riksama langsung secara berdampingan pada setiap baris PP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari No. PP, Barang, OK, PO..."
                className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  ['ALL', 'Semua'],
                  ['LULUS', 'Lulus Riksama'],
                  ['KARANTINA', 'Menunggu Riksama'],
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
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/90 text-[11px] font-bold tracking-wide text-slate-700 uppercase">
                <th className="border-r border-slate-200 px-3 py-3 whitespace-nowrap">No. PP</th>
                <th className="border-r border-slate-200 px-3 py-3 whitespace-nowrap">
                  Nama Barang
                </th>
                <th className="border-r border-slate-200 px-3 py-3 text-right whitespace-nowrap">
                  Total
                </th>
                <th className="border-r border-slate-200 px-3 py-3 text-center whitespace-nowrap">
                  Kode OK
                </th>
                <th className="border-r border-slate-200 px-3 py-3 whitespace-nowrap">
                  Unit Kerja
                </th>
                <th className="border-r border-slate-200 px-3 py-3 whitespace-nowrap">
                  Uraian Pekerjaan
                </th>
                <th className="border-r border-slate-200 px-3 py-3 text-right whitespace-nowrap">
                  Estimasi/Bulan
                </th>
                <th className="border-r border-slate-200 px-3 py-3 text-right whitespace-nowrap">
                  Point
                </th>
                <th className="border-r border-slate-200 px-3 py-3 whitespace-nowrap">
                  Tanggal PP
                </th>
                <th className="border-r border-slate-200 bg-amber-50/80 px-3 py-3 whitespace-nowrap text-[#0B1F30]">
                  Link PP
                </th>
                <th className="border-r border-slate-200 bg-rose-50/70 px-3 py-3 whitespace-nowrap text-[#0B1F30]">
                  Nomor PO
                </th>
                <th className="bg-teal-50/80 px-3 py-3 whitespace-nowrap text-[#0B1F30]">
                  Link Riksama
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada data pengadaan PP yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredGroups.map((group) => {
                  const rowSpan = group.items.length;
                  const isEditingPo = editingPoGroupKey === group.groupKey;

                  return group.items.map((item, itemIdx) => {
                    const apd = apdMap.get(item.Kode_APD);
                    const isFirst = itemIdx === 0;
                    const isLast = itemIdx === rowSpan - 1;

                    return (
                      <tr
                        key={item.ID_Masuk}
                        className={`${
                          isLast ? 'border-b border-slate-300' : 'border-b border-slate-100'
                        } hover:bg-slate-50/70`}
                      >
                        {/* 1. NO. PP (Grouped) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="border-r border-slate-200 bg-white px-3 py-2.5 align-middle font-mono font-bold text-[#0B1F30] whitespace-nowrap"
                          >
                            <div>{group.no_pp}</div>
                            {rowSpan > 1 && (
                              <div className="mt-0.5 font-sans text-[10px] font-medium text-slate-400">
                                {rowSpan} item · {group.totalQty} unit
                              </div>
                            )}
                          </td>
                        )}

                        {/* 2. NAMA BARANG (Per Item Row) */}
                        <td className="border-r border-slate-200 px-3 py-2 align-middle">
                          <div className="font-medium text-slate-900">
                            {apd?.Nama_Product || item.Kode_APD}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {item.Kode_APD}
                            {apd?.Satuan ? ` · ${apd.Satuan}` : ''}
                          </div>
                        </td>

                        {/* 3. TOTAL (Per Item Row — Shows Partial Arrival & Shortage Automatically) */}
                        <td className="border-r border-slate-200 px-3 py-2 text-right align-middle font-mono tabular-nums whitespace-nowrap">
                          {(() => {
                            const ordered = getMasukOrderedQty(item);
                            const arrived = getMasukArrivedQty(item);
                            const shortage = getMasukShortageQty(item);
                            if (shortage > 0) {
                              return (
                                <div className="space-y-0.5">
                                  <div className="font-bold text-slate-900">
                                    {arrived} / {ordered}
                                  </div>
                                  <div className="font-sans text-[10px] font-semibold text-red-700">
                                    Kurang {shortage}
                                  </div>
                                  {onOpenPartialArrivalForPp && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenPartialArrivalForPp(group.no_pp)}
                                      className="inline-flex items-center gap-1 font-sans text-[10px] font-semibold text-[#087E8B] hover:underline"
                                    >
                                      <Truck className="h-2.5 w-2.5" />
                                      Catat Datang
                                    </button>
                                  )}
                                </div>
                              );
                            }
                            return <span className="font-bold text-slate-900">{ordered}</span>;
                          })()}
                        </td>

                        {/* 4. KODE OK (Grouped) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="border-r border-slate-200 bg-white px-3 py-2.5 text-center align-middle font-mono font-semibold text-slate-800 whitespace-nowrap"
                          >
                            {group.kode_ok || '—'}
                          </td>
                        )}

                        {/* 5. UNIT KERJA (Grouped — reflects live Master OK reference if updated) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="border-r border-slate-200 bg-white px-3 py-2.5 align-middle text-slate-700 min-w-[160px]"
                          >
                            {(() => {
                              const liveOk = okMap.get(String(group.kode_ok));
                              const displayUnit = liveOk?.Unit_Kerja || group.unit_kerja || '—';
                              const displayArea = liveOk?.Area_Kerja || group.departemen || '';
                              return (
                                <>
                                  <div className="font-medium text-slate-800">{displayUnit}</div>
                                  {displayArea && displayArea !== displayUnit && (
                                    <div className="mt-0.5 text-[10px] text-slate-400">
                                      {displayArea}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </td>
                        )}

                        {/* 6. URAIAN PEKERJAAN (Grouped) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="border-r border-slate-200 bg-white px-3 py-2.5 align-middle text-slate-700 min-w-[180px] max-w-[240px]"
                          >
                            {group.uraian_pekerjaan || (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        )}

                        {/* 7. ESTIMASI/BULAN (Grouped) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="border-r border-slate-200 bg-white px-3 py-2.5 text-right align-middle font-mono tabular-nums text-slate-800 whitespace-nowrap"
                          >
                            {formatNumberId(group.estimasi_bulan)}
                          </td>
                        )}

                        {/* 8. POINT (Grouped) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="border-r border-slate-200 bg-white px-3 py-2.5 text-right align-middle font-mono tabular-nums text-slate-600 whitespace-nowrap"
                          >
                            {group.point || <span className="text-slate-300">—</span>}
                          </td>
                        )}

                        {/* 9. TANGGAL PP (Grouped) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="border-r border-slate-200 bg-white px-3 py-2.5 align-middle font-mono text-slate-700 whitespace-nowrap"
                          >
                            {formatTanggalIndo(group.tanggal_pp)}
                          </td>
                        )}

                        {/* 10. LINK PP (Grouped — Side-by-Side Upload Column 1) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="border-r border-slate-200 bg-amber-50/25 px-3 py-2.5 align-middle min-w-[180px]"
                          >
                            <div className="space-y-1.5">
                              {group.link_pp ? (
                                <a
                                  href={group.link_pp}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex max-w-[200px] items-center gap-1 font-medium text-[#0B1F30] underline decoration-slate-300 underline-offset-2 hover:text-[#087E8B]"
                                  title={group.nama_file_pp || 'Buka Dokumen PP'}
                                >
                                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#0B1F30]" />
                                  <span className="truncate">
                                    {group.nama_file_pp || `${group.no_pp}.pdf`}
                                  </span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : group.nama_file_pp ? (
                                <div className="inline-flex max-w-[200px] items-center gap-1 text-slate-700">
                                  <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                  <span className="truncate font-medium">
                                    {group.nama_file_pp}
                                  </span>
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-400">Belum diunggah</div>
                              )}

                              <div>
                                <button
                                  type="button"
                                  disabled={isSubmitting}
                                  onClick={() => triggerInlineUpload(group, 'PP')}
                                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#0B1F30] hover:text-[#0B1F30] disabled:opacity-50 whitespace-nowrap"
                                >
                                  <Upload className="h-3 w-3" />
                                  {group.link_pp || group.nama_file_pp
                                    ? 'Ganti File PP'
                                    : 'Upload PP'}
                                </button>
                              </div>
                            </div>
                          </td>
                        )}

                        {/* 11. NOMOR PO (Grouped — Inline Quick Input/Edit from P2B) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="border-r border-slate-200 bg-rose-50/15 px-3 py-2.5 align-middle min-w-[140px]"
                          >
                            {isEditingPo ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={editingPoValue}
                                  onChange={(e) => setEditingPoValue(e.target.value)}
                                  placeholder="No. PO P2B"
                                  className="w-28 rounded border border-[#087E8B] bg-white px-2 py-1 font-mono text-[11px] text-slate-900 focus:outline-none"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveInlinePo(group)}
                                  className="rounded bg-[#087E8B] p-1 text-white hover:bg-[#066670]"
                                  aria-label="Simpan Nomor PO"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPoGroupKey(null)}
                                  className="rounded border border-slate-200 bg-white p-1 text-slate-500 hover:text-slate-800"
                                  aria-label="Batal"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <div className="font-mono font-semibold text-slate-800 whitespace-nowrap">
                                  {group.no_po || (
                                    <span className="font-sans text-[11px] font-normal text-slate-400">
                                      Menunggu PO
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  disabled={isSubmitting}
                                  onClick={() => {
                                    setEditingPoGroupKey(group.groupKey);
                                    setEditingPoValue(group.no_po);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#087E8B] hover:underline disabled:opacity-50 whitespace-nowrap"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  {group.no_po ? 'Ubah PO' : 'Isi No. PO'}
                                </button>
                              </div>
                            )}
                          </td>
                        )}

                        {/* 12. LINK RIKSAMA (Grouped — Side-by-Side Upload Column 2, Right Next to PP & PO) */}
                        {isFirst && (
                          <td
                            rowSpan={rowSpan}
                            className="bg-teal-50/25 px-3 py-2.5 align-middle min-w-[200px]"
                          >
                            <div className="space-y-1.5">
                              {/* Status indicator */}
                              <div className="flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap">
                                {group.allVerified ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Lulus Riksama
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-amber-700">
                                    <ShieldAlert className="h-3.5 w-3.5" />
                                    Menunggu Riksama
                                  </span>
                                )}
                              </div>

                              {/* Uploaded Riksama Link */}
                              {group.link_riksama ? (
                                <a
                                  href={group.link_riksama}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex max-w-[200px] items-center gap-1 font-medium text-[#087E8B] underline decoration-[#087E8B]/40 underline-offset-2 hover:text-[#066670]"
                                  title={group.nama_file_riksama || 'Buka BA Riksama'}
                                >
                                  <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                                  <span className="truncate">
                                    {group.nama_file_riksama || 'BA-Riksama.pdf'}
                                  </span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : group.nama_file_riksama ? (
                                <div className="inline-flex max-w-[200px] items-center gap-1 text-slate-700">
                                  <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                  <span className="truncate font-medium">
                                    {group.nama_file_riksama}
                                  </span>
                                </div>
                              ) : null}

                              {/* Direct Upload Riksama + Optional Approve Action */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isSubmitting}
                                  onClick={() => triggerInlineUpload(group, 'RIKSAMA')}
                                  className="inline-flex items-center gap-1 rounded border border-[#087E8B]/40 bg-white px-2 py-1 text-[11px] font-semibold text-[#087E8B] transition-colors hover:bg-[#087E8B] hover:text-white disabled:opacity-50 whitespace-nowrap"
                                >
                                  <Upload className="h-3 w-3" />
                                  {group.link_riksama || group.nama_file_riksama
                                    ? 'Ganti Riksama'
                                    : 'Upload Riksama'}
                                </button>

                                {!group.allVerified && (
                                  <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() =>
                                      onUpdatePpGroup({
                                        entryIds: group.items.map((i) => i.ID_Masuk),
                                        no_pp: group.no_pp,
                                        approveRiksama: true,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                                  >
                                    <Check className="h-3 w-3" />
                                    Luluskan
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  });
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reference Directory Modal (147 Kode OK & 94 SKU APD + Inline Edit / Usang / Tambah) */}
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
          setItemRows((prev) => {
            const firstActiveApd = activeMasterAPD[0]?.Kode_APD || dataset.masterAPD[0]?.Kode_APD;
            if (prev.length === 1 && prev[0].kode_apd === firstActiveApd && prev[0].qty_masuk === 1) {
              return [{ ...prev[0], kode_apd: apdRow.Kode_APD }];
            }
            return [
              ...prev,
              {
                rowKey: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                kode_apd: apdRow.Kode_APD,
                qty_masuk: 1,
              },
            ];
          });
        }}
        onSaveOk={onSaveMasterOK}
        onDeleteOk={onDeleteMasterOK}
        onSaveApd={onSaveMasterAPD}
        onDeleteApd={onDeleteMasterAPD}
      />
    </div>
  );
};
