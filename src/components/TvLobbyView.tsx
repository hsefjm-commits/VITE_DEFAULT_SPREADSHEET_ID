import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { MasterOK, RekapCutoffRow } from '../types/hse';
import { resolveApdVisualMeta } from '../utils/apdCatalogImages';

interface TvLobbyViewProps {
  rekapRows: RekapCutoffRow[];
  masterOK?: MasterOK[];
  catalogImages?: Record<string, string>;
  bulan: string;
  onExit: () => void;
}

const ITEMS_PER_CATALOG_SLIDE = 6;
const SCENE_DURATION_SEC = 10;

type BroadcastSlide =
  | { kind: 'catalog_grid'; pageIndex: number; label: string }
  | { kind: 'catalog_spotlight'; label: string }
  | { kind: 'service_standards'; label: string };

const WORKER_STEPS = [
  {
    step: '01',
    title: 'Tunjukkan NIK & Nomor OK Unit Kerja',
    detail:
      'Sampaikan NIK dan Nomor Order Kerja (OK) kepada petugas loket K3 untuk pengecekan kesesuaian matriks bahaya HIRADC.',
  },
  {
    step: '02',
    title: 'Serahkan APD Lama / Rusak',
    detail:
      'Untuk penukaran rutin maupun penggantian rusak, wajib menyerahkan APD lama agar ditarik dan dimusnahkan secara resmi.',
  },
  {
    step: '03',
    title: 'Periksa Kelayakan & Tanda Terima',
    detail:
      'Pastikan ukuran, kelulusan Riksama, dan kondisi fisik APD baru sesuai sebelum menandatangani bukti serah terima.',
  },
];

const HSE_PILLARS = [
  {
    code: 'ISO 45001 · SMK3 6.1.6',
    title: 'Lulus Verifikasi Riksama K3',
    desc: 'Seluruh produk pada katalog Posko K3 telah lulus uji kelayakan fisik dan sertifikasi standar internasional (SNI / ANSI / EN).',
  },
  {
    code: 'ISO 45001 · SMK3 6.1.7',
    title: 'Tepat Guna Sesuai Matriks HIRADC',
    desc: 'Pengambilan dan pemakaian APD wajib mengikuti standar bahaya unit kerja serta Nomor Order Kerja (OK) masing-masing area.',
  },
  {
    code: 'ISO 45001 · SMK3 6.1.8',
    title: 'Penarikan & Pemusnahan APD Rusak',
    desc: 'APD kedaluwarsa atau rusak ditarik dari area operasi dan dicatat status karantina atau pemusnahannya untuk mencegah insiden.',
  },
];

function formatPeriodeId(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}

