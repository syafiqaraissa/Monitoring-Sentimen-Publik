import { classifyRecordsWithGemini } from './geminiClassifier.ts';
import type {
  CleanRecord,
  ComputedAnalytics,
  PlatformBreakdown,
  PlatformType,
  RawFetchedItem,
  RecommendationItem,
  RemovedRecord,
  SentimentLabel,
  TopicItem,
  TrendPoint,
} from '../types.ts';

const POSITIVE_WORDS = new Set([
  'baik', 'bagus', 'hebat', 'mantap', 'sukses', 'positif', 'aman', 'lancar', 'nyaman',
  'cepat', 'membantu', 'apresiasi', 'dukung', 'mendukung', 'unggul', 'maju', 'solusi',
  'optimal', 'stabil', 'bersih', 'sehat', 'terbaik', 'membaik', 'meningkat', 'berhasil',
  'gratis', 'transparan', 'resmi', 'sigap', 'ramah', 'puas', 'juara', 'inovasi', 'peduli',
  'good', 'great', 'best', 'positive', 'success', 'improved', 'helpful', 'clear', 'safe',
  'clean', 'progress', 'support', 'effective', 'reliable', 'fast', 'awesome', 'love',
]);

const NEGATIVE_WORDS = new Set([
  'buruk', 'jelek', 'gagal', 'parah', 'rusak', 'banjir', 'macet', 'krisis', 'keluhan',
  'kecewa', 'lambat', 'mahal', 'naik', 'bingung', 'sulit', 'susah', 'masalah', 'kendala',
  'korupsi', 'bencana', 'korban', 'tewas', 'luka', 'bahaya', 'cemas', 'marah', 'protes',
  'demo', 'tolak', 'menolak', 'terlambat', 'gangguan', 'error', 'bocor', 'bohong', 'hoaks',
  'ancaman', 'rugikan', 'merugikan', 'macet', 'kotor', 'sampah', 'antre', 'penipuan',
  'bad', 'worst', 'fail', 'failed', 'crisis', 'problem', 'issue', 'broken', 'slow',
  'expensive', 'angry', 'hard', 'difficult', 'damage', 'warning', 'danger', 'bug', 'crash',
  'terrible', 'awful', 'poor', 'hate', 'concern', 'complaint', 'risk', 'delay', 'flood',
]);

const NEGATIONS = new Set(['tidak', 'bukan', 'belum', 'kurang', 'tak', 'jangan', 'not', 'no', 'never', "don't", "can't"]);

const SPAM_PATTERNS = [
  /pinjol/i,
  /slot\s*gacor/i,
  /judi\s*online/i,
  /klik\s+link\s+bio/i,
  /followers?\s+murah/i,
  /profit\s+harian/i,
  /dana\s+instan/i,
  /wa\.me\//i,
];

const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'dengan', 'atau', 'ini', 'itu',
  'ada', 'adalah', 'dalam', 'akan', 'juga', 'oleh', 'karena', 'agar', 'sudah', 'belum',
  'tidak', 'bisa', 'dapat', 'saat', 'lagi', 'lebih', 'masih', 'jadi', 'sebagai', 'kata',
  'tentang', 'secara', 'harus', 'tahun', 'hari', 'bulan', 'baru', 'warga', 'publik',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'has', 'are', 'was',
  'were', 'not', 'but', 'what', 'when', 'where', 'which', 'their', 'they', 'them',
  'about', 'into', 'over', 'after', 'more', 'most', 'some', 'than', 'then', 'only',
  'http', 'https', 'www', 'com', 'news', 'berita', 'indonesia',
]);

