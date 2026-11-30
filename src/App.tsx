/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  FileEdit,
  Globe,
  Info,
  LayoutDashboard,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { MenuSectionTarget, TopBarGlass } from './components/TopBarGlass';
import { InitialIntroScreen } from './components/InitialIntroScreen';
import { DashboardView } from './components/DashboardView';
import { SimulationConfigView } from './components/SimulationConfigView';
import { DataCleaningView } from './components/DataCleaningView';
import { ClarificationView } from './components/ClarificationView';
import { AnimatedNumber } from './components/AnimatedNumber';
import { LegalPageType, LegalPageView } from './components/LegalPageView';
import { SiteFooter } from './components/SiteFooter';
import {
  ALL_PLATFORMS,
  SCENARIO_PRESETS,
  buildClarificationTemplate,
  computeMonitoringAnalytics,
} from './data/mockScenarios';
import {
  VISIBLE_REAL_SOURCES,
  filterVisibleSourceStatuses,
} from './config/platformVisibility';
import {
  buildEmptyRealtimeAnalytics,
  mergeAndRecomputeRealtimeAnalytics,
} from './utils/realtimeAnalytics';
import {
  ClarificationDraft,
  ClarificationTemplateId,
  ComputedAnalytics,
  CycleHistoryEntry,
  DataMode,
  GeminiClassifierStatus,
  MonitoringConfig,
  NavigationTab,
  NotificationBanner,
  PipelinePhase,
  RealSearchApiResponse,
  RealSourceId,
  ScenarioId,
  SourceConnectionStatus,
} from './types/sentiment';

function clamp(val: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, val));
}

