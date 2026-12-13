import React, { useState } from 'react';
import { ExternalLink, FileDown, FileText, UploadCloud } from 'lucide-react';
import { HseDataset, UserRole } from '../types/hse';

interface PdfTabProps {
  userRole: UserRole;
  dataset: HseDataset;
  isConnectedDrive: boolean;
  isBusy: boolean;
  onGenerateRiksamaPdf: (idMasuk: string) => void;
  onGenerateBastPdf: (idKeluar: string) => void;
  onGenerateRekapPdf: () => void;
  onGenerateSmk3ReportPdf: () => void;
}

export const PdfTab: React.FC<PdfTabProps> = ({
  userRole,
  dataset,
  isConnectedDrive,
  isBusy,
  onGenerateRiksamaPdf,
  onGenerateBastPdf,
  onGenerateRekapPdf,
  onGenerateSmk3ReportPdf,
}) => {
  const isSafetyOfficer = userRole === 'SAFETY_OFFICER';
  const distribusiKeluar = dataset.keluar.filter(
    (k) => k.Jenis_Transaksi !== 'PENARIKAN_LANGSUNG'
  );
  const [idMasukInput, setIdMasukInput] = useState(dataset.masuk[0]?.ID_Masuk || '');
  const [idKeluarInput, setIdKeluarInput] = useState(distribusiKeluar[0]?.ID_Keluar || '');

  return (
    <div className="space-y-6">
      {/* Quick banner for monthly cutoff report */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {isSafetyOfficer
              ? 'Cetak Dokumen PDF Resmi Distribusi & Rekap APD'
              : 'Generator Dokumen PDF Resmi Audit SMK3'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isConnectedDrive
              ? 'Setiap PDF resmi otomatis diunduh dan diarsipkan ke folder 03_PDF_Resmi di Google Drive serta tautannya disimpan ke Google Spreadsheet.'
              : 'PDF diunduh langsung ke perangkat Anda. Hubungkan Google Drive pada tab Sinkronisasi untuk pengarsipan cloud otomatis.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isSafetyOfficer && (
            <button
              type="button"
              onClick={onGenerateSmk3ReportPdf}
              disabled={isBusy}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5 text-[#087E8B]" />
              Laporan Audit SMK3 (166)
            </button>
          )}
          <button
            type="button"
            onClick={onGenerateRekapPdf}
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B293C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#133d57] disabled:opacity-60 whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5" />
            Cetak PDF Rekap Cut-Off
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* PDF Berita Acara Riksama */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-slate-900">
            <FileText className="h-4 w-4 text-[#087E8B]" />
            <h3 className="text-sm font-semibold">PDF Berita Acara Riksama (SMK3 6.1.6)</h3>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={idMasukInput}
              onChange={(e) => setIdMasukInput(e.target.value)}
              placeholder="ID_Masuk (contoh: IN-20261201-080000)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
            <button
              type="button"
              disabled={isBusy || !idMasukInput.trim()}
              onClick={() => onGenerateRiksamaPdf(idMasukInput.trim())}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
            >
              {isConnectedDrive ? (
                <UploadCloud className="h-3.5 w-3.5" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              Generate PDF
            </button>
          </div>

          <div className="mt-4 max-h-80 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2.5 font-semibold">ID Masuk</th>
                  <th className="px-3 py-2.5 font-semibold">OK / APD</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 text-right font-semibold">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.masuk.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                      Belum ada transaksi masuk.
                    </td>
                  </tr>
                ) : (
                  dataset.masuk
                    .slice()
                    .reverse()
                    .map((m) => (
                      <tr key={m.ID_Masuk} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2.5 font-mono">
                          <button
                            type="button"
                            onClick={() => setIdMasukInput(m.ID_Masuk)}
                            className="font-semibold text-[#087E8B] hover:underline text-left"
                          >
                            {m.ID_Masuk}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          OK {m.Kode_OK} · <span className="font-mono">{m.Kode_APD}</span>
                        </td>
                        <td className="px-3 py-2.5 text-[11px] font-medium text-slate-600">
                          {m.Status_Riksama === 'LULUS_RIKSAMA' ? 'Lulus' : 'Karantina'}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {m.Link_PDF && (
                              <a
                                href={m.Link_PDF}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 text-emerald-700 hover:underline"
                              >
                                Drive
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onGenerateRiksamaPdf(m.ID_Masuk)}
                              className="font-semibold text-[#087E8B] hover:underline disabled:opacity-50"
                            >
                              Buat
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* PDF Bukti Serah Terima Distribusi */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-slate-900">
            <FileText className="h-4 w-4 text-[#087E8B]" />
            <h3 className="text-sm font-semibold">PDF Bukti Serah Terima Distribusi APD (BAST)</h3>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={idKeluarInput}
              onChange={(e) => setIdKeluarInput(e.target.value)}
              placeholder="ID_Keluar (contoh: OUT-20261202-090000)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#087E8B] focus:outline-none"
            />
            <button
              type="button"
              disabled={isBusy || !idKeluarInput.trim()}
              onClick={() => onGenerateBastPdf(idKeluarInput.trim())}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#087E8B] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066670] disabled:opacity-60 whitespace-nowrap"
            >
              {isConnectedDrive ? (
                <UploadCloud className="h-3.5 w-3.5" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              Generate PDF
            </button>
          </div>

          <div className="mt-4 max-h-80 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2.5 font-semibold">ID Keluar</th>
                  <th className="px-3 py-2.5 font-semibold">NIK / Nama</th>
                  <th className="px-3 py-2.5 font-semibold">APD</th>
                  <th className="px-3 py-2.5 text-right font-semibold">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {distribusiKeluar.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                      Belum ada transaksi distribusi keluar.
                    </td>
                  </tr>
                ) : (
                  distribusiKeluar
                    .slice()
                    .reverse()
                    .map((k) => (
                      <tr key={k.ID_Keluar} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2.5 font-mono">
                          <button
                            type="button"
                            onClick={() => setIdKeluarInput(k.ID_Keluar)}
                            className="font-semibold text-[#087E8B] hover:underline text-left"
                          >
                            {k.ID_Keluar}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          <span className="font-mono">{k.NIK}</span> — {k.Nama_Pekerja}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-700">{k.Kode_APD}</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {k.Link_PDF && (
                              <a
                                href={k.Link_PDF}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 text-emerald-700 hover:underline"
                              >
                                Drive
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onGenerateBastPdf(k.ID_Keluar)}
                              className="font-semibold text-[#087E8B] hover:underline disabled:opacity-50"
                            >
                              Buat
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
