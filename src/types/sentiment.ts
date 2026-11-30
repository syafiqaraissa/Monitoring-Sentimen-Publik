export type DataMode = 'realtime' | 'simulation';

export type RealSourceId =
  | 'google_news'
  | 'mastodon'
  | 'hacker_news'
  | 'youtube'
  | 'x'
  | 'instagram'
  | 'tiktok';

export type PlatformType =
  | 'Komentar'
  | 'Mention'
  | 'Berita'
  | 'Forum'
  | 'YouTube'
  | 'X'
  | 'Instagram'
  | 'TikTok'
  | 'Google Berita'
  | 'Mastodon'
  | 'Hacker News';

export type SentimentLabel = 'Positif' | 'Netral' | 'Negatif';

export type ScenarioId = 'normal' | 'batas30' | 'krisis';

export type IntegrationStatusCode =
  | 'not_configured'
  | 'awaiting_credentials'
  | 'connected'
  | 'access_restricted'
  | 'connection_failed';

export type IntegrationStatusLabel =
  | 'Not configured'
  | 'Checking...'
  | 'Missing credentials'
  | 'Connected'
  | 'Access restricted'
  | 'Error'
  | 'Belum terhubung'
  | 'Belum tersedia – akses Research API belum disetujui';

export type PipelinePhase =
  | 'configuring'
  | 'collecting'
  | 'cleaning'
  | 'classifying'
  | 'calculating'
  | 'evaluating'
  | 'ready'
  | 'completed';

export type NavigationTab = 'dashboard' | 'simulasi' | 'data' | 'klarifikasi';

export type ClarificationTemplateId = 'rilis_pers' | 'respon_sosmed' | 'tanya_jawab';

export interface CleanRecord {
  id: string;
  platform: PlatformType;
  sourceId?: RealSourceId | 'simulation';
  author: string;
  content: string;
  postTitle?: string;
  publishedAt?: string;
  retrievedAt?: string;
  metadata?: string;
  location: string;
  sourceUrl?: string;
  sentiment: SentimentLabel;
  classificationSource?: 'gemini' | 'lexicon';
  topic: string;
  timestamp: string;
  slotIndex: number;
}

export interface RemovedRecord {
  id: string;
  platform: PlatformType;
  author: string;
  content: string;
  reason: 'Spam' | 'Duplikat' | 'Akun Bot';
  timestamp: string;
  sourceUrl?: string;
}

export interface TrendPoint {
  label: string;
  positif: number;
  netral: number;
  negatif: number;
  totalClean: number;
}

export interface TopicItem {
  topic: string;
  count: number;
  dominantSentiment: SentimentLabel;
}

export interface PlatformBreakdown {
  platform: PlatformType;
  positif: number;
  netral: number;
  negatif: number;
  total: number;
}

export interface RecommendationItem {
  id: string;
  priority: 'Tinggi' | 'Sedang' | 'Rutin';
  title: string;
  description: string;
  unit: string;
}

export interface SourceConnectionStatus {
  id: RealSourceId;
  name: string;
  categoryLabel: string;
  requiresKey: boolean;
  requiredEnvVars: string[];
  configured: boolean;
  keywordCommentMonitoringSupported: boolean;
  status: IntegrationStatusCode;
  statusLabel: IntegrationStatusLabel;
  message: string;
  supportedFunctions: string[];
  accountRequirements: string;
  rateLimitInfo: string;
  restrictions: string;
  fetchedCount?: number;
  setupHint?: string;
}

export interface GeminiClassifierStatus {
  configured: boolean;
  active: boolean;
  model: string;
  message: string;
}

export interface MonitoringConfig {
  mode: DataMode;
  scenarioId: ScenarioId;
  keyword: string;
  targetCategory: 'Brand' | 'Hashtag' | 'Tokoh' | 'Isu';
  platforms: PlatformType[];
  realSources: RealSourceId[];
}

export interface ComputedAnalytics {
  totalRaw: number;
  removedTotal: number;
  spamCount: number;
  duplicateCount: number;
  botCount: number;
  totalClean: number;
  positifCount: number;
  netralCount: number;
  negatifCount: number;
  positifPct: number;
  netralPct: number;
  negatifPct: number;
  isAlertTriggered: boolean;
  cleanRecords: CleanRecord[];
  removedRecords: RemovedRecord[];
  trendSeries: TrendPoint[];
  dominantTopics: TopicItem[];
  platformBreakdowns: PlatformBreakdown[];
  recommendations: RecommendationItem[];
}

export interface ClarificationDraft {
  templateId: ClarificationTemplateId;
  title: string;
  spokesperson: string;
  body: string;
  channels: string[];
  status: 'Draf Awal' | 'Menunggu Persetujuan' | 'Siap Dipublikasikan';
  checklist: {
    faktaTerverifikasi: boolean;
    persetujuanPimpinan: boolean;
    kanalPrioritasDipilih: boolean;
    jadwalPantauLanjutan: boolean;
  };
}

export interface CycleHistoryEntry {
  cycleNumber: number;
  timestamp: string;
  modeLabel: string;
  scenarioLabel: string;
  keyword: string;
  totalClean: number;
  negatifPct: number;
  status: 'Pemantauan Rutin' | 'Peringatan Humas';
}

export interface NotificationBanner {
  id: string;
  type: 'info' | 'success' | 'alert';
  title: string;
  message: string;
}

export interface RealSearchApiResponse {
  keyword: string;
  retrievedAt: string;
  records: CleanRecord[];
  removedRecords: RemovedRecord[];
  analytics: ComputedAnalytics;
  sourceStatuses: SourceConnectionStatus[];
  geminiStatus: GeminiClassifierStatus;
  sentimentEngine: 'gemini' | 'lexicon' | 'lexicon_fallback';
  nextPageTokens: Partial<Record<RealSourceId, string>>;
}
