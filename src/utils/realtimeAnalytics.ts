import {
  CleanRecord,
  ComputedAnalytics,
  PlatformBreakdown,
  RecommendationItem,
  RemovedRecord,
  SentimentLabel,
  TopicItem,
  TrendPoint,
} from '../types/sentiment';
import { VISIBLE_REAL_PLATFORMS } from '../config/platformVisibility';

export function buildEmptyRealtimeAnalytics(keyword: string): ComputedAnalytics {
  const displayKw = keyword.trim() || 'topik pencarian';
  return {
    totalRaw: 0,
    removedTotal: 0,
    spamCount: 0,
    duplicateCount: 0,
    botCount: 0,
    totalClean: 0,
    positifCount: 0,
    netralCount: 0,
    negatifCount: 0,
    positifPct: 0,
    netralPct: 0,
    negatifPct: 0,
    isAlertTriggered: false,
    cleanRecords: [],
    removedRecords: [],
    trendSeries: [],
    dominantTopics: [],
    platformBreakdowns: [],
    recommendations: [
      {
        id: 'rec-idle-1',
        priority: 'Rutin',
        title: 'Siap Mengambil Data Publik Nyata',
        description: `Masukkan kata kunci lalu tekan "Cari Data Nyata" untuk mengambil percakapan dan berita terbaru terkait "${displayKw}".`,
        unit: 'Tim Monitoring & Analisis',
      },
    ],
  };
}

