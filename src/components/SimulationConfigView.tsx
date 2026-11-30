import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Globe,
  KeyRound,
  Loader2,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Square,
} from 'lucide-react';
import { ALL_PLATFORMS, SCENARIO_PRESETS } from '../data/mockScenarios';
import { filterVisibleSourceStatuses } from '../config/platformVisibility';
import { AnimatedNumber } from './AnimatedNumber';
import {
  ComputedAnalytics,
  DataMode,
  GeminiClassifierStatus,
  IntegrationStatusCode,
  MonitoringConfig,
  NavigationTab,
  PipelinePhase,
  PlatformType,
  RealSourceId,
  ScenarioId,
  SourceConnectionStatus,
} from '../types/sentiment';

interface SimulationConfigViewProps {
  config: MonitoringConfig;
  analytics: ComputedAnalytics;
  pipelinePhase: PipelinePhase;
  metricResetKey?: number;
  sourceStatuses: SourceConnectionStatus[];
  geminiStatus: GeminiClassifierStatus;
  sentimentEngine: 'gemini' | 'lexicon' | 'lexicon_fallback';
  isLoadingReal: boolean;
  onSwitchMode: (mode: DataMode) => void;
  onUpdateConfig: (patch: Partial<MonitoringConfig>) => void;
  onSwitchScenario: (id: ScenarioId) => void;
  onExecuteRealSearch: (keywordOverride?: string) => void;
  onRunSimulation: () => void;
  onAdvanceStep: () => void;
  onResetFlow: () => void;
  onNavigate: (tab: NavigationTab) => void;
}

const TARGET_CATEGORIES: MonitoringConfig['targetCategory'][] = [
  'Brand',
  'Hashtag',
  'Tokoh',
  'Isu',
];

const SUGGESTED_REAL_TOPICS = [
  'Layanan Publik',
  'Banjir Jakarta',
  'Pendidikan Digital',
  'Transportasi Umum',
];