const ProductPhoto: React.FC<{
  src: string;
  alt: string;
  Icon: React.ComponentType<{ className?: string }>;
  className?: string;
}> = ({ src, alt, Icon, className = 'h-full w-full object-cover' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0F2436] to-[#081521] text-slate-400">
        <Icon className="h-10 w-10 text-[#FFB400]/80" />
        <span className="mt-2 px-3 text-center text-[11px] font-medium text-slate-300 line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const TvLobbyView: React.FC<TvLobbyViewProps> = ({
  rekapRows,
  masterOK = [],
  catalogImages = {},
  bulan,
  onExit,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [autoPlay, setAutoPlay] = useState(true);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const okUnitMap = useMemo(
    () => new Map(masterOK.map((o) => [String(o.Kode_OK), o.Unit_Kerja])),
    [masterOK]
  );

  const sortedRows = useMemo(() => {
    return rekapRows.slice().sort((a, b) => {
      if (a.stok_akhir > 0 && b.stok_akhir <= 0) return -1;
      if (a.stok_akhir <= 0 && b.stok_akhir > 0) return 1;
      return b.stok_akhir - a.stok_akhir;
    });
  }, [rekapRows]);

  const catalogPagesCount = Math.max(1, Math.ceil(sortedRows.length / ITEMS_PER_CATALOG_SLIDE));

  const slides: BroadcastSlide[] = useMemo(() => {
    const list: BroadcastSlide[] = [];
    for (let i = 0; i < catalogPagesCount; i++) {
      list.push({
        kind: 'catalog_grid',
        pageIndex: i,
        label:
          catalogPagesCount > 1
            ? `Katalog APD (${i + 1}/${catalogPagesCount})`
            : 'Katalog Produk APD',
      });
    }
    list.push({
      kind: 'catalog_spotlight',
      label: 'Sorotan Produk & Stok',
    });
    list.push({
      kind: 'service_standards',
      label: 'Alur Loket & Standar K3',
    });
    return list;
  }, [catalogPagesCount]);

  const safeSceneIdx = sceneIdx % slides.length;
  const activeSlide = slides[safeSceneIdx];
  const safeSpotlightIdx = sortedRows.length > 0 ? spotlightIdx % sortedRows.length : 0;
  const spotlightItem = sortedRows[safeSpotlightIdx] || null;

  // Live 1s clock
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Auto-rotating broadcast scene & spotlight rotation
  useEffect(() => {
    if (!autoPlay) return;
    const stepMs = 100;
    const totalMs = SCENE_DURATION_SEC * 1000;
    const timer = setInterval(() => {
      setElapsedMs((prev) => {
        if (prev + stepMs >= totalMs) {
          setSceneIdx((idx) => {
            const next = (idx + 1) % slides.length;
            if (slides[next]?.kind === 'catalog_spotlight' && sortedRows.length > 0) {
              setSpotlightIdx((sp) => (sp + 1) % sortedRows.length);
            }
            return next;
          });
          return 0;
        }
        return prev + stepMs;
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [autoPlay, slides, sortedRows.length]);

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const goToScene = (nextIndex: number) => {
    setSceneIdx((nextIndex + slides.length) % slides.length);
    setElapsedMs(0);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if sandboxed iframe restricts Fullscreen API
    }
  };

  const totalUnitsReady = rekapRows.reduce((sum, r) => sum + Math.max(0, r.stok_akhir), 0);
  const readyTypesCount = rekapRows.filter((r) => r.stok_akhir > 0).length;
  const kritis = rekapRows.filter((r) => r.status === 'CRITICAL LOW' || r.stok_akhir <= 0);
  const totMasuk = rekapRows.reduce((s, r) => s + r.masuk_1_31, 0);
  const totKeluar = rekapRows.reduce((s, r) => s + r.keluar_1_31, 0);
  const totKarantina = rekapRows.reduce((s, r) => s + r.karantina_riksama, 0);

  const timeDisplay = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const dateDisplay = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const periodeLabel = formatPeriodeId(bulan);
  const progressPct = Math.min(100, (elapsedMs / (SCENE_DURATION_SEC * 1000)) * 100);
  const remainingSec = Math.max(1, Math.ceil((SCENE_DURATION_SEC * 1000 - elapsedMs) / 1000));

  const liveStockTickerChunk = sortedRows
    .map(
      (r) =>
        `${r.nama_product.toUpperCase()}: ${r.stok_akhir} ${r.satuan.toUpperCase()} (${
          r.stok_akhir <= 0 ? 'KOSONG' : r.status === 'CRITICAL LOW' ? 'MENIPIS' : 'TERSEDIA'
        })`
    )
    .join('   ·   ');

  const tickerMessage = `KATALOG POSKO APD LIVE (${periodeLabel.toUpperCase()}):   ${liveStockTickerChunk}   ·   WAJIB TUNJUKKAN NIK & NOMOR OK SAAT PENGAMBILAN APD   ·   SERAHKAN APD LAMA UNTUK PENARIKAN RESMI (SMK3 6.1.8)   ·   UTAMAKAN KESELAMATAN — ZERO ACCIDENT   `;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#06131E] text-slate-100 lg:h-screen lg:overflow-hidden">
      {/* 1. Compact Broadcast Top Bar */}
      <header className="shrink-0 border-b border-slate-800/90 bg-[#0A1E2F] px-6 py-3 lg:px-8">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#FFB400]/30 bg-[#FFB400]/10">
              <ShieldCheck className="h-6 w-6 text-[#FFB400]" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-white lg:text-xl">
                Katalog Posko Informasi APD — Kantor HSE K3
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                <span>Standar Manajemen APD Internasional</span>
                <span aria-hidden="true">·</span>
                <span>ISO 45001:2018 & SMK3 PP No. 50/2012</span>
                <span aria-hidden="true">·</span>
                <span>Periode {periodeLabel}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="font-mono text-xl font-bold leading-none tabular-nums text-white lg:text-2xl">
                {timeDisplay}{' '}
                <span className="text-[11px] font-semibold text-[#FFB400]">WIB</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">{dateDisplay}</div>
            </div>

            <div className="hidden h-8 w-px bg-slate-800 sm:block" />

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoPlay((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D2538] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                {autoPlay ? (
                  <Pause className="h-3.5 w-3.5 text-[#FFB400]" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-emerald-400" />
                )}
                <span>{autoPlay ? 'Auto Jalan' : 'Dijeda'}</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D2538] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                title={isFullscreen ? 'Keluar layar penuh' : 'Mode layar penuh TV'}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden xl:inline">
                  {isFullscreen ? 'Normal' : 'Layar Penuh'}
                </span>
              </button>

              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB400] px-3.5 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Keluar TV
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 2. Unified Live KPI Strip + Scene Switcher + Countdown Bar */}
      <div className="shrink-0 border-b border-slate-800/80 bg-[#081927] px-6 py-2.5 lg:px-8">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <div className="flex items-baseline gap-2">
              <span className="text-slate-400">Siap Ambil:</span>
              <span className="font-mono text-lg font-bold tabular-nums text-emerald-400">
                {totalUnitsReady}
              </span>
              <span className="text-slate-300">unit</span>
            </div>
            <span className="text-slate-700" aria-hidden="true">
              |
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-slate-400">Katalog Ready:</span>
              <span className="font-mono text-base font-bold tabular-nums text-white">
                {readyTypesCount}/{rekapRows.length}
              </span>
            </div>
            <span className="hidden text-slate-700 sm:inline" aria-hidden="true">
              |
            </span>
            <div className="hidden items-baseline gap-1.5 sm:flex">
              <span className="text-slate-400">Masuk / Keluar:</span>
              <span className="font-mono text-sm font-bold tabular-nums text-emerald-400">
                +{totMasuk}
              </span>
              <span className="text-slate-600">/</span>
              <span className="font-mono text-sm font-bold tabular-nums text-sky-400">
                -{totKeluar}
              </span>
            </div>
            <span className="hidden text-slate-700 md:inline" aria-hidden="true">
              |
            </span>
            <div className="hidden items-baseline gap-1.5 md:flex">
              <span className="text-slate-400">Stok Menipis:</span>
              <span
                className={`font-mono text-base font-bold tabular-nums ${
                  kritis.length > 0 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {kritis.length} item
              </span>
              {totKarantina > 0 && (
                <span className="font-mono text-[11px] text-slate-400">
                  ({totKarantina} Riksama)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToScene(safeSceneIdx - 1)}
              className="rounded-md border border-slate-700 bg-[#0D2538] p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
              aria-label="Tayangan sebelumnya"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <div className="flex items-center gap-1 rounded-lg bg-[#06131E] p-1">
              {slides.map((s, idx) => (
                <button
                  key={`${s.kind}-${idx}`}
                  type="button"
                  onClick={() => goToScene(idx)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    idx === safeSceneIdx
                      ? 'bg-[#087E8B] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => goToScene(safeSceneIdx + 1)}
              className="rounded-md border border-slate-700 bg-[#0D2538] p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
              aria-label="Tayangan berikutnya"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            {autoPlay && (
              <span className="hidden font-mono text-[11px] tabular-nums text-slate-400 xl:inline">
                {remainingSec}d
              </span>
            )}
          </div>
        </div>

        <div className="mx-auto mt-2 h-0.5 max-w-[1600px] overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full bg-[#FFB400] transition-[width] duration-100 ease-linear"
            style={{ width: `${autoPlay ? progressPct : 0}%` }}
          />
        </div>
      </div>

      {/* 3. Single-Screen Main Broadcast Stage */}
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col min-h-0 px-6 py-4 lg:px-8">
        {/* SCENE 1: VISUAL PHOTO CATALOG GRID (6 PRODUCTS PER SCREEN) */}
        {activeSlide.kind === 'catalog_grid' && (
          <section
            key={`scene-catalog-grid-${activeSlide.pageIndex}`}
            className="animate-tv-scene flex flex-1 flex-col min-h-0"
          >
            <div className="mb-3 flex shrink-0 items-end justify-between gap-4">
              <div>
                <div className="font-mono text-xs font-semibold text-[#FFB400]">
                  TAYANGAN {safeSceneIdx + 1} / {slides.length} · KATALOG VISUAL APD POSKO K3
                </div>
                <h2 className="font-display text-xl font-bold text-white lg:text-2xl">
                  Katalog Produk APD Siap Ambil di Kantor K3
                </h2>
              </div>
              <div className="text-right text-xs text-slate-300">
                Produk{' '}
                <span className="font-mono font-semibold text-white">
                  {sortedRows.length === 0
                    ? 0
                    : activeSlide.pageIndex * ITEMS_PER_CATALOG_SLIDE + 1}
                  –
                  {Math.min(
                    (activeSlide.pageIndex + 1) * ITEMS_PER_CATALOG_SLIDE,
                    sortedRows.length
                  )}
                </span>{' '}
                dari <span className="font-mono font-semibold text-white">{sortedRows.length}</span>{' '}
                jenis APD
              </div>
            </div>

            <div className="grid flex-1 min-h-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:grid-rows-2">
              {sortedRows
                .slice(
                  activeSlide.pageIndex * ITEMS_PER_CATALOG_SLIDE,
                  activeSlide.pageIndex * ITEMS_PER_CATALOG_SLIDE + ITEMS_PER_CATALOG_SLIDE
                )
                .map((item) => {
                  const visual = resolveApdVisualMeta(
                    item.kode_apd,
                    item.nama_product,
                    catalogImages
                  );
                  const isEmpty = item.stok_akhir <= 0;
                  const isLow = item.status === 'CRITICAL LOW' && !isEmpty;

                  const statusText = isEmpty
                    ? 'STOK KOSONG'
                    : isLow
                      ? 'STOK MENIPIS'
                      : 'TERSEDIA';
                  const statusColor = isEmpty
                    ? 'text-red-400'
                    : isLow
                      ? 'text-amber-400'
                      : 'text-emerald-400';
                  const barColor = isEmpty
                    ? 'bg-red-500'
                    : isLow
                      ? 'bg-amber-400'
                      : 'bg-emerald-400';

                  const maxGauge = Math.max(item.stok_minimum * 2.5, item.stok_akhir, 10);
                  const fillPct = isEmpty
                    ? 0
                    : Math.min(100, Math.max(10, Math.round((item.stok_akhir / maxGauge) * 100)));

                  const combinedOks = Array.from(
                    new Set([
                      ...item.order_ok_list.map((o) => o.kode_ok),
                      ...item.hiradc_ok_list,
                    ])
                  );

                  const itemGlobalIdx = sortedRows.findIndex((r) => r.kode_apd === item.kode_apd);

                  return (
                    <article
                      key={item.kode_apd}
                      onClick={() => {
                        if (itemGlobalIdx >= 0) {
                          setSpotlightIdx(itemGlobalIdx);
                          const spotSlideIdx = slides.findIndex(
                            (s) => s.kind === 'catalog_spotlight'
                          );
                          if (spotSlideIdx >= 0) goToScene(spotSlideIdx);
                        }
                      }}
                      className={`group flex min-h-0 cursor-pointer flex-col overflow-hidden rounded-xl border transition-colors ${
                        isEmpty
                          ? 'border-red-500/40 bg-[#151824]'
                          : isLow
                            ? 'border-amber-500/40 bg-[#0F2030]'
                            : 'border-slate-700/80 bg-[#0C2031] hover:border-[#087E8B]'
                      }`}
                    >
                      {/* Upper Visual Catalog Studio Image */}
                      <div className="relative flex-1 min-h-[120px] w-full overflow-hidden bg-[#081520]">
                        <ProductPhoto
                          src={visual.imageSrc}
                          alt={item.nama_product}
                          Icon={visual.Icon}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C2031] via-[#0C2031]/15 to-transparent" />

                        {/* Measured Scrim Caption at Bottom of Image */}
                        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 px-4 pb-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-slate-200 truncate">
                              {visual.label} · {visual.standard}
                            </div>
                          </div>
                          <span className={`shrink-0 font-mono text-[11px] font-bold ${statusColor}`}>
                            {statusText}
                          </span>
                        </div>
                      </div>

                      {/* Lower Catalog Specs & Big Ready Number */}
                      <div className="shrink-0 space-y-2.5 px-4 pb-3.5 pt-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-bold leading-snug text-white truncate">
                              {item.nama_product}
                            </h3>
                            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-300 truncate">
                              <span>{item.merk_tipe}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-slate-400">{item.kode_apd}</span>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <div
                              className={`font-mono text-3xl font-bold leading-none tabular-nums ${statusColor}`}
                            >
                              {item.stok_akhir}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-300">
                              {item.satuan}
                            </div>
                          </div>
                        </div>

                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                          <span className="truncate">
                            {combinedOks.length > 0 ? (
                              <>
                                Peruntukan:{' '}
                                <strong className="font-mono text-white">
                                  {combinedOks
                                    .slice(0, 3)
                                    .map((c) => `OK ${c}`)
                                    .join(', ')}
                                </strong>
                              </>
                            ) : (
                              'Seluruh unit operasi'
                            )}
                          </span>
                          <span className="shrink-0 font-mono tabular-nums text-slate-400">
                            Min. {item.stok_minimum}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
            </div>
          </section>
        )}

        {/* SCENE 2: FEATURED PRODUCT SPOTLIGHT + VISUAL QUICK CATALOG LIST */}
        {activeSlide.kind === 'catalog_spotlight' && spotlightItem && (
          <section
            key={`scene-spotlight-${spotlightItem.kode_apd}`}
            className="animate-tv-scene flex flex-1 flex-col min-h-0"
          >
            <div className="mb-3 flex shrink-0 items-end justify-between gap-4">
              <div>
                <div className="font-mono text-xs font-semibold text-[#FFB400]">
                  TAYANGAN {safeSceneIdx + 1} / {slides.length} · SOROTAN PRODUK KATALOG APD
                </div>
                <h2 className="font-display text-xl font-bold text-white lg:text-2xl">
                  Detail Visual Produk & Ketersediaan Stok Posko K3
                </h2>
              </div>
              <div className="font-mono text-xs text-slate-300">
                Sorotan {safeSpotlightIdx + 1} / {sortedRows.length}
              </div>
            </div>

            {(() => {
              const visual = resolveApdVisualMeta(
                spotlightItem.kode_apd,
                spotlightItem.nama_product,
                catalogImages
              );
              const isEmpty = spotlightItem.stok_akhir <= 0;
              const isLow = spotlightItem.status === 'CRITICAL LOW' && !isEmpty;
              const statusText = isEmpty
                ? 'STOK KOSONG — MENUNGGU PENGADAAN'
                : isLow
                  ? 'STOK MENIPIS — PROSES RESTOCK PIC APD'
                  : 'TERSEDIA — SIAP AMBIL DI LOKET K3';
              const statusColor = isEmpty
                ? 'text-red-400'
                : isLow
                  ? 'text-amber-400'
                  : 'text-emerald-400';

              const combinedOks = Array.from(
                new Set([
                  ...spotlightItem.order_ok_list.map((o) => o.kode_ok),
                  ...spotlightItem.hiradc_ok_list,
                ])
              );

              return (
                <div className="grid flex-1 min-h-0 grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left 7 Cols: Large Studio Featured PPE Card */}
                  <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-[#0C2031] lg:col-span-7">
                    <div className="relative flex-1 min-h-[220px] w-full overflow-hidden bg-[#081520]">
                      <ProductPhoto
                        src={visual.imageSrc}
                        alt={spotlightItem.nama_product}
                        Icon={visual.Icon}
                        className="h-full w-full object-cover"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C2031] via-[#0C2031]/20 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 px-6 pb-4">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                          <span className="font-semibold text-[#FFB400]">{visual.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{visual.standard}</span>
                        </div>
                        <h3 className="mt-1 font-display text-2xl font-bold text-white lg:text-3xl">
                          {spotlightItem.nama_product}
                        </h3>
                      </div>
                    </div>

                    <div className="shrink-0 space-y-4 px-6 pb-6 pt-3">
                      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
                        <div>
                          <div className="text-xs text-slate-400">Merk / Tipe & Kode Katalog</div>
                          <div className="mt-1 text-base font-semibold text-white">
                            {spotlightItem.merk_tipe}{' '}
                            <span className="font-mono text-sm font-normal text-slate-400">
                              · {spotlightItem.kode_apd}
                            </span>
                          </div>
                          <div className={`mt-1.5 font-mono text-xs font-bold ${statusColor}`}>
                            {statusText}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-xs text-slate-400">Stok Siap Ambil</div>
                          <div className="mt-0.5 flex items-baseline justify-end gap-2">
                            <span
                              className={`font-mono text-5xl font-bold leading-none tabular-nums ${statusColor}`}
                            >
                              {spotlightItem.stok_akhir}
                            </span>
                            <span className="font-mono text-sm text-slate-300">
                              {spotlightItem.satuan}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                        <div>
                          <div className="text-slate-400">Batas Minimum</div>
                          <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-white">
                            {spotlightItem.stok_minimum} {spotlightItem.satuan}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Masuk Bulan Ini</div>
                          <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-emerald-400">
                            +{spotlightItem.masuk_1_31}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Keluar Bulan Ini</div>
                          <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-sky-400">
                            -{spotlightItem.keluar_1_31}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Antrean Riksama</div>
                          <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#FFB400]">
                            {spotlightItem.karantina_riksama}
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-slate-800 pt-3 text-xs text-slate-300">
                        <span className="text-slate-400">Peruntukan Unit Kerja / Nomor OK: </span>
                        <span className="font-medium text-white">
                          {combinedOks.length > 0
                            ? combinedOks
                                .map((c) =>
                                  okUnitMap.get(c) ? `OK ${c} (${okUnitMap.get(c)})` : `OK ${c}`
                                )
                                .join('  ·  ')
                            : 'Seluruh unit operasional'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right 5 Cols: Quick Visual Catalog List with Studio Thumbnails */}
                  <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0C1F30] lg:col-span-5">
                    <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-5 py-3.5">
                      <h3 className="font-display text-sm font-bold text-white">
                        Seluruh Katalog APD Posko K3
                      </h3>
                      <span className="font-mono text-xs text-slate-400">
                        {sortedRows.length} Produk
                      </span>
                    </div>

                    <div className="flex-1 divide-y divide-slate-800/80 overflow-y-auto">
                      {sortedRows.map((row, idx) => {
                        const rowVis = resolveApdVisualMeta(
                          row.kode_apd,
                          row.nama_product,
                          catalogImages
                        );
                        const isSelected = idx === safeSpotlightIdx;
                        const rowEmpty = row.stok_akhir <= 0;
                        const rowLow = row.status === 'CRITICAL LOW' && !rowEmpty;
                        const rowColor = rowEmpty
                          ? 'text-red-400'
                          : rowLow
                            ? 'text-amber-400'
                            : 'text-emerald-400';
                        return (
                          <button
                            key={row.kode_apd}
                            type="button"
                            onClick={() => {
                              setSpotlightIdx(idx);
                              setElapsedMs(0);
                            }}
                            className={`flex w-full items-center gap-3.5 px-5 py-3 text-left transition-colors ${
                              isSelected ? 'bg-[#087E8B]/20' : 'hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-700/80 bg-[#081520]">
                              <ProductPhoto
                                src={rowVis.imageSrc}
                                alt={row.nama_product}
                                Icon={rowVis.Icon}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-semibold text-white">
                                {row.nama_product}
                              </div>
                              <div className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                                {row.kode_apd} · {row.merk_tipe}
                              </div>
                            </div>
                            <div className="shrink-0 text-right font-mono">
                              <div className={`text-xl font-bold leading-none tabular-nums ${rowColor}`}>
                                {row.stok_akhir}
                              </div>
                              <div className="mt-0.5 text-[10px] text-slate-400">{row.satuan}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>
        )}

        {/* SCENE 3: WORKER COUNTER SERVICE GUIDE & INTERNATIONAL K3 STANDARDS */}
        {activeSlide.kind === 'service_standards' && (
          <section
            key="scene-standards"
            className="animate-tv-scene flex flex-1 flex-col min-h-0"
          >
            <div className="mb-3 flex shrink-0 items-end justify-between gap-4">
              <div>
                <div className="font-mono text-xs font-semibold text-[#FFB400]">
                  TAYANGAN {safeSceneIdx + 1} / {slides.length} · PANDUAN PEKERJA & STANDAR K3
                </div>
                <h2 className="font-display text-xl font-bold text-white lg:text-2xl">
                  Prosedur Pengambilan APD & Standar Pengelolaan K3 Internasional
                </h2>
              </div>
              <div className="font-mono text-xs text-slate-300">
                ISO 45001:2018 · PP No. 50/2012
              </div>
            </div>

            <div className="grid flex-1 min-h-0 grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left 6 Cols: 3-Step Counter Procedure */}
              <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0C1F30] p-7 lg:col-span-6">
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    Alur Layanan Pengambilan APD di Loket K3
                  </h3>
                  <p className="mt-1 text-sm text-slate-300">
                    Ikuti 3 langkah berikut untuk mempercepat pelayanan pekerja di Posko APD.
                  </p>

                  <ol className="mt-6 divide-y divide-slate-800">
                    {WORKER_STEPS.map((item) => (
                      <li
                        key={item.step}
                        className="flex items-start gap-4 py-4 first:pt-1 last:pb-0"
                      >
                        <span className="font-mono text-2xl font-bold leading-none text-[#FFB400]">
                          {item.step}
                        </span>
                        <div>
                          <div className="text-base font-bold text-white">{item.title}</div>
                          <p className="mt-1 text-sm leading-relaxed text-slate-300">
                            {item.detail}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Compact Restock Notice at Footer of Left Panel */}
                <div className="mt-4 border-t border-slate-800 pt-4">
                  {kritis.length === 0 ? (
                    <div className="flex items-center gap-2 text-xs text-emerald-400">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Seluruh produk katalog APD dalam kondisi stok aman.</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-amber-400">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        Dalam proses pengisian ulang PIC APD:{' '}
                        <strong className="text-white">
                          {kritis.map((k) => k.nama_product).join(', ')}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Right 6 Cols: 3 International HSE Compliance Pillars */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-6">
                {HSE_PILLARS.map((pillar) => (
                  <article
                    key={pillar.code}
                    className="flex flex-1 flex-col justify-center rounded-xl border border-slate-800 bg-[#0C1F30] px-7 py-5"
                  >
                    <div className="font-mono text-xs font-semibold text-[#FFB400]">
                      {pillar.code}
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-white">
                      {pillar.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{pillar.desc}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* 4. Continuous Running Stock & Safety Broadcast Ticker */}
      <footer className="shrink-0 overflow-hidden bg-[#FFB400] py-2.5 text-sm font-bold tracking-wide text-slate-950">
        <div className="animate-hse-ticker">
          <span className="pr-16">{tickerMessage}</span>
          <span className="pr-16">{tickerMessage}</span>
        </div>
      </footer>
    </div>
  );
};
