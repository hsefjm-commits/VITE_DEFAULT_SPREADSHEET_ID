import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  FileCheck2,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CameraPdfMeta,
  convertImagesToStampedPdfFile,
  isImageFile,
} from '../utils/cameraToPdf';

interface CapturedPage {
  id: string;
  file: File;
  previewUrl: string;
}

interface DocumentCameraPdfPickerProps {
  docType: 'PP' | 'RIKSAMA';
  title: string;
  subtitle: string;
  value: File | null;
  onChange: (pdfFile: File | null) => void;
  docNumber: string;
  tanggal: string;
  kodeOk?: string;
  unitKerja?: string;
  resetSignal?: number;
  accent?: 'navy' | 'teal';
}

export const DocumentCameraPdfPicker: React.FC<DocumentCameraPdfPickerProps> = ({
  docType,
  title,
  subtitle,
  value,
  onChange,
  docNumber,
  tanggal,
  kodeOk,
  unitKerja,
  resetSignal = 0,
  accent = 'navy',
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [capturedPages, setCapturedPages] = useState<CapturedPage[]>([]);
  const [isConverting, setIsConverting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);

  // Clean up object URLs on reset
  useEffect(() => {
    setCapturedPages((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return [];
    });
    setErrorMsg(null);
  }, [resetSignal]);

  // Keep PDF preview URL synced with current value
  useEffect(() => {
    if (!value) {
      setPdfPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(value);
    setPdfPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [value]);

  const rebuildPdfFromPages = async (pages: CapturedPage[]) => {
    if (pages.length === 0) {
      onChange(null);
      return;
    }
    setIsConverting(true);
    setErrorMsg(null);
    try {
      const meta: CameraPdfMeta = {
        docType,
        docNumber,
        tanggal,
        kodeOk,
        unitKerja,
      };
      const pdfFile = await convertImagesToStampedPdfFile(
        pages.map((p) => p.file),
        meta
      );
      onChange(pdfFile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengonversi foto ke PDF.';
      setErrorMsg(msg);
    } finally {
      setIsConverting(false);
    }
  };

  const handleCameraFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    const newPages: CapturedPage[] = selected.map((file, idx) => ({
      id: `cam-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    const combined = [...capturedPages, ...newPages];
    setCapturedPages(combined);
    await rebuildPdfFromPages(combined);
  };

  const handleRegularFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    // If user picked image(s) via gallery/file browser, convert automatically into PDF!
    const allImages = selected.every((f) => isImageFile(f));
    if (allImages) {
      const newPages: CapturedPage[] = selected.map((file, idx) => ({
        id: `img-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      const combined = [...capturedPages, ...newPages];
      setCapturedPages(combined);
      await rebuildPdfFromPages(combined);
      return;
    }

    // Otherwise user picked a PDF / document directly
    capturedPages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setCapturedPages([]);
    setErrorMsg(null);
    onChange(selected[0]);
  };

  const handleRemovePage = async (pageId: string) => {
    const target = capturedPages.find((p) => p.id === pageId);
    if (target) URL.revokeObjectURL(target.previewUrl);
    const remaining = capturedPages.filter((p) => p.id !== pageId);
    setCapturedPages(remaining);
    await rebuildPdfFromPages(remaining);
  };

  const handleClearAll = () => {
    capturedPages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setCapturedPages([]);
    setErrorMsg(null);
    onChange(null);
  };

  const Icon = docType === 'PP' ? FileText : FileCheck2;
  const primaryBtnClass =
    accent === 'teal'
      ? 'bg-[#087E8B] hover:bg-[#066670] text-white'
      : 'bg-[#0B1F30] hover:bg-[#13324d] text-white';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      {/* Hidden native inputs: Camera Capture (Rear Phone Camera) & Standard File Picker */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        onChange={handleCameraFiles}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,image/*,.xlsx,.xls,.doc,.docx"
        multiple
        onChange={handleRegularFile}
        className="hidden"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className={`h-4 w-4 ${accent === 'teal' ? 'text-[#087E8B]' : 'text-[#0B1F30]'}`} />
          <div>
            <div className="text-xs font-bold text-slate-900">{title}</div>
            <div className="text-[11px] text-slate-500">{subtitle}</div>
          </div>
        </div>
        {(value || capturedPages.length > 0) && (
          <button
            type="button"
            onClick={handleClearAll}
            className="rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
            aria-label={`Hapus file ${docType}`}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Action Buttons: Direct Mobile Camera Capture -> Auto PDF + Standard Upload */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isConverting}
          onClick={() => cameraInputRef.current?.click()}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${primaryBtnClass}`}
        >
          {isConverting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Camera className="h-3.5 w-3.5" />
          )}
          {capturedPages.length > 0 ? 'Tambah Foto Halaman' : 'Foto Kamera HP → PDF'}
        </button>

        <button
          type="button"
          disabled={isConverting}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B] disabled:opacity-50 whitespace-nowrap"
        >
          <Upload className="h-3.5 w-3.5" />
          Pilih PDF / Galeri Foto
        </button>
      </div>

      {/* Multi-Page Camera Thumbnails Strip */}
      {capturedPages.length > 0 && (
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {capturedPages.length} halaman difoto — otomatis digabung menjadi 1 dokumen PDF A4
            </span>
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1 font-semibold text-[#087E8B] hover:underline"
            >
              <Plus className="h-3 w-3" />
              Halaman berikutnya
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {capturedPages.map((page, idx) => (
              <div
                key={page.id}
                className="group relative h-16 w-14 overflow-hidden rounded-md border border-slate-200 bg-slate-100"
              >
                <img
                  src={page.previewUrl}
                  alt={`Halaman ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-0 left-0 right-0 bg-slate-900/75 py-0.5 text-center font-mono text-[9px] font-semibold text-white">
                  Hal {idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemovePage(page.id)}
                  className="absolute right-0.5 top-0.5 rounded bg-red-600/90 p-0.5 text-white opacity-90 hover:bg-red-700"
                  aria-label={`Hapus halaman ${idx + 1}`}
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Resulting Ready PDF Summary */}
      {value && !isConverting && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs">
          <div className="min-w-0">
            <div className="truncate font-semibold text-emerald-900">{value.name}</div>
            <div className="font-mono text-[10px] text-emerald-700">
              Siap unggah PDF · {(value.size / 1024).toFixed(0)} KB
              {capturedPages.length > 0 ? ` · ${capturedPages.length} hal kamera` : ''}
            </div>
          </div>
          {pdfPreviewUrl && (
            <a
              href={pdfPreviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#087E8B] hover:underline whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5" />
              Pratinjau PDF
            </a>
          )}
        </div>
      )}

      {errorMsg && <div className="mt-2 text-xs font-medium text-red-600">{errorMsg}</div>}
    </div>
  );
};
