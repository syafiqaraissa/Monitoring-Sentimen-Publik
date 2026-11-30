import { createHash } from 'crypto';
import type {
  ConnectorResult,
  ConnectorSearchParams,
  RawFetchedItem,
  SourceConnectionStatus,
} from '../types.ts';
import { safeHttpUrl, sanitizeErrorMessage, STATUS_LABELS } from '../utils/security.ts';

function decodeEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtml(input: string): string {
  return decodeEntities(input)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(xml: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = xml.match(regex);
  return match ? match[1].trim() : '';
}

export function getGoogleNewsStatus(): SourceConnectionStatus {
  return {
    id: 'google_news',
    name: 'Google Berita (RSS Publik)',
    categoryLabel: 'Berita & Media Publik',
    requiresKey: false,
    requiredEnvVars: [],
    configured: true,
    keywordCommentMonitoringSupported: true,
    status: 'connected',
    statusLabel: STATUS_LABELS.connected,
    message: 'Tersedia untuk pencarian tajuk berita publik berbahasa Indonesia secara real-time.',
    supportedFunctions: [
      'Pencarian berita publik berdasarkan kata kunci (RSS search)',
      'Nama penerbit resmi, tanggal publikasi, dan tautan artikel asli',
    ],
    accountRequirements: 'Tidak memerlukan kunci API atau akun pengembang.',
    rateLimitInfo: 'Batas wajar permintaan RSS publik.',
    restrictions: 'Hanya mengembalikan tajuk dan metadata artikel berita, bukan komentar pembaca.',
  };
}

export async function searchGoogleNews(params: ConnectorSearchParams): Promise<ConnectorResult> {
  const keyword = params.keyword.trim();
  const offset = Math.max(0, Number.parseInt(params.pageToken || '0', 10) || 0);
  const limit = params.limit ?? 15;

  if (!keyword) {
    return {
      sourceStatus: {
        ...getGoogleNewsStatus(),
        fetchedCount: 0,
        message: 'Masukkan kata kunci untuk mencari berita publik.',
      },
      items: [],
    };
  }

  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(keyword)}&hl=id&gl=ID&ceid=ID:id`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'MonitoringSentimenPublik/1.0 (Official RSS Reader)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!response.ok) {
      return {
        sourceStatus: {
          ...getGoogleNewsStatus(),
          status: 'connection_failed',
          statusLabel: STATUS_LABELS.connection_failed,
          fetchedCount: 0,
          message: `Permintaan Google Berita gagal (HTTP ${response.status}).`,
        },
        items: [],
      };
    }

    const xmlText = await response.text();
    const retrievedAt = new Date().toISOString();
    const itemMatches = xmlText.match(/<item>([\s\S]*?)<\/item>/gi) ?? [];

    const allParsed: RawFetchedItem[] = [];
    for (let i = 0; i < itemMatches.length; i++) {
      const block = itemMatches[i];
      const rawTitle = stripHtml(extractTag(block, 'title'));
      const safeLink = safeHttpUrl(decodeEntities(extractTag(block, 'link')));
      const pubDateRaw = stripHtml(extractTag(block, 'pubDate'));
      const sourceName = stripHtml(extractTag(block, 'source')) || 'Portal Berita';
      const guid = stripHtml(extractTag(block, 'guid')) || safeLink || `gn-${i}`;

      if (!rawTitle || !safeLink) continue;

      const suffixPattern = ` - ${sourceName}`;
      const cleanTitle = rawTitle.endsWith(suffixPattern)
        ? rawTitle.slice(0, -suffixPattern.length).trim()
        : rawTitle;

      const parsedDate = pubDateRaw ? new Date(pubDateRaw) : new Date();
      const validMs = Number.isNaN(parsedDate.getTime()) ? Date.now() : parsedDate.getTime();

      const uniqueHash = createHash('sha256')
        .update(`${guid}|${safeLink}|${cleanTitle}`)
        .digest('base64url')
        .slice(0, 16);

      allParsed.push({
        id: `gn-${uniqueHash}`,
        sourceId: 'google_news',
        platform: 'Google Berita',
        author: sourceName,
        content: cleanTitle,
        postTitle: cleanTitle,
        publishedAt: new Date(validMs).toISOString(),
        publishedMs: validMs,
        retrievedAt,
        metadata: `Media: ${sourceName} · Umpan RSS Google Berita ID`,
        location: 'Data tidak tersedia',
        sourceUrl: safeLink,
      });
    }

    const pageSlice = allParsed.slice(offset, offset + limit);
    const hasMore = offset + limit < allParsed.length;

    if (pageSlice.length === 0) {
      return {
        sourceStatus: {
          ...getGoogleNewsStatus(),
          fetchedCount: 0,
          message: `Tidak ada berita relevan ditemukan di Google Berita untuk "${keyword}".`,
        },
        items: [],
      };
    }

    return {
      sourceStatus: {
        ...getGoogleNewsStatus(),
        fetchedCount: pageSlice.length,
        message: `Berhasil mengambil ${pageSlice.length} berita publik relevan.`,
      },
      items: pageSlice,
      nextPageToken: hasMore ? String(offset + limit) : undefined,
    };
  } catch (err) {
    return {
      sourceStatus: {
        ...getGoogleNewsStatus(),
        status: 'connection_failed',
        statusLabel: STATUS_LABELS.connection_failed,
        fetchedCount: 0,
        message: `Permintaan Google Berita gagal: ${sanitizeErrorMessage(err, [])}`,
      },
      items: [],
    };
  }
}
