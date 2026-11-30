import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileEdit,
  Globe,
  KeyRound,
  Loader2,
  MapPin,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { SentimentDistributionChart, SentimentTrendChart } from './Charts';
import { PipelineFlowStrip } from './PipelineFlowStrip';
import { AnimatedNumber } from './AnimatedNumber';
import { SCENARIO_PRESETS } from '../data/mockScenarios';
import {
  filterVisibleSourceStatuses,
  isRealSourceVisibleInUI,
} from '../config/platformVisibility';
import {
  ClarificationDraft,
  ComputedAnalytics,
  CycleHistoryEntry,
  GeminiClassifierStatus,
  IntegrationStatusCode,
  MonitoringConfig,
  NavigationTab,
  PipelinePhase,
  RealSourceId,
  SourceConnectionStatus,
} from '../types/sentiment';

interface DashboardViewProps {
  config: MonitoringConfig;
  analytics: ComputedAnalytics;
  pipelinePhase: PipelinePhase;
  cycleNumber: number;
  cycleHistory: CycleHistoryEntry[];
  draft: ClarificationDraft;
  metricResetKey?: number;
  sourceStatuses: SourceConnectionStatus[];
  geminiStatus: GeminiClassifierStatus;
  sentimentEngine: 'gemini' | 'lexicon' | 'lexicon_fallback';
  isLoadingReal: boolean;
  hasSearchedReal: boolean;
  hasMoreRealPages: boolean;
  realError: string | null;
  onUpdateConfig: (patch: Partial<MonitoringConfig>) => void;
  onExecuteRealSearch: (keywordOverride?: string, appendNextPage?: boolean) => void;
  onNavigate: (tab: NavigationTab) => void;
  onSelectTopicFilter: (topic: string) => void;
  onAdvanceStep: () => void;
  onRunAuto: () => void;
  onResetFlow: () => void;
  onContinueMonitoring: () => void;
  onCompleteMonitoring: () => void;
  onRestartNewSession: () => void;
  onExportReport: () => void;
}

function formatDateShortWib(iso?: string, fallbackTime?: string): string {
  if (!iso) return fallbackTime || '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallbackTime || iso;
  return (
    d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }) + ' WIB'
  );
}

const SHORT_SOURCE_LABELS: Record<RealSourceId, string> = {
  google_news: 'Google Berita',
  mastodon: 'Mastodon',
  hacker_news: 'Hacker News',
  youtube: 'YouTube',
  x: 'X',
  instagram: 'Instagram',
  tiktok: 'TikTok',
};

