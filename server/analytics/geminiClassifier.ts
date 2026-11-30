import { GoogleGenAI, Type } from '@google/genai';
import type { GeminiClassifierStatus, SentimentLabel } from '../types.ts';
import { sanitizeErrorMessage } from '../utils/security.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

export interface GeminiItemInput {
  id: string;
  text: string;
}

export interface GeminiItemClassification {
  sentiment: SentimentLabel;
  topic?: string;
}

export interface GeminiBatchResult {
  usedGemini: boolean;
  engine: 'gemini' | 'lexicon' | 'lexicon_fallback';
  classifications: Map<string, GeminiItemClassification>;
}

let lastFallbackReason: string | null = null;

function getConfiguredGeminiApiKey(): string | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

export function getGeminiClassifierStatus(): GeminiClassifierStatus {
  const key = getConfiguredGeminiApiKey();
  if (!key) {
    return {
      configured: false,
      active: false,
      model: GEMINI_MODEL,
      message:
        'GEMINI_API_KEY tidak tersedia di server; klasifikasi sentimen menggunakan mesin leksikon lokal Bahasa Indonesia/Inggris (bukan kredensial media sosial).',
    };
  }

  if (lastFallbackReason) {
    return {
      configured: true,
      active: false,
      model: GEMINI_MODEL,
      message: `GEMINI_API_KEY terdeteksi, namun permintaan Gemini tidak berhasil (${lastFallbackReason}); klasifikasi otomatis beralih ke mesin leksikon lokal.`,
    };
  }

  return {
    configured: true,
    active: true,
    model: GEMINI_MODEL,
    message:
      'GEMINI_API_KEY terdeteksi di server untuk klasifikasi sentimen AI otomatis (terpisah dari kredensial API media sosial).',
  };
}

function normalizeSentiment(raw: string | undefined): SentimentLabel | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (lower === 'positif' || lower === 'positive') return 'Positif';
  if (lower === 'negatif' || lower === 'negative') return 'Negatif';
  if (lower === 'netral' || lower === 'neutral') return 'Netral';
  return null;
}

export async function classifyRecordsWithGemini(
  items: GeminiItemInput[],
  keyword: string
): Promise<GeminiBatchResult> {
  const apiKey = getConfiguredGeminiApiKey();
  if (!apiKey || items.length === 0) {
    return {
      usedGemini: false,
      engine: 'lexicon',
      classifications: new Map(),
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const batchItems = items.slice(0, 40).map((item) => ({
      id: item.id,
      text: item.text.slice(0, 320),
    }));

    const prompt = [
      `Anda adalah analis sentimen publik untuk pemantauan kata kunci "${keyword}".`,
      'Klasifikasikan setiap entri teks berikut menjadi tepat satu label sentimen: "Positif", "Netral", atau "Negatif", serta topik ringkas 1-3 kata dalam Bahasa Indonesia.',
      'Jangan mengarang data baru; nilai hanya berdasarkan teks entri.',
      `Data entri:\n${JSON.stringify(batchItems)}`,
    ].join('\n\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            results: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  sentiment: { type: Type.STRING },
                  topic: { type: Type.STRING },
                },
                required: ['id', 'sentiment', 'topic'],
              },
            },
          },
          required: ['results'],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      lastFallbackReason = 'respons kosong dari model';
      return {
        usedGemini: false,
        engine: 'lexicon_fallback',
        classifications: new Map(),
      };
    }

    const parsed = JSON.parse(rawText) as {
      results?: { id?: string; sentiment?: string; topic?: string }[];
    };

    const map = new Map<string, GeminiItemClassification>();
    for (const row of parsed.results || []) {
      if (!row.id) continue;
      const normalized = normalizeSentiment(row.sentiment);
      if (!normalized) continue;
      const cleanTopic = (row.topic || '').replace(/\s+/g, ' ').trim();
      map.set(row.id, {
        sentiment: normalized,
        topic: cleanTopic && cleanTopic.length <= 48 ? cleanTopic : undefined,
      });
    }

    if (map.size === 0) {
      lastFallbackReason = 'format hasil tidak valid';
      return {
        usedGemini: false,
        engine: 'lexicon_fallback',
        classifications: new Map(),
      };
    }

    lastFallbackReason = null;
    return {
      usedGemini: true,
      engine: 'gemini',
      classifications: map,
    };
  } catch (err) {
    const safeMsg = sanitizeErrorMessage(err, [apiKey]).slice(0, 180);
    lastFallbackReason = safeMsg;
    console.warn('Gemini classification fallback to lexicon:', safeMsg);
    return {
      usedGemini: false,
      engine: 'lexicon_fallback',
      classifications: new Map(),
    };
  }
}
