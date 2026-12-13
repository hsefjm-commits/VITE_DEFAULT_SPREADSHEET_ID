import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileDown,
  ShieldCheck,
} from 'lucide-react';
import { AppTab } from '../types/hse';
import { ComplianceStatus, Smk3ComplianceSummary } from '../utils/smk3Compliance';

interface AuditSmk3TabProps {
  summary: Smk3ComplianceSummary;
  bulan: string;
  isBusy: boolean;
  onNavigateTab: (tab: AppTab) => void;
  onExportSmk3ReportPdf: () => void;
}

export const AuditSmk3Tab: React.FC<AuditSmk3TabProps> = ({
  summary,
  bulan,
  isBusy,
  onNavigateTab,
  onExportSmk3ReportPdf,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | ComplianceStatus>('ALL');

  const filteredChecks = useMemo(() => {
    if (statusFilter === 'ALL') return summary.checks;
    return summary.checks.filter((c) => c.status === statusFilter);
  }, [summary.checks, statusFilter]);

  const progressColor =
    summary.compliancePercent >= 85
      ? 'bg-emerald-600'
      : summary.compliancePercent >= 60
        ? 'bg-amber-500'
        : 'bg-red-600';

  return (
    <div className="space-y-6">
      {/* Executive Compliance Overview Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>PP No. 50 Tahun 2012 (Tingkat Lanjutan · 166 Kriteria)</span>
              <span aria-hidden="true">·</span>
              <span>ISO 45001:2018</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-700">Periode {bulan}</span>
            </div>
            <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
              Matriks Kesiapan Audit SMK3 — Domain Pengelolaan APD
            </h2>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">{summary.tierNote}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onExportSmk3ReportPdf}
              disabled={isBusy}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B293C] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#133d57] disabled:opacity-60 whitespace-nowrap"
            >
              <FileDown className="h-4 w-4" />
              {isBusy ? 'Memproses...' : 'Unduh Laporan Audit SMK3 (PDF)'}
            </button>
          </div>
        </div>

        {/* Readiness Progress Bar + 4 Clean Metric Columns */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-xs font-semibold text-slate-800">{summary.tierLabel}</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">
              {summary.compliancePercent}% Kesiapan Bukti Objektif
            </div>
          </div>

          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${progressColor}`}
              style={{ width: `${summary.compliancePercent}%` }}
            />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="border-r border-slate-100 pr-4 last:border-r-0">
              <div className="text-xs text-slate-500">Kriteria Domain APD</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {summary.checks.length}
              </div>
              <div className="text-[11px] text-slate-500">Elemen 2, 4, 5, 6, 7, 10, 11</div>
            </div>

            <div className="border-r border-slate-100 pr-4 last:border-r-0">
              <div className="text-xs text-slate-500">Terpenuhi (Sesuai)</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
                {summary.sesuaiCount}
              </div>
              <div className="text-[11px] text-slate-500">Bukti objektif lengkap</div>
            </div>

            <div className="border-r border-slate-100 pr-4 last:border-r-0">
              <div className="text-xs text-slate-500">Perlu Verifikasi</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-700">
                {summary.perhatianCount}
              </div>
              <div className="text-[11px] text-slate-500">Tindak lanjut preventif</div>
            </div>

            <div>
              <div className="text-xs text-slate-500">Temuan Kritis</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-600">
                {summary.temuanCount}
              </div>
              <div className="text-[11px] text-slate-500">Wajib ditutup sebelum audit</div>
            </div>
          </div>
        </div>
      </div>

      {/* Criteria Matrix Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-[#087E8B]" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Daftar Periksa Bukti Objektif (PP No. 50/2012 & ISO 45001:2018)
              </h3>
              <p className="text-xs text-slate-500">
                Dievaluasi secara otomatis dari transaksi aktual, stok Cut-Off, dan audit log aplikasi.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
            {(
              [
                ['ALL', `Semua (${summary.checks.length})`],
                ['SESUAI', `Sesuai (${summary.sesuaiCount})`],
                ['PERHATIAN', `Perhatian (${summary.perhatianCount})`],
                ['TEMUAN', `Temuan (${summary.temuanCount})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-3 font-semibold">Kriteria & Klausul</th>
                <th className="px-4 py-3 font-semibold">Persyaratan Audit SMK3</th>
                <th className="px-4 py-3 font-semibold">Bukti Objektif Aktual & Rekomendasi</th>
                <th className="px-4 py-3 font-semibold">Capaian</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredChecks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    Tidak ada kriteria pada kategori filter yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredChecks.map((item) => (
                  <tr key={item.code} className="align-top transition-colors hover:bg-slate-50/80">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-mono text-sm font-semibold text-[#0B293C]">
                        SMK3 {item.code}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {item.isoClause}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        Elemen {item.elementNumber}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 max-w-xs">
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      <p className="mt-1 text-slate-600 leading-relaxed">{item.requirement}</p>
                    </td>

                    <td className="px-4 py-3.5 max-w-sm">
                      <div className="font-medium text-slate-800">{item.evidenceSummary}</div>
                      <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">
                        {item.recommendation}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 font-mono font-semibold tabular-nums text-slate-800 whitespace-nowrap">
                      {item.metricValue}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {item.status === 'SESUAI' ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Sesuai
                        </span>
                      ) : item.status === 'PERHATIAN' ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                          <Clock className="h-3.5 w-3.5" />
                          Perhatian
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Temuan
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onNavigateTab(item.targetTab)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#087E8B] hover:text-[#087E8B]"
                      >
                        <span>{item.actionLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reference Benchmark Note for External Audit (PP 50/2012 Lampiran II) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 text-slate-900">
          <ShieldCheck className="h-4 w-4 text-[#087E8B]" />
          <h3 className="text-sm font-semibold">
            Acuan Penilaian Audit Eksternal SMK3 (PP No. 50 Tahun 2012 — 166 Kriteria)
          </h3>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-4 text-xs text-slate-600 md:grid-cols-3">
          <div>
            <div className="font-semibold text-slate-900">0–59% · Tingkat Penilaian Kurang</div>
            <p className="mt-1 leading-relaxed">
              Tindakan pembinaan hukum; temuan ketidaksesuaian mayor wajib segera diperbaiki.
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-900">60–84% · Tingkat Penilaian Baik</div>
            <p className="mt-1 leading-relaxed">
              Diberikan Sertifikat dan Bendera Perak; tingkatkan konsistensi dokumentasi bukti lapangan.
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-900">85–100% · Tingkat Memuaskan</div>
            <p className="mt-1 leading-relaxed">
              Diberikan Sertifikat dan Bendera Emas untuk kategori Tingkat Lanjutan (166 Kriteria).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