function safeExternalHref(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function getPillBadgeClass(status: IntegrationStatusCode): string {
  switch (status) {
    case 'connected':
      return 'bg-[#4ADE80]/15 text-[#86EFAC]';
    case 'awaiting_credentials':
      return 'bg-[#FACC15]/15 text-[#FDE047]';
    case 'not_configured':
      return 'bg-[#94A3B8]/18 text-[#CBD5E1]';
    case 'access_restricted':
      return 'bg-[#FB923C]/15 text-[#FDBA74]';
    case 'connection_failed':
      return 'bg-[#F87171]/15 text-[#FCA5A5]';
  }
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  config,
  analytics,
  pipelinePhase,
  cycleNumber,
  cycleHistory,
  draft,
  metricResetKey = 0,
  sourceStatuses,
  geminiStatus,
  sentimentEngine,
  isLoadingReal,
  hasSearchedReal,
  hasMoreRealPages,
  realError,
  onUpdateConfig,
  onExecuteRealSearch,
  onNavigate,
  onSelectTopicFilter,
  onAdvanceStep,
  onRunAuto,
  onResetFlow,
  onContinueMonitoring,
  onCompleteMonitoring,
  onRestartNewSession,
  onExportReport,
}) => {
  const isCompleted = pipelinePhase === 'completed';
  const scenarioMeta = SCENARIO_PRESETS[config.scenarioId];

  const [barsMounted, setBarsMounted] = useState<boolean>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setBarsMounted(true);
      return;
    }
    const raf = window.requestAnimationFrame(() => setBarsMounted(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const toggleRealSource = (id: RealSourceId) => {
    const exists = config.realSources.includes(id);
    const next = exists
      ? config.realSources.filter((s) => s !== id)
      : [...config.realSources, id];
    onUpdateConfig({ realSources: next });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onExecuteRealSearch();
  };

  const visibleSourceStatuses = filterVisibleSourceStatuses(sourceStatuses);

  const activeSourceLabel =
    config.mode === 'realtime'
      ? config.realSources
          .filter(isRealSourceVisibleInUI)
          .map((id) => SHORT_SOURCE_LABELS[id])
          .join(', ') || 'Belum dipilih'
      : config.platforms.length > 0
      ? config.platforms.join(', ')
      : 'Belum dipilih';

  const latestFeedItems = analytics.cleanRecords.slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Featured Electric-Blue Liquid Glass Target & Live Search Card */}
      <section className="liquid-glass-hero-card rounded-2xl p-5 sm:p-6 lg:p-7 text-white relative overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#38BDF8]/20 blur-3xl"
        />
        <div className="relative space-y-5">
          {/* Header Row: Prominent Target Title + Uncrowded Wrapping Action Buttons */}
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#DBEAFE]">
                <span className="inline-flex items-center gap-1.5 text-[#7DD3FC]">
                  {config.mode === 'realtime' && <Globe className="h-3.5 w-3.5 shrink-0" />}
                  Siklus #<AnimatedNumber value={cycleNumber} durationMs={450} />
                </span>
                <span aria-hidden="true" className="text-white/35">
                  ·
                </span>
                <span>
                  {config.mode === 'realtime'
                    ? 'Mode Data Nyata (API Resmi)'
                    : `Mode Simulasi (${scenarioMeta.name})`}
                </span>
              </div>

              <h3 className="mt-2 font-heading text-xl sm:text-2xl lg:text-[1.75rem] font-bold leading-[1.25] tracking-[-0.02em] text-white break-words">
                Target Pemantauan:{' '}
                <span className="text-[#BAE6FD]">{config.keyword || '-'}</span>
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 xl:shrink-0 xl:justify-end">
              <button
                type="button"
                onClick={() => onNavigate('simulasi')}
                className="liquid-glass-pill-btn rounded-xl px-4 py-2 text-xs sm:text-sm font-medium text-white whitespace-nowrap"
              >
                Atur Sumber &amp; Mode
              </button>
              <button
                type="button"
                onClick={() => onNavigate('data')}
                className="liquid-glass-pill-btn rounded-xl px-4 py-2 text-xs sm:text-sm font-medium text-white whitespace-nowrap"
              >
                Periksa Data Bersih
              </button>
              <button
                type="button"
                onClick={
                  config.mode === 'realtime' ? () => onExecuteRealSearch() : onRunAuto
                }
                disabled={isLoadingReal}
                className="liquid-glass-active inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap disabled:opacity-55"
              >
                {isLoadingReal ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Mengambil Data...</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>
                      {config.mode === 'realtime' ? 'Perbarui Data Nyata' : 'Jalankan Simulasi'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Separated Metadata Strip: Source, Category, Classification, Monitoring Status */}
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 border-t border-white/15 pt-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="min-w-0">
              <dt className="text-xs font-medium text-[#93C5FD]">Sumber Data</dt>
              <dd className="mt-1 text-sm font-normal leading-snug text-white break-words">
                {activeSourceLabel}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-[#93C5FD]">Kategori</dt>
              <dd className="mt-1 text-sm font-normal leading-snug text-white">
                {config.targetCategory}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-[#93C5FD]">Klasifikasi</dt>
              <dd className="mt-1 text-sm font-normal leading-snug text-[#BAE6FD]">
                {config.mode === 'realtime'
                  ? sentimentEngine === 'gemini'
                    ? `Gemini AI (${geminiStatus.model})`
                    : 'Leksikon Lokal'
                  : 'Simulasi Terstruktur'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-[#93C5FD]">Status Pemantauan</dt>
              <dd
                className={`mt-1 text-sm font-semibold leading-snug transition-colors duration-300 ${
                  analytics.isAlertTriggered ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'
                }`}
              >
                {analytics.isAlertTriggered ? 'Kondisi Krisis (>30%)' : 'Terkendali (<=30%)'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Live Search Form inside Dashboard when in Real Data Mode */}
        {config.mode === 'realtime' && (
          <div className="relative mt-5 border-t border-white/15 pt-5 space-y-3.5">
            <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={config.keyword}
                  onChange={(e) => onUpdateConfig({ keyword: e.target.value })}
                  placeholder="Cari topik publik nyata (mis. Banjir Jakarta, Pendidikan Digital, AI, Transportasi)..."
                  aria-label="Kata kunci pencarian data nyata"
                  className="liquid-glass-input w-full rounded-xl py-2.5 pl-10 pr-4 text-sm placeholder:text-[#94A3B8]"
                />
              </div>
              <button
                type="submit"
                disabled={isLoadingReal || !config.keyword.trim() || config.realSources.length === 0}
                className="liquid-glass-active inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold text-white whitespace-nowrap disabled:opacity-50"
              >
                {isLoadingReal ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Mencari...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    <span>Cari Data Nyata</span>
                  </>
                )}
              </button>
              {hasMoreRealPages && (
                <button
                  type="button"
                  disabled={isLoadingReal}
                  onClick={() => onExecuteRealSearch(undefined, true)}
                  className="liquid-glass-pill-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium text-white whitespace-nowrap disabled:opacity-50"
                >
                  <span>Muat Halaman Berikutnya</span>
                </button>
              )}
            </form>

            {/* Real Source Filter & Live Status Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#BAE6FD] mr-1">Sumber API Resmi:</span>
              {visibleSourceStatuses.map((src) => {
                const active = config.realSources.includes(src.id);
                const isConnected = src.status === 'connected';
                const needsCreds =
                  src.status === 'awaiting_credentials' || src.status === 'not_configured';
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => toggleRealSource(src.id)}
                    aria-pressed={active}
                    title={`${src.statusLabel}: ${src.message}`}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'liquid-glass-active text-white'
                        : 'glass-btn text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <span>{SHORT_SOURCE_LABELS[src.id]}</span>
                    {isConnected && typeof src.fetchedCount === 'number' && active && (
                      <span className="text-[#7DD3FC] tabular-nums">({src.fetchedCount})</span>
                    )}
                    {!isConnected && (
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${getPillBadgeClass(
                          src.status
                        )}`}
                      >
                        {needsCreds && <KeyRound className="h-2.5 w-2.5" aria-hidden="true" />}
                        {src.statusLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {realError && (
              <p className="rounded-xl border border-[#F87171]/45 bg-[#3D0F18]/75 px-3.5 py-2.5 text-xs sm:text-sm text-[#FECACA]">
                {realError}
              </p>
            )}
          </div>
        )}
      </section>

      {/* 8-Stage Pipeline Strip */}
      <PipelineFlowStrip
        currentPhase={pipelinePhase}
        negatifPct={analytics.negatifPct}
        isAlertTriggered={analytics.isAlertTriggered}
        onAdvanceStep={onAdvanceStep}
        onRunAuto={config.mode === 'realtime' ? () => onExecuteRealSearch() : onRunAuto}
        onResetFlow={onResetFlow}
      />

      {/* Empty Real-Time Result Notice with Specific Per-Source Explanation */}
      {config.mode === 'realtime' &&
        hasSearchedReal &&
        !isLoadingReal &&
        analytics.totalClean === 0 && (
          <section className="liquid-glass-panel rounded-2xl p-6 text-white space-y-3">
            <div className="text-center">
              <p className="font-heading text-lg font-semibold text-white">
                Tidak ada data nyata yang dikembalikan untuk &ldquo;{config.keyword}&rdquo;.
              </p>
              <p className="mt-1 text-sm text-[#CBD5E1]">
                Ringkasan status sumber yang dipilih pada pencarian ini:
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleSourceStatuses
                .filter((s) => config.realSources.includes(s.id))
                .map((s) => (
                  <div
                    key={s.id}
                    className="liquid-glass-subpanel rounded-xl px-3.5 py-2.5 text-xs"
                  >
                    <p className="font-semibold text-white">
                      {s.name} · <span className="text-[#7DD3FC]">{s.statusLabel}</span>
                    </p>
                    <p className="mt-1 text-[#CBD5E1]">{s.message}</p>
                  </div>
                ))}
            </div>
          </section>
        )}

      {/* Completion Banner */}
      {isCompleted && (
        <section className="tab-panel-enter liquid-glass-hero-card rounded-2xl p-5 sm:p-6 text-white">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#38BDF8]" />
              <div>
                <p className="text-xs font-semibold text-[#7DD3FC]">Tahap 8 · Selesai</p>
                <h4 className="mt-1 font-heading text-lg sm:text-xl font-semibold text-white">
                  Sesi Monitoring Siklus #{cycleNumber} Dinyatakan Selesai
                </h4>
                <p className="mt-1 text-sm text-[#E0F2FE]">
                  Ringkasan hasil pemantauan telah dicatat. Anda dapat mengunduh laporan teks atau memulai sesi baru dari Tahap 1.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
              <button
                type="button"
                onClick={onExportReport}
                className="liquid-glass-pill-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium text-white whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                <span>Unduh Ringkasan (.txt)</span>
              </button>
              <button
                type="button"
                onClick={onRestartNewSession}
                className="liquid-glass-active inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Mulai Sesi Baru</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Three Frosted Glass Sentiment Metric Cards with Smooth Count-Up */}
      <section aria-label="Ringkasan sentimen data bersih" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="liquid-glass-panel rounded-2xl p-5 text-white transition-all duration-300 hover:border-white/25">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-[#4ADE80]">Sentimen Positif</span>
            <span className="text-xs font-medium text-[#86EFAC] tabular-nums">
              <AnimatedNumber value={analytics.positifCount} resetKey={metricResetKey} /> entri
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl sm:text-4xl font-bold text-white">
                <AnimatedNumber
                  value={analytics.positifPct}
                  decimals={1}
                  suffix="%"
                  resetKey={metricResetKey}
                />
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#CBD5E1] tabular-nums">
                <AnimatedNumber value={analytics.positifCount} resetKey={metricResetKey} /> dari{' '}
                <AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} /> data bersih
              </p>
            </div>
            <svg width="78" height="32" viewBox="0 0 78 32" aria-hidden="true" className="shrink-0">
              <path
                d="M2 24 Q 18 20, 28 16 T 54 10 T 76 4"
                fill="none"
                stroke="#4ADE80"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        <div className="liquid-glass-panel rounded-2xl p-5 text-white transition-all duration-300 hover:border-white/25">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-[#FACC15]">Sentimen Netral</span>
            <span className="text-xs font-medium text-[#FDE047] tabular-nums">
              <AnimatedNumber value={analytics.netralCount} resetKey={metricResetKey} /> entri
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl sm:text-4xl font-bold text-white">
                <AnimatedNumber
                  value={analytics.netralPct}
                  decimals={1}
                  suffix="%"
                  resetKey={metricResetKey}
                />
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#CBD5E1] tabular-nums">
                <AnimatedNumber value={analytics.netralCount} resetKey={metricResetKey} /> dari{' '}
                <AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} /> data bersih
              </p>
            </div>
            <svg width="78" height="32" viewBox="0 0 78 32" aria-hidden="true" className="shrink-0">
              <path
                d="M2 18 Q 20 14, 38 17 T 76 15"
                fill="none"
                stroke="#FACC15"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        <div
          className={`liquid-glass-panel rounded-2xl p-5 text-white transition-all duration-300 hover:border-white/25 ${
            analytics.isAlertTriggered
              ? 'border-[#F87171]/60 shadow-[0_0_28px_rgba(239,68,68,0.22)]'
              : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-[#F87171]">Sentimen Negatif</span>
            <span className="text-xs font-medium text-[#FCA5A5] tabular-nums">Batas &gt;30%</span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl sm:text-4xl font-bold text-white">
                <AnimatedNumber
                  value={analytics.negatifPct}
                  decimals={1}
                  suffix="%"
                  resetKey={metricResetKey}
                />
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#CBD5E1] tabular-nums">
                <AnimatedNumber value={analytics.negatifCount} resetKey={metricResetKey} /> dari{' '}
                <AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} /> data bersih
              </p>
            </div>
            <svg width="78" height="32" viewBox="0 0 78 32" aria-hidden="true" className="shrink-0">
              <path
                d={
                  analytics.isAlertTriggered
                    ? 'M2 26 Q 22 22, 40 14 T 76 5'
                    : 'M2 12 Q 24 18, 46 21 T 76 24'
                }
                fill="none"
                stroke="#F87171"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* Stage 6 Threshold Status Notification */}
      {analytics.isAlertTriggered ? (
        <section
          className="rounded-2xl border border-[#F87171]/55 bg-[#3D0F18]/75 backdrop-blur-xl p-5 sm:p-6 text-white shadow-[0_14px_36px_rgba(127,29,29,0.28)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
          aria-live="polite"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-heading text-base sm:text-lg font-semibold text-[#FECACA]">
                  Kondisi Krisis: Peringatan Tim Humas (Negatif{' '}
                  <AnimatedNumber
                    value={analytics.negatifPct}
                    decimals={1}
                    suffix="%"
                    resetKey={metricResetKey}
                    className="text-white"
                  />
                  )
                </h4>
                <p className="mt-1 text-sm text-[#FECACA]/90 max-w-3xl">
                  Tercatat <AnimatedNumber value={analytics.negatifCount} resetKey={metricResetKey} /> dari{' '}
                  <AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} /> data bersih bersentimen negatif (melebihi ambang batas 30%). Peringatan telah dikirim kepada tim Humas untuk segera menyiapkan klarifikasi resmi. Status draf: <strong className="text-white">{draft.status}</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('klarifikasi')}
                className="liquid-glass-pill-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium text-white whitespace-normal text-center sm:whitespace-nowrap"
              >
                <FileEdit className="h-4 w-4 shrink-0" />
                <span>Lihat Template Siaga Humas</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('klarifikasi')}
                className="glass-btn inline-flex items-center gap-2 rounded-xl border-[#F87171]/55 bg-[#DC2626] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white whitespace-normal text-center sm:whitespace-nowrap hover:bg-[#B91C1C]"
              >
                <span>Siapkan Klarifikasi Humas</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section
          className="rounded-2xl border border-[#4ADE80]/45 bg-[#072E20]/70 backdrop-blur-xl p-5 sm:p-6 text-white shadow-[0_14px_36px_rgba(6,78,59,0.22)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
          aria-live="polite"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#16A34A] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h4 className="font-heading text-base sm:text-lg font-semibold text-[#BBF7D0]">
                  Status Terkendali: Lanjutkan Pemantauan Rutin (Negatif{' '}
                  <AnimatedNumber
                    value={analytics.negatifPct}
                    decimals={1}
                    suffix="%"
                    resetKey={metricResetKey}
                    className="text-white"
                  />
                  )
                </h4>
                <p className="mt-1 text-sm text-[#BBF7D0]/90 max-w-3xl">
                  Tercatat <AnimatedNumber value={analytics.negatifCount} resetKey={metricResetKey} /> dari{' '}
                  <AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} /> data bersih bersentimen negatif (tidak melebihi batas 30%). Tidak ada peringatan krisis untuk tim Humas; lanjutkan pemantauan rutin secara berkala.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('klarifikasi')}
              className="liquid-glass-pill-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium text-[#BBF7D0] whitespace-normal text-center sm:whitespace-nowrap lg:shrink-0 hover:text-white"
            >
              <FileEdit className="h-4 w-4 shrink-0" />
              <span>Lihat Template Siaga Humas</span>
            </button>
          </div>
        </section>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="liquid-glass-panel rounded-2xl p-4 sm:p-6 text-white xl:col-span-7 min-w-0">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-white/12 pb-3">
            <div className="min-w-0">
              <h4 className="font-heading text-lg sm:text-xl font-semibold text-white">
                Tren Sentimen
              </h4>
              <p className="text-xs sm:text-sm text-[#94A3B8]">
                {config.mode === 'realtime'
                  ? 'Pergerakan sentimen Positif, Netral, dan Negatif berdasarkan waktu publikasi asli.'
                  : 'Pergerakan sentimen Positif, Netral, dan Negatif per slot waktu (data contoh).'}
              </p>
            </div>
            <span className="text-xs sm:text-sm font-semibold text-[#38BDF8] tabular-nums">
              <AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} /> data bersih
            </span>
          </div>
          <SentimentTrendChart data={analytics.trendSeries} />
        </section>

        <section className="liquid-glass-panel rounded-2xl p-4 sm:p-6 text-white xl:col-span-5 min-w-0">
          <div className="mb-4 border-b border-white/12 pb-3">
            <h4 className="font-heading text-lg sm:text-xl font-semibold text-white">
              Distribusi Sentimen &amp; Sumber Data
            </h4>
            <p className="text-xs sm:text-sm text-[#94A3B8]">
              Proporsi klasifikasi serta rincian per sumber data aktif.
            </p>
          </div>
          <SentimentDistributionChart
            positifCount={analytics.positifCount}
            netralCount={analytics.netralCount}
            negatifCount={analytics.negatifCount}
            positifPct={analytics.positifPct}
            netralPct={analytics.netralPct}
            negatifPct={analytics.negatifPct}
            totalClean={analytics.totalClean}
            platformBreakdowns={analytics.platformBreakdowns}
          />
        </section>
      </div>

      {/* Traceable Live Public Conversations & News Feed */}
      <section className="liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3">
          <div>
            <h4 className="font-heading text-lg sm:text-xl font-semibold text-white">
              {config.mode === 'realtime'
                ? 'Percakapan & Berita Publik Terbaru (Terverifikasi)'
                : 'Sampel Percakapan Data Simulasi'}
            </h4>
            <p className="text-xs sm:text-sm text-[#94A3B8]">
              {config.mode === 'realtime'
                ? 'Memisahkan konten asli (platform, penulis, tanggal publikasi & pengambilan, lokasi, metadata, tautan asli) dari hasil klasifikasi sentimen sistem.'
                : 'Menampilkan contoh data simulasi sesuai skenario yang dipilih.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('data')}
            className="text-xs sm:text-sm font-medium text-[#38BDF8] hover:text-white transition-colors"
          >
            Lihat Semua (<AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} />) &rarr;
          </button>
        </div>

        {isLoadingReal ? (
          <div className="flex items-center justify-center gap-3 py-10 text-sm text-[#CBD5E1]">
            <Loader2 className="h-5 w-5 animate-spin text-[#38BDF8]" />
            <span>Mengambil data publik terbaru dari API resmi...</span>
          </div>
        ) : latestFeedItems.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#94A3B8]">
            Tidak ada data yang relevan ditemukan.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {latestFeedItems.map((item) => {
              const badgeColor =
                item.sentiment === 'Positif'
                  ? 'text-[#4ADE80] border-[#4ADE80]/40 bg-[#072E20]/50'
                  : item.sentiment === 'Negatif'
                  ? 'text-[#F87171] border-[#F87171]/40 bg-[#3D0F18]/50'
                  : 'text-[#FACC15] border-[#FACC15]/40 bg-[#3A2B07]/45';
              const classifierLabel =
                config.mode === 'simulation'
                  ? 'Simulasi'
                  : item.classificationSource === 'gemini'
                  ? 'Klasifikasi AI Gemini'
                  : 'Klasifikasi Leksikon';
              return (
                <article
                  key={item.id}
                  className="liquid-glass-subpanel rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#38BDF8]">
                        {item.platform} · {item.author}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-medium text-[#94A3B8]">
                          {classifierLabel}:
                        </span>
                        <span className={`rounded-lg border px-2 py-0.5 font-semibold ${badgeColor}`}>
                          {item.sentiment}
                        </span>
                      </div>
                    </div>

                    {item.postTitle && item.postTitle !== item.content && (
                      <p className="mt-2 text-xs font-semibold text-[#BAE6FD]">
                        {item.postTitle}
                      </p>
                    )}

                    <p className="mt-1.5 text-sm leading-relaxed text-[#F8FAFC] line-clamp-3">
                      {item.content}
                    </p>

                    {item.metadata && (
                      <p className="mt-2 text-[11px] text-[#94A3B8]">
                        Metadata: <span className="text-[#CBD5E1]">{item.metadata}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs text-[#94A3B8]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="tabular-nums" title="Tanggal publikasi asli">
                        Terbit: {formatDateShortWib(item.publishedAt, item.timestamp)}
                      </span>
                      {item.retrievedAt && (
                        <span className="tabular-nums text-[#7DD3FC]/85" title="Tanggal pengambilan data">
                          Diambil: {formatDateShortWib(item.retrievedAt)}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span>{item.location || 'Data tidak tersedia'}</span>
                      </span>
                    </div>
                    {safeExternalHref(item.sourceUrl) && (
                      <a
                        href={safeExternalHref(item.sourceUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#38BDF8] hover:underline"
                      >
                        <span>Sumber Asli</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Dominant Topics & Follow-Up Recommendations */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="liquid-glass-panel rounded-2xl p-4 sm:p-6 text-white xl:col-span-6 min-w-0">
          <div className="mb-4 border-b border-white/12 pb-3">
            <h4 className="font-heading text-lg sm:text-xl font-semibold text-white">
              Topik Dominan dalam Percakapan
            </h4>
            <p className="text-xs sm:text-sm text-[#94A3B8]">
              Klik topik untuk menyaring percakapan pada menu Data &amp; Pembersihan.
            </p>
          </div>

          {analytics.dominantTopics.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#94A3B8]">
              Belum ada topik yang diekstrak dari hasil saat ini.
            </p>
          ) : (
            <div className="divide-y divide-white/10">
              {analytics.dominantTopics.map((topic, idx) => {
                const maxTopicCount = analytics.dominantTopics[0]?.count || 1;
                const widthPct = (topic.count / maxTopicCount) * 100;
                const sentimentTextColor =
                  topic.dominantSentiment === 'Negatif'
                    ? 'text-[#F87171]'
                    : topic.dominantSentiment === 'Positif'
                    ? 'text-[#4ADE80]'
                    : 'text-[#FACC15]';

                return (
                  <button
                    key={topic.topic}
                    type="button"
                    onClick={() => onSelectTopicFilter(topic.topic)}
                    className="w-full py-3.5 text-left hover:bg-white/6 rounded-xl px-2.5 -mx-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-sm font-bold text-[#38BDF8] tabular-nums w-6">
                          0{idx + 1}
                        </span>
                        <span className="text-sm sm:text-base font-medium text-white truncate">
                          {topic.topic}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs sm:text-sm shrink-0">
                        <span className={`font-semibold ${sentimentTextColor}`}>
                          {topic.dominantSentiment}
                        </span>
                        <span aria-hidden="true" className="text-white/30">
                          ·
                        </span>
                        <span className="text-[#E2E8F0] font-semibold tabular-nums">
                          <AnimatedNumber value={topic.count} resetKey={metricResetKey} /> sebut
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 ml-9 h-1.5 w-auto overflow-hidden rounded-full bg-[#041022]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8] transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
                        style={{ width: `${barsMounted ? widthPct : 0}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="liquid-glass-panel rounded-2xl p-4 sm:p-6 text-white xl:col-span-6 min-w-0 space-y-5">
          <div className="border-b border-white/12 pb-3">
            <h4 className="font-heading text-lg sm:text-xl font-semibold text-white">
              Rekomendasi Tindak Lanjut
            </h4>
            <p className="text-xs sm:text-sm text-[#94A3B8]">
              Disusun berdasarkan hasil evaluasi persentase negatif dan topik dominan.
            </p>
          </div>

          <div className="divide-y divide-white/10 border-b border-white/10">
            {analytics.recommendations.map((rec) => (
              <div key={rec.id} className="py-3.5 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                  <span className="font-semibold text-white">{rec.title}</span>
                  <span
                    className={`font-semibold ${
                      rec.priority === 'Tinggi'
                        ? 'text-[#F87171]'
                        : rec.priority === 'Sedang'
                        ? 'text-[#38BDF8]'
                        : 'text-[#4ADE80]'
                    }`}
                  >
                    Prioritas {rec.priority} · {rec.unit}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#CBD5E1]">{rec.description}</p>
              </div>
            ))}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs sm:text-sm font-semibold text-white">
                Ringkasan Pembersihan Data (Tahap 3)
              </span>
              <button
                type="button"
                onClick={() => onNavigate('data')}
                className="text-xs sm:text-sm font-medium text-[#38BDF8] hover:text-white"
              >
                Periksa Data Terhapus &rarr;
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="liquid-glass-subpanel rounded-xl p-3">
                <p className="text-xl font-bold text-white">
                  <AnimatedNumber value={analytics.spamCount} resetKey={metricResetKey} />
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#94A3B8]">Spam Dihapus</p>
              </div>
              <div className="liquid-glass-subpanel rounded-xl p-3">
                <p className="text-xl font-bold text-white">
                  <AnimatedNumber value={analytics.duplicateCount} resetKey={metricResetKey} />
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#94A3B8]">Duplikat Dihapus</p>
              </div>
              <div className="liquid-glass-subpanel rounded-xl p-3">
                <p className="text-xl font-bold text-white">
                  <AnimatedNumber value={analytics.botCount} resetKey={metricResetKey} />
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#94A3B8]">Akun Bot Dihapus</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Step 8 Decision Panel */}
      {!isCompleted && (
        <section className="liquid-glass-panel rounded-2xl border-[#38BDF8]/30 p-6 text-white">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-semibold text-[#38BDF8]">
                Tahap 8 · Keputusan Akhir Siklus
              </p>
              <h4 className="mt-1 font-heading text-lg sm:text-xl font-semibold text-white">
                Apakah pemantauan sentimen dilanjutkan?
              </h4>
              <p className="mt-1.5 text-sm text-[#CBD5E1] max-w-2xl">
                Pilih <strong className="text-white">Ya, Lanjutkan Pemantauan</strong> untuk kembali ke pengumpulan data pada siklus #{cycleNumber + 1}, atau <strong className="text-white">Tidak, Selesaikan Proses</strong> untuk mengakhiri sesi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
              <button
                type="button"
                onClick={onContinueMonitoring}
                disabled={isLoadingReal}
                className="liquid-glass-active inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold text-white whitespace-normal text-center sm:whitespace-nowrap disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 shrink-0" />
                <span>Ya, Lanjutkan Pemantauan</span>
              </button>
              <button
                type="button"
                onClick={onCompleteMonitoring}
                className="liquid-glass-pill-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-medium text-white whitespace-normal text-center sm:whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                <span>Tidak, Selesaikan Proses</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Deduplicated Cycle History Table */}
      {cycleHistory.length > 0 && (
        <section className="tab-panel-enter liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white">
          <h4 className="font-heading text-lg font-semibold text-white mb-3">
            Riwayat Siklus Pemantauan Sesi Ini
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/15 text-xs font-semibold text-[#38BDF8]">
                  <th className="py-2.5 pr-4">Siklus</th>
                  <th className="py-2.5 pr-4">Waktu</th>
                  <th className="py-2.5 pr-4">Mode &amp; Kata Kunci</th>
                  <th className="py-2.5 pr-4 text-right">Data Bersih</th>
                  <th className="py-2.5 pr-4 text-right">Sentimen Negatif</th>
                  <th className="py-2.5">Keputusan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {cycleHistory.map((entry) => (
                  <tr key={entry.cycleNumber} className="h-11 hover:bg-white/5 transition-colors">
                    <td className="py-2.5 pr-4 font-bold text-white tabular-nums">
                      #{entry.cycleNumber}
                    </td>
                    <td className="py-2.5 pr-4 text-[#CBD5E1] tabular-nums whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                    <td className="py-2.5 pr-4 text-white">
                      {entry.modeLabel} · {entry.keyword}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-semibold text-[#E2E8F0] tabular-nums">
                      {entry.totalClean}
                    </td>
                    <td
                      className={`py-2.5 pr-4 text-right font-bold tabular-nums ${
                        entry.negatifPct > 30 ? 'text-[#F87171]' : 'text-[#4ADE80]'
                      }`}
                    >
                      {entry.negatifPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 font-medium text-[#E2E8F0] whitespace-nowrap">
                      {entry.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