function formatSlotLabel(ms: number, spanMs: number): string {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wib = new Date(ms + wibOffsetMs);
  if (spanMs > 36 * 60 * 60 * 1000) {
    const dd = String(wib.getUTCDate()).padStart(2, '0');
    const mo = String(wib.getUTCMonth() + 1).padStart(2, '0');
    return `${dd}/${mo}`;
  }
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const mm = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function mergeAndRecomputeRealtimeAnalytics(
  prevClean: CleanRecord[],
  prevRemoved: RemovedRecord[],
  nextClean: CleanRecord[],
  nextRemoved: RemovedRecord[],
  keyword: string
): ComputedAnalytics {
  const cleanMap = new Map<string, CleanRecord>();
  for (const r of prevClean) cleanMap.set(r.id, r);
  for (const r of nextClean) cleanMap.set(r.id, r);

  const removedMap = new Map<string, RemovedRecord>();
  for (const r of prevRemoved) removedMap.set(r.id, r);
  for (const r of nextRemoved) removedMap.set(r.id, r);

  const mergedCleanRaw = Array.from(cleanMap.values());
  const mergedRemoved = Array.from(removedMap.values());

  const getMs = (rec: CleanRecord) => {
    const parsed = rec.publishedAt ? new Date(rec.publishedAt).getTime() : NaN;
    return Number.isNaN(parsed) ? Date.now() : parsed;
  };

  mergedCleanRaw.sort((a, b) => getMs(b) - getMs(a));

  const times = mergedCleanRaw.map(getMs);
  const minMs = times.length > 0 ? Math.min(...times) : Date.now();
  const maxMs = times.length > 0 ? Math.max(...times) : minMs;
  const spanMs = Math.max(1, maxMs - minMs);
  const slotCount = Math.min(7, Math.max(1, mergedCleanRaw.length));

  const cleanRecords = mergedCleanRaw.map((rec) => {
    const ms = getMs(rec);
    const ratio = (ms - minMs) / spanMs;
    const slotIndex = slotCount <= 1 ? 0 : Math.min(slotCount - 1, Math.floor(ratio * slotCount));
    return {
      ...rec,
      slotIndex,
    };
  });

  const spamCount = mergedRemoved.filter((r) => r.reason === 'Spam').length;
  const duplicateCount = mergedRemoved.filter((r) => r.reason === 'Duplikat').length;
  const botCount = mergedRemoved.filter((r) => r.reason === 'Akun Bot').length;
  const removedTotal = mergedRemoved.length;
  const totalClean = cleanRecords.length;
  const totalRaw = totalClean + removedTotal;

  const positifCount = cleanRecords.filter((r) => r.sentiment === 'Positif').length;
  const netralCount = cleanRecords.filter((r) => r.sentiment === 'Netral').length;
  const negatifCount = cleanRecords.filter((r) => r.sentiment === 'Negatif').length;

  const positifPct = totalClean > 0 ? (positifCount / totalClean) * 100 : 0;
  const netralPct = totalClean > 0 ? (netralCount / totalClean) * 100 : 0;
  const negatifPct = totalClean > 0 ? (negatifCount / totalClean) * 100 : 0;

  const isAlertTriggered = totalClean > 0 && negatifCount * 100 > totalClean * 30;

  const trendSeries: TrendPoint[] =
    totalClean === 0
      ? []
      : Array.from({ length: slotCount }, (_, idx) => {
          const slotMs =
            slotCount === 1 ? minMs : minMs + (idx / Math.max(1, slotCount - 1)) * spanMs;
          const slotItems = cleanRecords.filter((r) => r.slotIndex === idx);
          return {
            label: formatSlotLabel(slotMs, spanMs),
            positif: slotItems.filter((r) => r.sentiment === 'Positif').length,
            netral: slotItems.filter((r) => r.sentiment === 'Netral').length,
            negatif: slotItems.filter((r) => r.sentiment === 'Negatif').length,
            totalClean: slotItems.length,
          };
        });

  const topicMap = new Map<string, { total: number; pos: number; net: number; neg: number }>();
  for (const item of cleanRecords) {
    const entry = topicMap.get(item.topic) ?? { total: 0, pos: 0, net: 0, neg: 0 };
    entry.total += 1;
    if (item.sentiment === 'Positif') entry.pos += 1;
    else if (item.sentiment === 'Netral') entry.net += 1;
    else entry.neg += 1;
    topicMap.set(item.topic, entry);
  }

  const dominantTopics: TopicItem[] = Array.from(topicMap.entries())
    .map(([topic, counts]) => {
      let dominantSentiment: SentimentLabel = 'Netral';
      if (counts.neg >= counts.pos && counts.neg >= counts.net && counts.neg > 0) {
        dominantSentiment = 'Negatif';
      } else if (counts.pos >= counts.net && counts.pos > counts.neg) {
        dominantSentiment = 'Positif';
      }
      return { topic, count: counts.total, dominantSentiment };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const platformBreakdowns: PlatformBreakdown[] = VISIBLE_REAL_PLATFORMS
    .map((platform) => {
      const items = cleanRecords.filter((r) => r.platform === platform);
      return {
        platform,
        positif: items.filter((r) => r.sentiment === 'Positif').length,
        netral: items.filter((r) => r.sentiment === 'Netral').length,
        negatif: items.filter((r) => r.sentiment === 'Negatif').length,
        total: items.length,
      };
    })
    .filter((b) => b.total > 0);

  const topTopic = dominantTopics[0]?.topic ?? keyword;
  const recommendations: RecommendationItem[] =
    totalClean === 0
      ? [
          {
            id: 'rec-empty-1',
            priority: 'Rutin',
            title: 'Tidak Ada Data Relevan Ditemukan',
            description: `Pencarian untuk "${keyword}" belum menemukan data publik bersih dari sumber yang dipilih.`,
            unit: 'Tim Monitoring & Analisis',
          },
        ]
      : isAlertTriggered
      ? [
          {
            id: 'rec-real-crisis-1',
            priority: 'Tinggi',
            title: 'Aktifkan Rilis Klarifikasi Resmi Tim Humas',
            description: `Dari ${totalClean} percakapan dan berita nyata untuk "${keyword}", sentimen negatif mencapai ${negatifPct.toFixed(
              1
            )}% (${negatifCount} entri), melampaui batas 30%. Prioritaskan klarifikasi atas topik "${topTopic}".`,
            unit: 'Tim Humas & Komunikasi Publik',
          },
          {
            id: 'rec-real-crisis-2',
            priority: 'Tinggi',
            title: 'Verifikasi Sumber Berita & Komentar Negatif',
            description:
              'Tinjau tautan asli pada tab Data & Pembersihan untuk memvalidasi konteks sebelum merilis tanggapan resmi.',
            unit: 'Tim Verifikasi & Media',
          },
        ]
      : [
          {
            id: 'rec-real-norm-1',
            priority: 'Rutin',
            title: 'Kondisi Opini Publik Terkendali',
            description: `Dari ${totalClean} data publik nyata terkait "${keyword}", sentimen negatif tercatat ${negatifPct.toFixed(
              1
            )}% (${negatifCount} entri), tidak melebihi batas 30%.`,
            unit: 'Tim Monitoring & Analisis',
          },
          {
            id: 'rec-real-norm-2',
            priority: 'Sedang',
            title: `Pantau Topik Dominan "${topTopic}"`,
            description:
              'Topik tersebut paling sering muncul pada data publik terbaru. Buka tautan sumber asli untuk membaca konteks lengkap.',
            unit: 'Tim Humas & Konten Digital',
          },
        ];

  return {
    totalRaw,
    removedTotal,
    spamCount,
    duplicateCount,
    botCount,
    totalClean,
    positifCount,
    netralCount,
    negatifCount,
    positifPct,
    netralPct,
    negatifPct,
    isAlertTriggered,
    cleanRecords,
    removedRecords: mergedRemoved,
    trendSeries,
    dominantTopics,
    platformBreakdowns,
    recommendations,
  };
}
