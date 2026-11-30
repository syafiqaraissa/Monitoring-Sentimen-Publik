import type {
  ConnectorResult,
  ConnectorSearchParams,
  RawFetchedItem,
  SourceConnectionStatus,
} from '../types.ts';
import { sanitizeErrorMessage, STATUS_LABELS } from '../utils/security.ts';

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/gi, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#x2F;/gi, '/')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<p>/gi, ' ')
      .replace(/<\/p>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

interface AlgoliaHit {
  objectID: string;
  author?: string;
  comment_text?: string;
  story_title?: string;
  title?: string;
  created_at?: string;
  created_at_i?: number;
}

interface AlgoliaSearchResponse {
  hits?: AlgoliaHit[];
  nbPages?: number;
}

export function getHackerNewsStatus(): SourceConnectionStatus {
  return {
    id: 'hacker_news',
    name: 'Hacker News (Algolia API Publik)',
    categoryLabel: 'Forum Diskusi Teknis',
    requiresKey: false,
    requiredEnvVars: [],
    configured: true,
    keywordCommentMonitoringSupported: true,
    status: 'connected',
    statusLabel: STATUS_LABELS.connected,
    message: 'Tersedia untuk mengambil komentar diskusi publik dari Hacker News Algolia API.',
    supportedFunctions: [
      'Pencarian komentar forum berdasarkan kata kunci & urutan terbaru (search_by_date)',
      'Paginasi halaman hasil komentar',
    ],
    accountRequirements: 'Endpoint publik tanpa kunci API.',
    rateLimitInfo: 'Hingga 10.000 permintaan per jam per IP dari Algolia HN Search API.',
    restrictions: 'Didominasi diskusi teknologi/global berbahasa Inggris dan tidak menyertakan lokasi penulis.',
  };
}

export async function searchHackerNews(params: ConnectorSearchParams): Promise<ConnectorResult> {
  const keyword = params.keyword.trim();
  const page = Math.max(0, Number.parseInt(params.pageToken || '0', 10) || 0);
  const limit = params.limit ?? 15;

  if (!keyword) {
    return {
      sourceStatus: {
        ...getHackerNewsStatus(),
        fetchedCount: 0,
        message: 'Masukkan kata kunci untuk mencari diskusi Hacker News.',
      },
      items: [],
    };
  }

  const url = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(
    keyword
  )}&tags=comment&hitsPerPage=${limit}&page=${page}`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'MonitoringSentimenPublik/1.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!response.ok) {
      return {
        sourceStatus: {
          ...getHackerNewsStatus(),
          status: 'connection_failed',
          statusLabel: STATUS_LABELS.connection_failed,
          fetchedCount: 0,
          message: `Permintaan API Hacker News gagal (HTTP ${response.status}).`,
        },
        items: [],
      };
    }

    const data = (await response.json()) as AlgoliaSearchResponse;
    const retrievedAt = new Date().toISOString();
    const hits = Array.isArray(data.hits) ? data.hits : [];

    const items: RawFetchedItem[] = [];
    for (const hit of hits) {
      const text = stripHtml(hit.comment_text || '');
      if (!text) continue;

      const parsedMs = hit.created_at_i
        ? hit.created_at_i * 1000
        : hit.created_at
        ? new Date(hit.created_at).getTime()
        : Date.now();
      const validMs = Number.isNaN(parsedMs) ? Date.now() : parsedMs;

      items.push({
        id: `hn-${hit.objectID}`,
        sourceId: 'hacker_news',
        platform: 'Hacker News',
        author: hit.author || 'anonim',
        content: text.length > 420 ? `${text.slice(0, 417)}...` : text,
        postTitle: stripHtml(hit.story_title || hit.title || 'Diskusi Forum Publik'),
        publishedAt: new Date(validMs).toISOString(),
        publishedMs: validMs,
        retrievedAt,
        metadata: `ID Item HN: ${hit.objectID}`,
        location: 'Data tidak tersedia',
        sourceUrl: `https://news.ycombinator.com/item?id=${encodeURIComponent(hit.objectID)}`,
      });
    }

    if (items.length === 0) {
      return {
        sourceStatus: {
          ...getHackerNewsStatus(),
          fetchedCount: 0,
          message: `Tidak ada komentar forum Hacker News yang cocok untuk "${keyword}".`,
        },
        items: [],
      };
    }

    const totalPages = data.nbPages ?? 1;
    const nextPageToken = page + 1 < totalPages ? String(page + 1) : undefined;

    return {
      sourceStatus: {
        ...getHackerNewsStatus(),
        fetchedCount: items.length,
        message: `Berhasil mengambil ${items.length} komentar forum publik relevan.`,
      },
      items,
      nextPageToken,
    };
  } catch (err) {
    return {
      sourceStatus: {
        ...getHackerNewsStatus(),
        status: 'connection_failed',
        statusLabel: STATUS_LABELS.connection_failed,
        fetchedCount: 0,
        message: `Permintaan API Hacker News gagal: ${sanitizeErrorMessage(err, [])}`,
      },
      items: [],
    };
  }
}