function formatCurrentTime(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss} WIB`;
}

const STEP_SEQUENCE: PipelinePhase[] = [
  'configuring',
  'collecting',
  'cleaning',
  'classifying',
  'calculating',
  'evaluating',
  'ready',
  'completed',
];

const ALL_REAL_SOURCES: RealSourceId[] = [...VISIBLE_REAL_SOURCES];

const DEFAULT_SOURCE_STATUSES: SourceConnectionStatus[] = [
  {
    id: 'google_news',
    name: 'Google Berita (RSS Publik)',
    categoryLabel: 'Berita & Media Publik',
    requiresKey: false,
    requiredEnvVars: [],
    configured: true,
    keywordCommentMonitoringSupported: true,
    status: 'not_configured',
    statusLabel: 'Checking...',
    message: 'Memeriksa status koneksi sumber di server...',
    supportedFunctions: [
      'Pencarian berita publik berdasarkan kata kunci (RSS search)',
      'Nama penerbit resmi, tanggal publikasi, dan tautan artikel asli',
    ],
    accountRequirements: 'Tidak memerlukan kunci API atau akun pengembang.',
    rateLimitInfo: 'Batas wajar permintaan RSS publik.',
    restrictions: 'Hanya mengembalikan tajuk dan metadata artikel berita, bukan komentar pembaca.',
  },
  {
    id: 'mastodon',
    name: 'Mastodon (API Publik)',
    categoryLabel: 'Komentar & Mention Sosial',
    requiresKey: false,
    requiredEnvVars: [],
    configured: true,
    keywordCommentMonitoringSupported: true,
    status: 'not_configured',
    statusLabel: 'Checking...',
    message: 'Memeriksa status koneksi sumber di server...',
    supportedFunctions: [
      'Pengambilan unggahan publik berdasarkan tagar (GET /api/v1/timelines/tag/:hashtag)',
      'Penulis publik, isi status, waktu terbit, dan tautan asli',
    ],
    accountRequirements: 'Endpoint publik tanpa kunci API.',
    rateLimitInfo: '300 permintaan per 5 menit per alamat IP.',
    restrictions: 'Pencarian publik tanpa token hanya mendukung timeline tagar, bukan pencarian teks bebas.',
  },
  {
    id: 'hacker_news',
    name: 'Hacker News (Algolia API Publik)',
    categoryLabel: 'Forum Diskusi Teknis',
    requiresKey: false,
    requiredEnvVars: [],
    configured: true,
    keywordCommentMonitoringSupported: true,
    status: 'not_configured',
    statusLabel: 'Checking...',
    message: 'Memeriksa status koneksi sumber di server...',
    supportedFunctions: [
      'Pencarian komentar forum berdasarkan kata kunci & urutan terbaru (search_by_date)',
      'Paginasi halaman hasil komentar',
    ],
    accountRequirements: 'Endpoint publik tanpa kunci API.',
    rateLimitInfo: 'Hingga 10.000 permintaan per jam per IP dari Algolia HN Search API.',
    restrictions: 'Didominasi diskusi teknologi/global berbahasa Inggris dan tidak menyertakan lokasi penulis.',
  },
  {
    id: 'youtube',
    name: 'YouTube Data API v3',
    categoryLabel: 'Komentar Video Publik',
    requiresKey: true,
    requiredEnvVars: ['YOUTUBE_API_KEY'],
    configured: false,
    keywordCommentMonitoringSupported: false,
    status: 'not_configured',
    statusLabel: 'Checking...',
    message: 'Memeriksa konfigurasi YOUTUBE_API_KEY di server...',
    supportedFunctions: [
      'Pencarian video publik berdasarkan kata kunci (search.list — 100 unit kuota)',
      'Pengambilan komentar tingkat atas video publik (commentThreads.list — 1 unit kuota)',
    ],
    accountRequirements:
      'Memerlukan proyek Google Cloud aktif dengan YouTube Data API v3 diaktifkan dan kunci server YOUTUBE_API_KEY.',
    rateLimitInfo: 'Kuota bawaan 10.000 unit/hari (~90–95 pencarian video + komentar per hari).',
    restrictions:
      'Video yang menonaktifkan komentar publik mengembalikan hasil kosong; metadata lokasi geografis komentar tidak disediakan API.',
  },
  {
    id: 'x',
    name: 'X / Twitter API v2',
    categoryLabel: 'Mention & Percakapan Publik',
    requiresKey: true,
    requiredEnvVars: ['X_BEARER_TOKEN'],
    configured: false,
    keywordCommentMonitoringSupported: false,
    status: 'not_configured',
    statusLabel: 'Checking...',
    message: 'Memeriksa konfigurasi X_BEARER_TOKEN di server...',
    supportedFunctions: [
      'Pencarian unggahan publik 7 hari terakhir (GET https://api.x.com/2/tweets/search/recent)',
      'Ekspansi nama pengguna (@username), metrik publik asli, dan lokasi geo terverifikasi bila disematkan',
    ],
    accountRequirements:
      'Memerlukan akun Developer Portal X dengan paket berbayar/kredit API aktif (Basic atau lebih tinggi) serta token server X_BEARER_TOKEN.',
    rateLimitInfo: 'Tier Basic: 60 permintaan per 15 menit pada recent search (maks. 7 hari terakhir).',
    restrictions:
      'Tier Free atau akun tanpa saldo kredit API diblokir untuk pencarian tweet publik (HTTP 402/403). Full-Archive Search tidak digunakan.',
  },
  {
    id: 'instagram',
    name: 'Instagram Graph API',
    categoryLabel: 'Hashtag & Komentar Bisnis Resmi',
    requiresKey: true,
    requiredEnvVars: ['INSTAGRAM_ACCESS_TOKEN'],
    configured: false,
    keywordCommentMonitoringSupported: false,
    status: 'not_configured',
    statusLabel: 'Belum terhubung',
    message:
      'Belum terhubung: akun Instagram Pribadi belum memiliki akses token Graph API. Siap diaktifkan dengan akun Profesional.',
    supportedFunctions: [
      'Pencarian tagar publik terbatas pada akun Profesional/Bisnis (ig_hashtag_search + recent_media)',
      'Membaca/mengelola komentar pada media milik akun Profesional terhubung',
    ],
    accountRequirements:
      'Wajib menggunakan akun Instagram Profesional (Business/Creator) tertaut ke Facebook Page, Meta App Review (instagram_basic, instagram_manage_comments, pages_read_engagement, Instagram Public Content Access), dan INSTAGRAM_ACCESS_TOKEN. Akun Pribadi tidak didukung.',
    rateLimitInfo:
      '200 panggilan/pengguna/jam dan maks. 30 tagar unik per akun Profesional dalam jendela 7 hari berjalan.',
    restrictions:
      'Akun Instagram Pribadi tidak memiliki akses Graph API. Instagram Graph API juga tidak mendukung pemantauan komentar publik berbasis kata kunci bebas di seluruh platform.',
  },
  {
    id: 'tiktok',
    name: 'TikTok API v2 (Research)',
    categoryLabel: 'Komentar & Video Publik',
    requiresKey: true,
    requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    configured: false,
    keywordCommentMonitoringSupported: false,
    status: 'not_configured',
    statusLabel: 'Belum tersedia – akses Research API belum disetujui',
    message:
      'Belum tersedia – akses Research API belum disetujui (TIKTOK_CLIENT_KEY & TIKTOK_CLIENT_SECRET belum tersedia).',
    supportedFunctions: [
      'Pencarian video & komentar publik lintas kreator HANYA melalui TikTok Research API (/v2/research/video/query/, /v2/research/video/comment/list/)',
      'Display API standar hanya mengakses video milik pengguna terautentikasi OAuth',
    ],
    accountRequirements:
      'Memerlukan proyek TikTok for Developers (TIKTOK_CLIENT_KEY & TIKTOK_CLIENT_SECRET) serta persetujuan khusus cakupan research.data.basic.',
    rateLimitInfo: 'Research API: 1.000 permintaan/hari (jendela waktu maksimal 30 hari per kueri).',
    restrictions:
      'Persetujuan TikTok Research API umumnya dibatasi bagi lembaga riset akademik/nirlaba yang memenuhi syarat; aplikasi komersial standar tidak mendapat pencarian komentar publik berbasis kata kunci.',
  },
];

const WORKSPACE_TABS: {
  id: NavigationTab;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Ringkasan Dashboard', icon: LayoutDashboard },
  { id: 'simulasi', label: 'Sumber & Mode', icon: SlidersHorizontal },
  { id: 'data', label: 'Data & Pembersihan', icon: Database },
  { id: 'klarifikasi', label: 'Klarifikasi Humas', icon: FileEdit },
];

async function parseApiJsonResponse<T>(response: Response, endpointLabel: string): Promise<T> {
  const contentType = response.headers.get('content-type') || '';
  const rawText = await response.text();
  const isJsonType = contentType.toLowerCase().includes('application/json');

  let parsed: (T & { error?: string }) | null = null;
  if (rawText.trim().length > 0 && (isJsonType || rawText.trim().startsWith('{') || rawText.trim().startsWith('['))) {
    try {
      parsed = JSON.parse(rawText) as T & { error?: string };
    } catch {
      parsed = null;
    }
  }

  if (!parsed) {
    throw new Error(
      `Endpoint ${endpointLabel} mengembalikan respons non-JSON (HTTP ${response.status}${
        contentType ? `, ${contentType}` : ''
      }). Pastikan server API backend aktif dan routing /api tidak mengembalikan HTML/404.`
    );
  }

  if (!response.ok) {
    throw new Error(
      parsed.error || `Permintaan ke ${endpointLabel} gagal (HTTP ${response.status}).`
    );
  }

  return parsed;
}

export default function App() {
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [legalPage, setLegalPage] = useState<LegalPageType | null>(null);
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const [topicFilter, setTopicFilter] = useState('');

  const [config, setConfig] = useState<MonitoringConfig>({
    mode: 'realtime',
    scenarioId: 'normal',
    keyword: 'Layanan Publik',
    targetCategory: 'Isu',
    platforms: [...ALL_PLATFORMS],
    realSources: [...ALL_REAL_SOURCES],
  });

  const [cycleNumber, setCycleNumber] = useState(1);
  const [pipelinePhase, setPipelinePhase] = useState<PipelinePhase>('configuring');
  const [cycleHistory, setCycleHistory] = useState<CycleHistoryEntry[]>([]);
  const [notification, setNotification] = useState<NotificationBanner | null>(null);
  const [metricResetKey, setMetricResetKey] = useState(1);

  // Real-time search state (completely isolated from simulation data)
  const [realtimeAnalytics, setRealtimeAnalytics] = useState<ComputedAnalytics>(() =>
    buildEmptyRealtimeAnalytics('Layanan Publik')
  );
  const [sourceStatuses, setSourceStatuses] = useState<SourceConnectionStatus[]>(() =>
    filterVisibleSourceStatuses(DEFAULT_SOURCE_STATUSES)
  );
  const [geminiStatus, setGeminiStatus] = useState<GeminiClassifierStatus>({
    configured: false,
    active: false,
    model: 'gemini-4-hydrogen',
    message: 'Memeriksa status klasifikasi AI (GEMINI_API_KEY) di server...',
  });
  const [sentimentEngine, setSentimentEngine] = useState<
    'gemini' | 'lexicon' | 'lexicon_fallback'
  >('lexicon');
  const [nextPageTokens, setNextPageTokens] = useState<Partial<Record<RealSourceId, string>>>({});
  const [isLoadingReal, setIsLoadingReal] = useState(false);
  const [hasSearchedReal, setHasSearchedReal] = useState(false);
  const [realError, setRealError] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const activeRequestAbortRef = useRef<AbortController | null>(null);

  const simulationAnalytics = useMemo(
    () => computeMonitoringAnalytics(config, cycleNumber),
    [config, cycleNumber]
  );

  const analytics = config.mode === 'realtime' ? realtimeAnalytics : simulationAnalytics;

  const initialTemplate = buildClarificationTemplate(
    'rilis_pers',
    config.keyword,
    analytics,
    config.mode
  );

  const [draft, setDraft] = useState<ClarificationDraft>({
    templateId: 'rilis_pers',
    title: initialTemplate.title,
    spokesperson: 'Tim Hubungan Masyarakat & Komunikasi Publik',
    body: initialTemplate.body,
    channels: initialTemplate.channels,
    status: 'Draf Awal',
    checklist: {
      faktaTerverifikasi: false,
      persetujuanPimpinan: false,
      kanalPrioritasDipilih: true,
      jadwalPantauLanjutan: false,
    },
  });

  // Update top scroll progress rail smoothly when dashboard is open
  useEffect(() => {
    const root = document.documentElement;
    if (!isDashboardOpen) {
      root.style.setProperty('--scroll-progress', '0');
      return;
    }

    let rafId: number | null = null;
    let ticking = false;

    const updateProgress = () => {
      ticking = false;
      const maxScroll = Math.max(1, root.scrollHeight - window.innerHeight);
      root.style.setProperty('--scroll-progress', clamp(window.scrollY / maxScroll).toFixed(4));
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isDashboardOpen, activeTab]);

  const clearSimulationTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearSimulationTimers();
      activeRequestAbortRef.current?.abort();
    };
  }, []);

  // Load real source statuses from backend when dashboard opens
  useEffect(() => {
    if (!isDashboardOpen) return;
    let cancelled = false;
    fetch('/api/sources/status')
      .then((res) =>
        parseApiJsonResponse<{
          sources?: SourceConnectionStatus[];
          geminiStatus?: GeminiClassifierStatus;
        }>(res, '/api/sources/status')
      )
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data.sources)) {
          setSourceStatuses(filterVisibleSourceStatuses(data.sources));
        }
        if (data.geminiStatus) {
          setGeminiStatus(data.geminiStatus);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Tidak dapat terhubung ke endpoint /api/sources/status.';
        setSourceStatuses((prev) =>
          prev.map((src) => ({
            ...src,
            status: 'connection_failed',
            statusLabel: 'Error',
            keywordCommentMonitoringSupported: false,
            message: msg,
          }))
        );
      });
    return () => {
      cancelled = true;
    };
  }, [isDashboardOpen]);

  const pushThresholdNotification = useCallback(
    (result: ComputedAnalytics, cycle: number, mode: DataMode) => {
      if (result.totalClean === 0) {
        setNotification({
          id: `notif-${Date.now()}`,
          type: 'info',
          title: `Tidak Ada Data Relevan (Siklus #${cycle})`,
          message:
            'Pencarian tidak menemukan data bersih pada sumber aktif. Coba kata kunci yang lebih luas.',
        });
        return;
      }

      const modeTag = mode === 'realtime' ? 'Data Nyata' : 'Simulasi';
      if (result.isAlertTriggered) {
        setNotification({
          id: `notif-${Date.now()}`,
          type: 'alert',
          title: `Peringatan Tim Humas Terkirim (${modeTag} · Siklus #${cycle})`,
          message: `Sentimen negatif mencapai ${result.negatifPct.toFixed(1)}% (${result.negatifCount} dari ${result.totalClean} data bersih), melebihi batas 30%. Bagian klarifikasi Tim Humas siap digunakan.`,
        });
      } else {
        setNotification({
          id: `notif-${Date.now()}`,
          type: 'success',
          title: `Status Terkendali (${modeTag} · Siklus #${cycle})`,
          message: `Sentimen negatif sebesar ${result.negatifPct.toFixed(1)}% (${result.negatifCount} dari ${result.totalClean} data bersih), tidak melebihi 30%. Pemantauan dilanjutkan secara rutin.`,
        });
      }
    },
    []
  );

  const syncDraftWithTemplate = useCallback(
    (
      templateId: ClarificationTemplateId,
      nextKeyword: string,
      nextAnalytics: ComputedAnalytics,
      mode: DataMode
    ) => {
      const generated = buildClarificationTemplate(templateId, nextKeyword, nextAnalytics, mode);
      setDraft((prev) => ({
        ...prev,
        templateId,
        title: generated.title,
        body: generated.body,
        channels: generated.channels,
      }));
    },
    []
  );

  const upsertCycleRecord = useCallback(
    (
      targetCycle: number,
      result: ComputedAnalytics,
      targetConfig: MonitoringConfig
    ) => {
      const newEntry: CycleHistoryEntry = {
        cycleNumber: targetCycle,
        timestamp: formatCurrentTime(),
        modeLabel:
          targetConfig.mode === 'realtime'
            ? 'Data Nyata'
            : `Simulasi (${SCENARIO_PRESETS[targetConfig.scenarioId].shortLabel})`,
        scenarioLabel: SCENARIO_PRESETS[targetConfig.scenarioId].shortLabel,
        keyword: targetConfig.keyword.trim() || '-',
        totalClean: result.totalClean,
        negatifPct: result.negatifPct,
        status: result.isAlertTriggered ? 'Peringatan Humas' : 'Pemantauan Rutin',
      };
      setCycleHistory((prev) => {
        const filtered = prev.filter((item) => item.cycleNumber !== targetCycle);
        return [newEntry, ...filtered].sort((a, b) => b.cycleNumber - a.cycleNumber);
      });
    },
    []
  );

  const executeRealSearch = useCallback(
    async (
      keywordOverride?: string,
      appendNextPage = false,
      targetCycle = cycleNumber,
      sourcesOverride?: RealSourceId[]
    ) => {
      const searchKeyword = (keywordOverride ?? config.keyword).trim();
      const activeSources = sourcesOverride ?? config.realSources;

      if (!searchKeyword) {
        setRealError('Masukkan kata kunci pencarian terlebih dahulu.');
        return;
      }
      if (activeSources.length === 0) {
        setRealError('Pilih minimal satu sumber API resmi untuk mengambil data.');
        return;
      }

      if (keywordOverride !== undefined) {
        setConfig((prev) => ({ ...prev, keyword: keywordOverride }));
      }

      activeRequestAbortRef.current?.abort();
      const controller = new AbortController();
      activeRequestAbortRef.current = controller;

      clearSimulationTimers();
      setIsLoadingReal(true);
      setRealError(null);
      setTopicFilter('');
      setPipelinePhase('collecting');

      if (!appendNextPage) {
        setRealtimeAnalytics(buildEmptyRealtimeAnalytics(searchKeyword));
        setNextPageTokens({});
      }

      try {
        const response = await fetch('/api/monitoring/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            keyword: searchKeyword,
            sources: activeSources,
            pageTokens: appendNextPage ? nextPageTokens : undefined,
          }),
          signal: controller.signal,
        });

        const payload = await parseApiJsonResponse<RealSearchApiResponse & { error?: string }>(
          response,
          '/api/monitoring/search'
        );

        setPipelinePhase('classifying');
        setSourceStatuses(filterVisibleSourceStatuses(payload.sourceStatuses));
        if (payload.geminiStatus) {
          setGeminiStatus(payload.geminiStatus);
        }
        if (payload.sentimentEngine) {
          setSentimentEngine(payload.sentimentEngine);
        }
        setNextPageTokens(payload.nextPageTokens || {});
        setHasSearchedReal(true);

        const finalAnalytics = appendNextPage
          ? mergeAndRecomputeRealtimeAnalytics(
              realtimeAnalytics.cleanRecords,
              realtimeAnalytics.removedRecords,
              payload.records,
              payload.removedRecords,
              searchKeyword
            )
          : payload.analytics;

        setRealtimeAnalytics(finalAnalytics);
        setMetricResetKey((k) => k + 1);
        setPipelinePhase('ready');

        const nextCfg: MonitoringConfig = {
          ...config,
          mode: 'realtime',
          keyword: searchKeyword,
          realSources: activeSources,
        };
        upsertCycleRecord(targetCycle, finalAnalytics, nextCfg);
        syncDraftWithTemplate(draft.templateId, searchKeyword, finalAnalytics, 'realtime');
        pushThresholdNotification(finalAnalytics, targetCycle, 'realtime');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat menghubungi server pencarian.';
        setRealError(msg);
        setPipelinePhase('configuring');
      } finally {
        setIsLoadingReal(false);
      }
    },
    [
      config,
      cycleNumber,
      draft.templateId,
      nextPageTokens,
      pushThresholdNotification,
      realtimeAnalytics.cleanRecords,
      realtimeAnalytics.removedRecords,
      syncDraftWithTemplate,
      upsertCycleRecord,
    ]
  );

  const handleOpenDashboard = () => {
    setLegalPage(null);
    setIsDashboardOpen(true);
    setMetricResetKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (config.mode === 'realtime' && !hasSearchedReal) {
      void executeRealSearch(config.keyword, false, 1, config.realSources);
    }
  };

  const handleReturnHome = () => {
    setLegalPage(null);
    setIsDashboardOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLegalPage = (page: LegalPageType) => {
    setLegalPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectMenuTarget = (target: MenuSectionTarget) => {
    setLegalPage(null);
    if (target === 'home') {
      handleReturnHome();
      return;
    }

    const wasClosed = !isDashboardOpen;
    setIsDashboardOpen(true);
    if (wasClosed) {
      setMetricResetKey((k) => k + 1);
      if (config.mode === 'realtime' && !hasSearchedReal) {
        void executeRealSearch(config.keyword, false, 1, config.realSources);
      }
    }

    if (target === 'alur') {
      setActiveTab('dashboard');
      window.setTimeout(() => {
        const el = document.getElementById('alur-proses');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, wasClosed ? 80 : 20);
      return;
    }

    setActiveTab(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchMode = (nextMode: DataMode) => {
    if (nextMode === config.mode) return;
    clearSimulationTimers();
    activeRequestAbortRef.current?.abort();
    setTopicFilter('');
    setCycleNumber(1);
    setCycleHistory([]);
    setRealError(null);

    if (nextMode === 'realtime') {
      const nextKeyword =
        config.keyword === SCENARIO_PRESETS.normal.defaultKeyword ||
        config.keyword === SCENARIO_PRESETS.batas30.defaultKeyword ||
        config.keyword === SCENARIO_PRESETS.krisis.defaultKeyword
          ? 'Layanan Publik'
          : config.keyword;

      setConfig((prev) => ({
        ...prev,
        mode: 'realtime',
        keyword: nextKeyword,
      }));
      setMetricResetKey((k) => k + 1);
      void executeRealSearch(nextKeyword, false, 1, config.realSources);
    } else {
      const preset = SCENARIO_PRESETS[config.scenarioId];
      const nextConfig: MonitoringConfig = {
        ...config,
        mode: 'simulation',
        keyword: preset.defaultKeyword,
        targetCategory: preset.defaultCategory,
      };
      setConfig(nextConfig);
      setPipelinePhase('ready');
      setMetricResetKey((k) => k + 1);
      const nextAnalytics = computeMonitoringAnalytics(nextConfig, 1);
      syncDraftWithTemplate(draft.templateId, nextConfig.keyword, nextAnalytics, 'simulation');
      pushThresholdNotification(nextAnalytics, 1, 'simulation');
    }
  };

  const handleSwitchScenario = (scenarioId: ScenarioId) => {
    clearSimulationTimers();
    const preset = SCENARIO_PRESETS[scenarioId];
    const nextConfig: MonitoringConfig = {
      ...config,
      mode: 'simulation',
      scenarioId,
      keyword: preset.defaultKeyword,
      targetCategory: preset.defaultCategory,
    };
    setConfig(nextConfig);
    setCycleNumber(1);
    setPipelinePhase('ready');
    setCycleHistory([]);
    setTopicFilter('');
    setMetricResetKey((k) => k + 1);

    const nextAnalytics = computeMonitoringAnalytics(nextConfig, 1);
    syncDraftWithTemplate(draft.templateId, nextConfig.keyword, nextAnalytics, 'simulation');
    pushThresholdNotification(nextAnalytics, 1, 'simulation');
  };

  const handleUpdateConfig = (patch: Partial<MonitoringConfig>) => {
    const nextConfig = { ...config, ...patch };
    setConfig(nextConfig);
    if (nextConfig.mode === 'simulation') {
      const nextAnalytics = computeMonitoringAnalytics(nextConfig, cycleNumber);
      syncDraftWithTemplate(draft.templateId, nextConfig.keyword, nextAnalytics, 'simulation');
    }
  };

  const isSimulationRunning =
    config.mode === 'simulation' &&
    (pipelinePhase === 'collecting' ||
      pipelinePhase === 'cleaning' ||
      pipelinePhase === 'classifying' ||
      pipelinePhase === 'calculating' ||
      pipelinePhase === 'evaluating');

  const runPipelineAnimation = (
    targetCycle: number,
    startFrom: PipelinePhase = 'collecting',
    switchToDashboard = false,
    targetConfig: MonitoringConfig = config
  ) => {
    clearSimulationTimers();
    setPipelinePhase(startFrom);

    const sequence: PipelinePhase[] = [
      'collecting',
      'cleaning',
      'classifying',
      'calculating',
      'evaluating',
      'ready',
    ];

    const startIdx = Math.max(0, sequence.indexOf(startFrom));
    const remaining = sequence.slice(startIdx + 1);

    const createdTimers: number[] = [];
    remaining.forEach((phase, index) => {
      const delay = (index + 1) * 280;
      const timerId = window.setTimeout(() => {
        setPipelinePhase(phase);
        if (phase === 'evaluating') {
          const result = computeMonitoringAnalytics(targetConfig, targetCycle);
          pushThresholdNotification(result, targetCycle, 'simulation');
        }
        if (phase === 'ready') {
          const result = computeMonitoringAnalytics(targetConfig, targetCycle);
          upsertCycleRecord(targetCycle, result, targetConfig);
          if (switchToDashboard) {
            setActiveTab('dashboard');
          }
        }
      }, delay);
      createdTimers.push(timerId);
    });

    timersRef.current = createdTimers;
  };

  const handleRunSimulation = () => {
    if (config.mode === 'realtime') {
      void executeRealSearch();
      return;
    }
    if (isSimulationRunning) return;
    runPipelineAnimation(cycleNumber, 'collecting', false, config);
  };

  const handleAdvanceStep = () => {
    clearSimulationTimers();
    const idx = STEP_SEQUENCE.indexOf(pipelinePhase);
    if (idx === -1 || idx >= STEP_SEQUENCE.length - 1) return;
    const nextPhase = STEP_SEQUENCE[idx + 1];
    setPipelinePhase(nextPhase);

    if (nextPhase === 'evaluating') {
      pushThresholdNotification(analytics, cycleNumber, config.mode);
    } else if (nextPhase === 'ready') {
      upsertCycleRecord(cycleNumber, analytics, config);
      setNotification({
        id: `notif-${Date.now()}`,
        type: 'info',
        title: 'Laporan & Dashboard Siap',
        message:
          'Grafik tren, distribusi sentimen, topik dominan, dan rekomendasi telah diperbarui.',
      });
    }
  };

  const handleResetFlow = () => {
    clearSimulationTimers();
    setPipelinePhase('configuring');
    setNotification({
      id: `notif-${Date.now()}`,
      type: 'info',
      title: 'Alur Diulang dari Tahap 1',
      message:
        'Silakan tentukan kata kunci dan sumber data, lalu jalankan pengambilan atau simulasi.',
    });
  };

  const handleContinueMonitoring = () => {
    const nextCycle = cycleNumber + 1;
    setCycleNumber(nextCycle);
    if (config.mode === 'realtime') {
      const hasNext = Object.keys(nextPageTokens).length > 0;
      void executeRealSearch(config.keyword, hasNext, nextCycle, config.realSources);
    } else {
      runPipelineAnimation(nextCycle, 'collecting', true, config);
    }
  };

  const handleCompleteMonitoring = () => {
    clearSimulationTimers();
    setPipelinePhase('completed');
    upsertCycleRecord(cycleNumber, analytics, config);
    setNotification({
      id: `notif-${Date.now()}`,
      type: 'info',
      title: 'Proses Monitoring Selesai',
      message: `Siklus #${cycleNumber} ditutup. Anda dapat mengunduh ringkasan laporan atau mengulangi proses monitoring.`,
    });
  };

  const handleRestartNewSession = () => {
    clearSimulationTimers();
    setCycleNumber(1);
    setPipelinePhase('configuring');
    setCycleHistory([]);
    setActiveTab('simulasi');
    setNotification({
      id: `notif-${Date.now()}`,
      type: 'info',
      title: 'Sesi Pemantauan Baru Dimulai',
      message: 'Atur kata kunci, sumber data, dan mode pada Tahap 1 untuk memulai siklus baru.',
    });
  };

  const handleExportReport = () => {
    const modeHeader =
      config.mode === 'realtime'
        ? 'LAPORAN RINGKASAN MONITORING SENTIMEN PUBLIK (DATA PUBLIK NYATA)'
        : 'LAPORAN RINGKASAN MONITORING SENTIMEN PUBLIK (DATA SIMULASI CONTOH)';

    const sourceSummary =
      config.mode === 'realtime'
        ? config.realSources.join(', ')
        : config.platforms.join(', ');

    const lines = [
      modeHeader,
      '====================================================================',
      `Target Pemantauan : ${config.keyword} (${config.targetCategory})`,
      `Mode Data         : ${
        config.mode === 'realtime'
          ? 'Data Nyata (API Resmi)'
          : `Simulasi — ${SCENARIO_PRESETS[config.scenarioId].name}`
      }`,
      `Sumber Data Aktif : ${sourceSummary}`,
      `Siklus Terakhir   : #${cycleNumber}`,
      '',
      'RINGKASAN DATA & PEMBERSIHAN',
      `- Total Data Terkumpul       : ${analytics.totalRaw}`,
      `- Data Dihapus (Spam/Dup/Bot): ${analytics.removedTotal} (Spam: ${analytics.spamCount}, Duplikat: ${analytics.duplicateCount}, Bot: ${analytics.botCount})`,
      `- Data Bersih Terklasifikasi : ${analytics.totalClean}`,
      '',
      'HASIL KLASIFIKASI SENTIMEN',
      `- Positif : ${analytics.positifCount} (${analytics.positifPct.toFixed(1)}%)`,
      `- Netral  : ${analytics.netralCount} (${analytics.netralPct.toFixed(1)}%)`,
      `- Negatif : ${analytics.negatifCount} (${analytics.negatifPct.toFixed(1)}%)`,
      `- Status Evaluasi (>30%) : ${
        analytics.isAlertTriggered
          ? 'PERINGATAN TIM HUMAS — Siapkan Klarifikasi'
          : 'TERKENDALI — Lanjutkan Pemantauan Rutin'
      }`,
      '',
      'TOPIK DOMINAN',
      ...analytics.dominantTopics.map(
        (t, idx) => `${idx + 1}. ${t.topic} (${t.count} sebut · Dominan ${t.dominantSentiment})`
      ),
      '',
      'REKOMENDASI',
      ...analytics.recommendations.map(
        (r, idx) => `${idx + 1}. [${r.priority}] ${r.title} — ${r.description}`
      ),
      '',
      'CUPLIKAN DATA BERSIH TERVERIFIKASI (MAKS. 10 ENTRI)',
      ...analytics.cleanRecords.slice(0, 10).map(
        (rec, idx) =>
          `${idx + 1}. [${rec.platform}] ${rec.author} (Klasifikasi ${
            rec.classificationSource === 'gemini' ? 'Gemini AI' : 'Leksikon'
          }: ${rec.sentiment}) | Lokasi: ${rec.location || 'Data tidak tersedia'}\n   "${rec.content}"${
            rec.sourceUrl ? `\n   URL: ${rec.sourceUrl}` : ''
          }`
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-sentimen-siklus-${cycleNumber}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSelectTopicFilter = (topic: string) => {
    setTopicFilter(topic);
    setActiveTab('data');
  };

  const hasMoreRealPages = Object.keys(nextPageTokens).length > 0;

  return (
    <div className="min-h-screen glass-canvas-backdrop text-white">
      <TopBarGlass
        isDashboardOpen={isDashboardOpen}
        activeTab={activeTab}
        onSelectTarget={handleSelectMenuTarget}
      />

      {legalPage !== null ? (
        <div className="animate-screen-enter">
          <main className="pt-20 sm:pt-24 pb-12 sm:pb-16 px-3 sm:px-8 lg:px-12">
            <LegalPageView
              page={legalPage}
              onBack={() => {
                setLegalPage(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSwitchPage={(next) => {
                setLegalPage(next);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </main>
          <SiteFooter
            onOpenLegalPage={handleOpenLegalPage}
            onReturnHome={isDashboardOpen ? handleReturnHome : undefined}
          />
        </div>
      ) : !isDashboardOpen ? (
        <>
          <main>
            <InitialIntroScreen onOpenDashboard={handleOpenDashboard} />
          </main>
          <SiteFooter onOpenLegalPage={handleOpenLegalPage} />
        </>
      ) : (
        <div className="animate-screen-enter">
          <main className="pt-20 sm:pt-24 pb-12 sm:pb-16 px-3 sm:px-6 lg:px-8">
            <section id="ruang-kerja" className="mx-auto max-w-[1560px]">
              <div className="liquid-glass-shell rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-7">
                {/* Top Workspace Header + Mode & Scenario Switcher */}
                <div className="flex flex-col gap-5 border-b border-white/12 pb-6 lg:flex-row lg:items-end lg:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-[#38BDF8]">
                      Ruang Kerja Interaktif · Siklus #{cycleNumber} ·{' '}
                      {config.mode === 'realtime' ? 'Data Nyata (API Resmi)' : 'Mode Simulasi'}
                    </p>
                    <h1 className="mt-1 font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
                      Dashboard Monitoring Sentimen Publik
                    </h1>
                    <p className="mt-2 max-w-2xl text-sm text-[#CBD5E1]">
                      {config.mode === 'realtime' ? (
                        <>
                          Menampilkan hasil pencarian dan klasifikasi langsung dari{' '}
                          <strong className="font-semibold text-white">sumber publik resmi aktif</strong>{' '}
                          (YouTube Data API v3, Google Berita, Mastodon, dan Hacker News).
                        </>
                      ) : (
                        <>
                          Mode pengujian menggunakan{' '}
                          <strong className="font-semibold text-white">data simulasi contoh</strong>{' '}
                          (20 data bersih per siklus) untuk menguji ambang batas 30%.
                        </>
                      )}
                    </p>
                  </div>

                  {/* Mode Toggle + Optional Simulation Scenario Pills */}
                  <div className="flex w-full flex-col items-start gap-2.5 lg:w-auto lg:items-end lg:shrink-0">
                    <div
                      role="group"
                      aria-label="Pilih mode pemantauan"
                      className="liquid-glass-subpanel flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl p-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => handleSwitchMode('realtime')}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap ${
                          config.mode === 'realtime'
                            ? 'liquid-glass-active text-white'
                            : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <Globe className="h-3.5 w-3.5" />
                        <span>Data Nyata</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchMode('simulation')}
                        className={`rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap ${
                          config.mode === 'simulation'
                            ? 'liquid-glass-active text-white'
                            : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <span>Mode Simulasi</span>
                      </button>
                    </div>

                    {config.mode === 'simulation' && (
                      <div
                        role="group"
                        aria-label="Pilih skenario simulasi"
                        className="liquid-glass-subpanel flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl p-1.5"
                      >
                        {(['normal', 'batas30', 'krisis'] as ScenarioId[]).map((id) => {
                          const isActive = config.scenarioId === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => handleSwitchScenario(id)}
                              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                                isActive
                                  ? id === 'krisis'
                                    ? 'glass-btn border-[#F87171]/60 bg-[#DC2626] text-white shadow-[0_0_20px_rgba(239,68,68,0.45)]'
                                    : 'liquid-glass-active text-white'
                                  : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
                              }`}
                            >
                              {SCENARIO_PRESETS[id].shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Translucent Status Notification Banner */}
                {notification && (
                  <div
                    className={`mt-6 flex items-start justify-between gap-4 rounded-2xl border p-4 backdrop-blur-xl ${
                      notification.type === 'alert'
                        ? 'border-[#F87171]/55 bg-[#3D0F18]/80 text-[#FECACA]'
                        : notification.type === 'success'
                        ? 'border-[#4ADE80]/45 bg-[#072E20]/75 text-[#BBF7D0]'
                        : 'liquid-glass-panel text-[#E2E8F0]'
                    }`}
                    role="status"
                    aria-live="polite"
                  >
                    <div className="flex items-start gap-3 text-sm">
                      {notification.type === 'alert' ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
                      ) : notification.type === 'success' ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" />
                      ) : (
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                      )}
                      <div>
                        <p className="font-semibold text-white">{notification.title}</p>
                        <p className="mt-0.5 leading-relaxed opacity-90">{notification.message}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotification(null)}
                      className="rounded-lg p-1 opacity-75 hover:opacity-100"
                      aria-label="Tutup notifikasi"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* App Shell Layout: Balanced 248px Glass Left Rail (Desktop) + Scrollable Tab Bar (Mobile) */}
                <div className="mt-6 flex flex-col gap-5 lg:grid lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-6 lg:items-start">
                  <aside className="min-w-0 space-y-4">
                    <nav
                      aria-label="Menu ruang kerja monitoring"
                      className="liquid-glass-panel rounded-2xl p-2 flex lg:flex-col gap-1.5 overflow-x-auto max-w-full"
                    >
                      {WORKSPACE_TABS.map((tab) => {
                        const isActive = activeTab === tab.id;
                        const Icon = tab.icon;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 lg:shrink text-left ${
                              isActive
                                ? 'liquid-glass-active text-white'
                                : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                isActive ? 'text-white' : 'text-[#38BDF8]'
                              }`}
                            />
                            <span>{tab.label}</span>
                          </button>
                        );
                      })}
                    </nav>

                    {/* Compact Glass Cycle Summary inside Sidebar on Desktop */}
                    <div className="hidden lg:block liquid-glass-panel rounded-2xl p-4 space-y-3">
                      <p className="text-xs font-semibold text-[#38BDF8]">Ringkasan Siklus Aktif</p>
                      <div className="space-y-2.5 text-[13px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#94A3B8]">Mode Data</span>
                          <span className="font-medium text-white">
                            {config.mode === 'realtime' ? 'Data Nyata' : 'Simulasi'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#94A3B8]">Data Bersih</span>
                          <span className="font-semibold text-white tabular-nums">
                            <AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} />{' '}
                            entri
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#94A3B8]">Sentimen Negatif</span>
                          <span
                            className={`font-semibold tabular-nums transition-colors duration-300 ${
                              analytics.isAlertTriggered ? 'text-[#F87171]' : 'text-[#4ADE80]'
                            }`}
                          >
                            <AnimatedNumber
                              value={analytics.negatifPct}
                              decimals={1}
                              suffix="%"
                              resetKey={metricResetKey}
                            />
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#94A3B8]">Status Ambang</span>
                          <span className="font-medium text-white">
                            {analytics.isAlertTriggered ? 'Krisis (>30%)' : 'Terkendali'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleReturnHome}
                        className="liquid-glass-pill-btn mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white"
                      >
                        <ArrowLeft className="h-3.5 w-3.5 text-[#38BDF8]" />
                        <span>Kembali ke Layar Awal</span>
                      </button>
                    </div>
                  </aside>

                  {/* Main Workspace Viewport with Smooth Tab Transition */}
                  <div key={activeTab} className="tab-panel-enter min-w-0">
                    {activeTab === 'dashboard' && (
                      <DashboardView
                        config={config}
                        analytics={analytics}
                        pipelinePhase={pipelinePhase}
                        cycleNumber={cycleNumber}
                        cycleHistory={cycleHistory}
                        draft={draft}
                        metricResetKey={metricResetKey}
                        sourceStatuses={sourceStatuses}
                        geminiStatus={geminiStatus}
                        sentimentEngine={sentimentEngine}
                        isLoadingReal={isLoadingReal}
                        hasSearchedReal={hasSearchedReal}
                        hasMoreRealPages={hasMoreRealPages}
                        realError={realError}
                        onUpdateConfig={handleUpdateConfig}
                        onExecuteRealSearch={(kw, append) => void executeRealSearch(kw, append)}
                        onNavigate={setActiveTab}
                        onSelectTopicFilter={handleSelectTopicFilter}
                        onAdvanceStep={handleAdvanceStep}
                        onRunAuto={handleRunSimulation}
                        onResetFlow={handleResetFlow}
                        onContinueMonitoring={handleContinueMonitoring}
                        onCompleteMonitoring={handleCompleteMonitoring}
                        onRestartNewSession={handleRestartNewSession}
                        onExportReport={handleExportReport}
                      />
                    )}

                    {activeTab === 'simulasi' && (
                      <SimulationConfigView
                        config={config}
                        analytics={analytics}
                        pipelinePhase={pipelinePhase}
                        metricResetKey={metricResetKey}
                        sourceStatuses={sourceStatuses}
                        geminiStatus={geminiStatus}
                        sentimentEngine={sentimentEngine}
                        isLoadingReal={isLoadingReal}
                        onSwitchMode={handleSwitchMode}
                        onUpdateConfig={handleUpdateConfig}
                        onSwitchScenario={handleSwitchScenario}
                        onExecuteRealSearch={(kw) => void executeRealSearch(kw, false)}
                        onRunSimulation={handleRunSimulation}
                        onAdvanceStep={handleAdvanceStep}
                        onResetFlow={handleResetFlow}
                        onNavigate={setActiveTab}
                      />
                    )}

                    {activeTab === 'data' && (
                      <DataCleaningView
                        mode={config.mode}
                        analytics={analytics}
                        metricResetKey={metricResetKey}
                        isLoadingReal={isLoadingReal}
                        initialTopicFilter={topicFilter}
                        onClearTopicFilter={() => setTopicFilter('')}
                      />
                    )}

                    {activeTab === 'klarifikasi' && (
                      <ClarificationView
                        mode={config.mode}
                        keyword={config.keyword}
                        analytics={analytics}
                        metricResetKey={metricResetKey}
                        draft={draft}
                        onUpdateDraft={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
                        onApplyTemplate={(tplId) =>
                          syncDraftWithTemplate(tplId, config.keyword, analytics, config.mode)
                        }
                      />
                    )}
                  </div>
                </div>
              </div>
            </section>
          </main>

          {/* Midnight Navy Liquid Glass Footer */}
          <SiteFooter
            onOpenLegalPage={handleOpenLegalPage}
            onReturnHome={handleReturnHome}
          />
        </div>
      )}
    </div>
  );
}