function formatClockWib(ms: number): string {
  const date = new Date(ms);
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wib = new Date(date.getTime() + wibOffsetMs);
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const mm = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatDateSlotLabel(ms: number, spanMs: number): string {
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

function classifySentiment(text: string): SentimentLabel {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let score = 0;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const prevNegated = i > 0 && NEGATIONS.has(tokens[i - 1]);

    if (POSITIVE_WORDS.has(token)) {
      score += prevNegated ? -1 : 1;
    } else if (NEGATIVE_WORDS.has(token)) {
      score += prevNegated ? 0.5 : -1;
    }
  }

  if (score > 0.4) return 'Positif';
  if (score < -0.4) return 'Negatif';
  return 'Netral';
}

function normalizeFingerprint(text: string): string {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

function extractTopicLabel(text: string, fallbackKeyword: string, frequentTerms: string[]): string {
  const lower = text.toLowerCase();
  for (const term of frequentTerms) {
    if (lower.includes(term.toLowerCase())) {
      return term;
    }
  }
  const words = lower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  if (words.length >= 2) {
    return `${capitalize(words[0])} ${capitalize(words[1])}`;
  }
  if (words.length === 1) {
    return capitalize(words[0]);
  }
  return fallbackKeyword.trim() || 'Topik Umum';
}

function capitalize(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function computeTopTerms(items: RawFetchedItem[], keyword: string): string[] {
  const keywordWords = new Set(
    keyword
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );

  const counts = new Map<string, number>();
  for (const item of items) {
    const words = item.content
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOPWORDS.has(w) && !keywordWords.has(w));

    const uniqueInDoc = new Set(words);
    for (const w of uniqueInDoc) {
      counts.set(w, (counts.get(w) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word]) => capitalize(word));
}

export interface AnalyzedRealDataResult {
  analytics: ComputedAnalytics;
  sentimentEngine: 'gemini' | 'lexicon' | 'lexicon_fallback';
}

export async function analyzeRealFetchedData(
  rawItems: RawFetchedItem[],
  keyword: string
): Promise<AnalyzedRealDataResult> {
  const seenContent = new Set<string>();
  const seenCleanIds = new Set<string>();
  const authorCounts = new Map<string, number>();
  const cleanRawItems: { item: RawFetchedItem; sentiment: SentimentLabel }[] = [];
  const removedRecords: RemovedRecord[] = [];

  for (const item of rawItems) {
    const timeLabel = formatClockWib(item.publishedMs);
    const nextRemovedId = () => `rm-${item.id}-${removedRecords.length}`;
    const isSpam = SPAM_PATTERNS.some((re) => re.test(item.content));
    if (isSpam) {
      removedRecords.push({
        id: nextRemovedId(),
        platform: item.platform,
        author: item.author,
        content: item.content,
        reason: 'Spam',
        timestamp: timeLabel,
        sourceUrl: item.sourceUrl,
      });
      continue;
    }

    const fingerprint = normalizeFingerprint(item.content);
    if (!fingerprint || seenContent.has(fingerprint)) {
      removedRecords.push({
        id: nextRemovedId(),
        platform: item.platform,
        author: item.author,
        content: item.content,
        reason: 'Duplikat',
        timestamp: timeLabel,
        sourceUrl: item.sourceUrl,
      });
      continue;
    }
    seenContent.add(fingerprint);

    const authorKey = `${item.sourceId}:${item.author.toLowerCase()}`;
    const prevCount = authorCounts.get(authorKey) ?? 0;
    authorCounts.set(authorKey, prevCount + 1);
    if (item.sourceId !== 'google_news' && prevCount >= 3) {
      removedRecords.push({
        id: nextRemovedId(),
        platform: item.platform,
        author: item.author,
        content: item.content,
        reason: 'Akun Bot',
        timestamp: timeLabel,
        sourceUrl: item.sourceUrl,
      });
      continue;
    }

    let uniqueItem = item;
    if (seenCleanIds.has(item.id)) {
      uniqueItem = { ...item, id: `${item.id}-${cleanRawItems.length}` };
    }
    seenCleanIds.add(uniqueItem.id);

    cleanRawItems.push({
      item: uniqueItem,
      sentiment: classifySentiment(`${uniqueItem.postTitle} ${uniqueItem.content}`),
    });
  }

  // Classify clean records using Gemini AI when GEMINI_API_KEY is available on server
  const geminiBatch = await classifyRecordsWithGemini(
    cleanRawItems.map(({ item }) => ({
      id: item.id,
      text:
        item.postTitle && item.postTitle !== item.content
          ? `[${item.platform}] ${item.postTitle}: ${item.content}`
          : `[${item.platform}] ${item.content}`,
    })),
    keyword
  );

  // Sort chronologically ascending for time-slot bucketing
  const sortedByTime = [...cleanRawItems].sort((a, b) => a.item.publishedMs - b.item.publishedMs);
  const minMs = sortedByTime[0]?.item.publishedMs ?? Date.now();
  const maxMs = sortedByTime[sortedByTime.length - 1]?.item.publishedMs ?? minMs;
  const spanMs = Math.max(1, maxMs - minMs);
  const slotCount = Math.min(7, Math.max(1, sortedByTime.length));

  const frequentTerms = computeTopTerms(
    cleanRawItems.map((c) => c.item),
    keyword
  );

  const fallbackRetrievedAt = new Date().toISOString();
  const cleanRecords: CleanRecord[] = cleanRawItems.map(({ item, sentiment }) => {
    const ratio = (item.publishedMs - minMs) / spanMs;
    const slotIndex = slotCount <= 1 ? 0 : Math.min(slotCount - 1, Math.floor(ratio * slotCount));
    const aiMatch = geminiBatch.classifications.get(item.id);

    return {
      id: item.id,
      platform: item.platform,
      sourceId: item.sourceId,
      author: item.author,
      content: item.content,
      postTitle: item.postTitle,
      publishedAt: item.publishedAt,
      retrievedAt: item.retrievedAt || fallbackRetrievedAt,
      metadata: item.metadata,
      location: item.location || 'Data tidak tersedia',
      sourceUrl: item.sourceUrl,
      sentiment: aiMatch ? aiMatch.sentiment : sentiment,
      classificationSource: aiMatch ? 'gemini' : 'lexicon',
      topic: aiMatch?.topic || extractTopicLabel(item.content, keyword, frequentTerms),
      timestamp: formatClockWib(item.publishedMs),
      slotIndex,
    };
  });

  // Sort newest first for display tables & feed
  const msById = new Map<string, number>(cleanRawItems.map((c) => [c.item.id, c.item.publishedMs]));
  cleanRecords.sort((a, b) => (msById.get(b.id) ?? 0) - (msById.get(a.id) ?? 0));

  const spamCount = removedRecords.filter((r) => r.reason === 'Spam').length;
  const duplicateCount = removedRecords.filter((r) => r.reason === 'Duplikat').length;
  const botCount = removedRecords.filter((r) => r.reason === 'Akun Bot').length;
  const removedTotal = removedRecords.length;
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
          const itemsInSlot = cleanRecords.filter((r) => r.slotIndex === idx);
          return {
            label: formatDateSlotLabel(slotMs, spanMs),
            positif: itemsInSlot.filter((r) => r.sentiment === 'Positif').length,
            netral: itemsInSlot.filter((r) => r.sentiment === 'Netral').length,
            negatif: itemsInSlot.filter((r) => r.sentiment === 'Negatif').length,
            totalClean: itemsInSlot.length,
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
      return {
        topic,
        count: counts.total,
        dominantSentiment,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const platformOrder: PlatformType[] = [
    'Google Berita',
    'Mastodon',
    'Hacker News',
    'YouTube',
    'X',
    'Instagram',
    'TikTok',
  ];
  const platformBreakdowns: PlatformBreakdown[] = platformOrder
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
            description: `Pencarian untuk "${keyword}" belum menghasilkan data bersih dari sumber yang dipilih. Coba gunakan kata kunci yang lebih umum atau aktifkan sumber tambahan.`,
            unit: 'Tim Monitoring & Analisis',
          },
        ]
      : isAlertTriggered
      ? [
          {
            id: 'rec-real-crisis-1',
            priority: 'Tinggi',
            title: 'Aktifkan Rilis Klarifikasi Resmi Tim Humas',
            description: `Dari ${totalClean} percakapan/berita publik nyata untuk "${keyword}", sentimen negatif mencapai ${negatifPct.toFixed(
              1
            )}% (${negatifCount} entri), melampaui batas 30%. Siapkan penjelasan faktual mengenai topik "${topTopic}".`,
            unit: 'Tim Humas & Komunikasi Publik',
          },
          {
            id: 'rec-real-crisis-2',
            priority: 'Tinggi',
            title: 'Verifikasi Sumber Berita & Komentar Negatif',
            description:
              'Periksa tautan asli setiap berita dan komentar negatif di tab Data & Pembersihan untuk memvalidasi konteks sebelum merilis tanggapan resmi.',
            unit: 'Tim Verifikasi & Media',
          },
          {
            id: 'rec-real-crisis-3',
            priority: 'Sedang',
            title: 'Pantau Siklus Lanjutan Secara Berkala',
            description:
              'Muat halaman berikutnya atau jalankan pembaruan siklus untuk memantau apakah sentimen negatif menurun setelah klarifikasi.',
            unit: 'Tim Monitoring & Analisis',
          },
        ]
      : [
          {
            id: 'rec-real-norm-1',
            priority: 'Rutin',
            title: 'Kondisi Opini Publik Terkendali',
            description: `Dari ${totalClean} data publik nyata terkait "${keyword}", sentimen negatif tercatat ${negatifPct.toFixed(
              1
            )}% (${negatifCount} entri), tidak melebihi batas 30%. Pertahankan pemantauan rutin.`,
            unit: 'Tim Monitoring & Analisis',
          },
          {
            id: 'rec-real-norm-2',
            priority: 'Sedang',
            title: `Pantau Dinamika Topik "${topTopic}"`,
            description:
              'Topik tersebut paling sering muncul pada hasil pencarian terkini. Gunakan tautan sumber asli untuk meninjau konteks lengkapnya.',
            unit: 'Tim Humas & Konten Digital',
          },
        ];

  return {
    analytics: {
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
      removedRecords,
      trendSeries,
      dominantTopics,
      platformBreakdowns,
      recommendations,
    },
    sentimentEngine: geminiBatch.engine,
  };
}