function getStatusBadgeStyle(status: IntegrationStatusCode): string {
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

function renderStatusIcon(status: IntegrationStatusCode) {
  switch (status) {
    case 'connected':
      return <CheckCircle2 className="h-3 w-3 shrink-0" />;
    case 'awaiting_credentials':
    case 'not_configured':
      return <KeyRound className="h-3 w-3 shrink-0" />;
    case 'access_restricted':
      return <ShieldAlert className="h-3 w-3 shrink-0" />;
    case 'connection_failed':
      return <AlertCircle className="h-3 w-3 shrink-0" />;
  }
}

export const SimulationConfigView: React.FC<SimulationConfigViewProps> = ({
  config,
  analytics,
  pipelinePhase,
  metricResetKey = 0,
  sourceStatuses,
  geminiStatus,
  sentimentEngine,
  isLoadingReal,
  onSwitchMode,
  onUpdateConfig,
  onSwitchScenario,
  onExecuteRealSearch,
  onRunSimulation,
  onAdvanceStep,
  onResetFlow,
  onNavigate,
}) => {
  const togglePlatform = (platform: PlatformType) => {
    const exists = config.platforms.includes(platform);
    const next = exists
      ? config.platforms.filter((p) => p !== platform)
      : [...config.platforms, platform];
    onUpdateConfig({ platforms: next });
  };

  const toggleRealSource = (sourceId: RealSourceId) => {
    const exists = config.realSources.includes(sourceId);
    const next = exists
      ? config.realSources.filter((s) => s !== sourceId)
      : [...config.realSources, sourceId];
    onUpdateConfig({ realSources: next });
  };

  const handleRealSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onExecuteRealSearch();
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher Banner */}
      <section className="liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white">
        <div className="flex flex-col gap-4 border-b border-white/12 pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#38BDF8]">
              Pemilihan Sumber &amp; Mode Pengolahan Data
            </p>
            <h3 className="mt-1 font-heading text-xl sm:text-2xl font-semibold text-white">
              Mode Data Nyata vs Mode Simulasi Pengujian
            </h3>
            <p className="mt-1 text-sm text-[#CBD5E1]">
              {config.mode === 'realtime'
                ? 'Mode Data Nyata aktif: mencari dan menganalisis percakapan/berita publik dari API resmi secara langsung.'
                : 'Mode Simulasi aktif: menggunakan 20 data contoh terstruktur untuk menguji aturan ambang 30% dan skenario krisis.'}
            </p>
          </div>

          <div
            role="group"
            aria-label="Pilih mode data"
            className="liquid-glass-subpanel flex w-full flex-wrap items-center gap-1.5 rounded-2xl p-1.5 sm:w-auto lg:shrink-0"
          >
            <button
              type="button"
              onClick={() => onSwitchMode('realtime')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                config.mode === 'realtime'
                  ? 'liquid-glass-active text-white'
                  : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Globe className="h-4 w-4 shrink-0" />
              <span>Data Nyata (API Resmi)</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('simulation')}
              className={`flex-1 sm:flex-initial rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                config.mode === 'simulation'
                  ? 'liquid-glass-active text-white'
                  : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
              }`}
            >
              <span>Mode Simulasi (Contoh)</span>
            </button>
          </div>
        </div>

        {config.mode === 'realtime' ? (
          <div className="mt-5 space-y-5">
            {/* Separate AI Classification Engine Status (GEMINI_API_KEY) */}
            <div className="liquid-glass-subpanel rounded-xl p-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <Sparkles className="mt-0.5 h-4 w-4 text-[#38BDF8] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-white">
                    Mesin Klasifikasi Sentimen (Sisi Server) ·{' '}
                    <span className="text-[#7DD3FC]">
                      {sentimentEngine === 'gemini'
                        ? `Gemini AI (${geminiStatus.model})`
                        : 'Leksikon Lokal (Bahasa Indonesia & Inggris)'}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#CBD5E1]">{geminiStatus.message}</p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold self-start sm:self-center sm:whitespace-nowrap ${
                  geminiStatus.configured
                    ? 'bg-[#4ADE80]/15 text-[#86EFAC]'
                    : 'bg-[#94A3B8]/18 text-[#CBD5E1]'
                }`}
              >
                {geminiStatus.configured ? 'GEMINI_API_KEY Aktif' : 'GEMINI_API_KEY Tidak Aktif (Fallback Leksikon)'}
              </span>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#38BDF8] mb-3">
                Status Integrasi &amp; Kapabilitas Resmi Sumber Data (Backend Server)
              </p>
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {filterVisibleSourceStatuses(sourceStatuses).map((src) => {
                  const selected = config.realSources.includes(src.id);
                  return (
                    <div
                      key={src.id}
                      className={`rounded-xl border p-4 transition-all ${
                        selected
                          ? 'border-[#38BDF8]/50 bg-[#0B2D5C]/45'
                          : 'border-white/10 bg-[#041022]/55 opacity-80'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleRealSource(src.id)}
                          aria-pressed={selected}
                          className="glass-nav-btn flex min-w-0 items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left"
                        >
                          {selected ? (
                            <CheckSquare className="h-4 w-4 text-[#38BDF8] shrink-0" />
                          ) : (
                            <Square className="h-4 w-4 text-[#64748B] shrink-0" />
                          )}
                          <div>
                            <p className="font-heading text-sm sm:text-base font-semibold text-white">
                              {src.name}
                            </p>
                            <p className="text-xs text-[#94A3B8]">{src.categoryLabel}</p>
                          </div>
                        </button>

                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${getStatusBadgeStyle(
                            src.status
                          )}`}
                        >
                          {renderStatusIcon(src.status)}
                          <span>{src.statusLabel}</span>
                        </span>
                      </div>

                      {src.requiredEnvVars.length > 0 && (
                        <p className="mt-2 text-[11px] font-mono text-[#7DD3FC]">
                          Env Server: {src.requiredEnvVars.join(', ')}
                        </p>
                      )}
                      <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">{src.message}</p>

                      <dl className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5 text-[11px] leading-relaxed text-[#CBD5E1]">
                        <div>
                          <dt className="inline font-semibold text-[#7DD3FC]">Fungsi Resmi: </dt>
                          <dd className="inline">{src.supportedFunctions.join('; ')}.</dd>
                        </div>
                        <div>
                          <dt className="inline font-semibold text-[#7DD3FC]">Syarat Akun: </dt>
                          <dd className="inline">{src.accountRequirements}</dd>
                        </div>
                        <div>
                          <dt className="inline font-semibold text-[#7DD3FC]">Batas Permintaan: </dt>
                          <dd className="inline">{src.rateLimitInfo}</dd>
                        </div>
                        <div>
                          <dt className="inline font-semibold text-[#FDBA74]">Batasan API: </dt>
                          <dd className="inline">{src.restrictions}</dd>
                        </div>
                      </dl>

                      {src.setupHint && (
                        <p className="mt-2 text-[11px] leading-relaxed text-[#FDE047]/90">
                          {src.setupHint}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {(['normal', 'batas30', 'krisis'] as ScenarioId[]).map((id) => {
              const preset = SCENARIO_PRESETS[id];
              const isSelected = config.scenarioId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSwitchScenario(id)}
                  className={`glass-btn rounded-xl p-4 text-left ${
                    isSelected
                      ? id === 'krisis'
                        ? 'border-[#F87171]/75 bg-[#7F1D1D]/75 text-white shadow-[0_0_24px_rgba(239,68,68,0.28)]'
                        : 'liquid-glass-active text-white'
                      : 'liquid-glass-subpanel text-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-base font-semibold text-white">
                      {preset.shortLabel}
                    </span>
                    <span className="text-xs font-semibold text-[#93C5FD]">
                      {isSelected ? 'Aktif' : 'Pilih'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#CBD5E1]">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Stage 1 Form & Preview Panel */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleRealSubmit}
          className="liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white lg:col-span-7 space-y-5"
        >
          <div className="border-b border-white/12 pb-3">
            <p className="text-xs font-semibold text-[#38BDF8]">Tahap 1 · Pengaturan Target</p>
            <h4 className="mt-1 font-heading text-lg sm:text-xl font-semibold text-white">
              Kata Kunci &amp; Sumber Data
            </h4>
          </div>

          <div>
            <label
              htmlFor="keyword-input"
              className="block text-sm font-medium text-[#E2E8F0] mb-2"
            >
              Kata Kunci Pemantauan (Brand, Hashtag, Tokoh, atau Isu)
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  id="keyword-input"
                  type="text"
                  value={config.keyword}
                  onChange={(e) => onUpdateConfig({ keyword: e.target.value })}
                  placeholder={
                    config.mode === 'realtime'
                      ? 'Contoh: Banjir Jakarta, Transportasi Umum, atau Pendidikan'
                      : 'Contoh: #KotaHijau2026 atau Layanan Publik Digital'
                  }
                  className="liquid-glass-input w-full rounded-xl py-2.5 pl-10 pr-3.5 text-sm sm:text-base placeholder:text-[#94A3B8]"
                />
              </div>
              {config.mode === 'realtime' && (
                <button
                  type="submit"
                  disabled={isLoadingReal || !config.keyword.trim() || config.realSources.length === 0}
                  className="liquid-glass-active inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap disabled:opacity-50"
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
              )}
            </div>

            {config.mode === 'realtime' && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#94A3B8]">Uji topik cepat:</span>
                {SUGGESTED_REAL_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => onExecuteRealSearch(topic)}
                    className="liquid-glass-pill-btn rounded-lg px-2.5 py-1 text-xs text-[#E2E8F0] hover:text-white"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <span className="block text-sm font-medium text-[#E2E8F0] mb-2">
              Kategori Target
            </span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {TARGET_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onUpdateConfig({ targetCategory: cat })}
                  className={`rounded-xl py-2 px-3 text-xs sm:text-sm font-medium transition-all ${
                    config.targetCategory === cat
                      ? 'liquid-glass-active text-white'
                      : 'liquid-glass-pill-btn text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {config.mode === 'simulation' && (
            <div>
              <span className="block text-sm font-medium text-[#E2E8F0] mb-2">
                Pilih Sumber Data Simulasi
              </span>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {ALL_PLATFORMS.map((platform) => {
                  const checked = config.platforms.includes(platform);
                  return (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => togglePlatform(platform)}
                      aria-pressed={checked}
                      className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-medium ${
                        checked
                          ? 'liquid-glass-active text-white'
                          : 'glass-btn text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-[#38BDF8] shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-[#64748B] shrink-0" />
                      )}
                      <span>{platform}</span>
                    </button>
                  );
                })}
              </div>
              {config.platforms.length === 0 && (
                <p className="mt-2 text-xs font-medium text-[#FCA5A5]">
                  Pilih minimal satu sumber data untuk menampilkan klasifikasi sentimen.
                </p>
              )}
            </div>
          )}
        </form>

        {/* Frosted Glass Live Preview */}
        <div className="liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white lg:col-span-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-[#38BDF8]">Eksekusi Tahap 1 — 6</p>
            <h4 className="mt-1 font-heading text-lg sm:text-xl font-semibold text-white">
              Pratinjau Perhitungan Aktif
            </h4>

            <div className="mt-5 divide-y divide-white/12 border-t border-b border-white/12 text-sm">
              <div className="flex items-center justify-between py-3">
                <span className="text-[#CBD5E1]">Data Terkumpul</span>
                <span className="font-bold text-white tabular-nums">
                  <AnimatedNumber value={analytics.totalRaw} resetKey={metricResetKey} /> entri
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#CBD5E1]">Spam / Duplikat / Bot Dihapus</span>
                <span className="font-bold text-white tabular-nums">
                  <AnimatedNumber value={analytics.removedTotal} resetKey={metricResetKey} /> entri
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#CBD5E1]">Data Bersih Terklasifikasi</span>
                <span className="font-bold text-white tabular-nums">
                  <AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} /> data
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#CBD5E1]">Persentase Sentimen Negatif</span>
                <span
                  className={`font-bold tabular-nums transition-colors duration-300 ${
                    analytics.isAlertTriggered ? 'text-[#F87171]' : 'text-[#4ADE80]'
                  }`}
                >
                  <AnimatedNumber
                    value={analytics.negatifPct}
                    decimals={1}
                    suffix="%"
                    resetKey={metricResetKey}
                  />{' '}
                  (<AnimatedNumber value={analytics.negatifCount} resetKey={metricResetKey} />)
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[#CBD5E1]">Status Ambang (&gt;30%)</span>
                <span
                  className={`font-bold transition-colors duration-300 ${
                    analytics.isAlertTriggered ? 'text-[#F87171]' : 'text-[#4ADE80]'
                  }`}
                >
                  {analytics.isAlertTriggered ? 'Kondisi Krisis' : 'Terkendali'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={
                  config.mode === 'realtime' ? () => onExecuteRealSearch() : onRunSimulation
                }
                disabled={isLoadingReal}
                className="liquid-glass-active inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap disabled:opacity-50"
              >
                {isLoadingReal ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Mengambil Data...</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    <span>
                      {config.mode === 'realtime' ? 'Ambil & Analisis Data' : 'Jalankan Simulasi'}
                    </span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onAdvanceStep}
                disabled={pipelinePhase === 'completed'}
                className="liquid-glass-pill-btn inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white whitespace-nowrap disabled:opacity-45"
              >
                <span>Tahap Berikutnya</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={onResetFlow}
                className="glass-nav-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[#38BDF8] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Ulangi dari Tahap 1</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="glass-nav-btn rounded-xl px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-white"
              >
                Lihat di Ringkasan Dashboard &rarr;
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
