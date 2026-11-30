import type {
  ConnectorResult,
  ConnectorSearchParams,
  RawFetchedItem,
  SourceConnectionStatus,
} from '../types.ts';
import { safeHttpUrl, sanitizeErrorMessage, STATUS_LABELS } from '../utils/security.ts';

function decodeEntities(input: string): string {
  return input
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

function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/p>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function buildMastodonCandidateTags(keyword: string): string[] {
  const cleaned = keyword.replace(/^#+/, '').trim().toLowerCase();
  const words = cleaned
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9_]/gi, ''))
    .filter((w) => w.length >= 2);

  const candidates: string[] = [];
  if (words.length > 1) {
    candidates.push(words.join(''));
  }
  for (const w of words) {
    if (!candidates.includes(w)) candidates.push(w);
  }
  return candidates.slice(0, 3);
}

interface MastodonStatusApi {
  id: string;
  created_at: string;
  url?: string;
  uri?: string;
  content?: string;
  spoiler_text?: string;
  account?: {
    acct?: string;
    username?: string;
  };
}

export function getMastodonStatus(): SourceConnectionStatus {
  return {
    id: 'mastodon',
    name: 'Mastodon (API Publik)',
    categoryLabel: 'Komentar & Mention Sosial',
    requiresKey: false,
    requiredEnvVars: [],
    configured: true,
    keywordCommentMonitoringSupported: true,
    status: 'connected',
    statusLabel: STATUS_LABELS.connected,
    message: 'Tersedia untuk mengambil unggahan publik dari timeline tagar Mastodon.',
    supportedFunctions: [
      'Membaca timeline tagar publik (GET /api/v1/timelines/tag/:hashtag)',
      'Paginasi kronologis melalui max_id',
    ],
    accountRequirements: 'Akses publik tanpa autentikasi untuk endpoint timeline tagar.',
    rateLimitInfo: '300 permintaan per 5 menit per alamat IP pada instance mastodon.social.',
    restrictions: 'Pencarian penuh teks (/api/v2/search) memerlukan OAuth user token; akses anonim hanya mendukung tagar.',
  };
}

export async function searchMastodon(params: ConnectorSearchParams): Promise<ConnectorResult> {
  const keyword = params.keyword.trim();
  const limit = params.limit ?? 15;
  const candidateTags = buildMastodonCandidateTags(keyword);

  if (candidateTags.length === 0) {
    return {
      sourceStatus: {
        ...getMastodonStatus(),
        fetchedCount: 0,
        message: 'Kata kunci belum memiliki tagar valid untuk pencarian Mastodon.',
      },
      items: [],
    };
  }

  const keywordTokens = keyword
    .replace(/^#+/, '')
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  let lastFailedStatus: SourceConnectionStatus | null = null;

  for (let idx = 0; idx < candidateTags.length; idx++) {
    const tag = candidateTags[idx];
    const queryUrl = new URL(`https://mastodon.social/api/v1/timelines/tag/${encodeURIComponent(tag)}`);
    queryUrl.searchParams.set('limit', String(limit));
    if (params.pageToken && idx === 0) {
      queryUrl.searchParams.set('max_id', params.pageToken);
    }

    try {
      const response = await fetch(queryUrl.toString(), {
        headers: {
          'User-Agent': 'MonitoringSentimenPublik/1.0',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(9000),
      });

      if (!response.ok) {
        lastFailedStatus = {
          ...getMastodonStatus(),
          status: 'connection_failed',
          statusLabel: STATUS_LABELS.connection_failed,
          fetchedCount: 0,
          message: `Permintaan API Mastodon gagal (HTTP ${response.status}).`,
        };
        continue;
      }

      const rawList = (await response.json()) as MastodonStatusApi[];
      if (!Array.isArray(rawList) || rawList.length === 0) {
        continue;
      }

      const retrievedAt = new Date().toISOString();
      const mapped: RawFetchedItem[] = [];
      for (const status of rawList) {
        const plain = stripHtml(`${status.spoiler_text ? status.spoiler_text + ' ' : ''}${status.content || ''}`);
        if (!plain) continue;

        if (idx > 0 && keywordTokens.length > 1) {
          const lower = plain.toLowerCase();
          const matchCount = keywordTokens.filter((tk) => lower.includes(tk)).length;
          if (matchCount === 0) continue;
        }

        const parsedDate = status.created_at ? new Date(status.created_at) : new Date();
        const validMs = Number.isNaN(parsedDate.getTime()) ? Date.now() : parsedDate.getTime();
        const acct = status.account?.acct || status.account?.username || 'pengguna_mastodon';
        const safeUrl =
          safeHttpUrl(status.url || status.uri || '') ||
          `https://mastodon.social/tags/${encodeURIComponent(tag)}`;

        mapped.push({
          id: `mstd-${status.id}`,
          sourceId: 'mastodon',
          platform: 'Mastodon',
          author: acct.startsWith('@') ? acct : `@${acct}`,
          content: plain,
          postTitle: `Unggahan Tagar #${tag}`,
          publishedAt: new Date(validMs).toISOString(),
          publishedMs: validMs,
          retrievedAt,
          metadata: `Tagar: #${tag} · ID Status: ${status.id}`,
          location: 'Data tidak tersedia',
          sourceUrl: safeUrl,
        });
      }

      if (mapped.length > 0) {
        const lastId = rawList[rawList.length - 1]?.id;
        return {
          sourceStatus: {
            ...getMastodonStatus(),
            fetchedCount: mapped.length,
            message: `Berhasil mengambil ${mapped.length} unggahan publik Mastodon (#${tag}).`,
          },
          items: mapped,
          nextPageToken: rawList.length >= limit && lastId ? lastId : undefined,
        };
      }
    } catch (err) {
      lastFailedStatus = {
        ...getMastodonStatus(),
        status: 'connection_failed',
        statusLabel: STATUS_LABELS.connection_failed,
        fetchedCount: 0,
        message: `Permintaan API Mastodon gagal: ${sanitizeErrorMessage(err, [])}`,
      };
    }
  }

  return {
    sourceStatus: lastFailedStatus ?? {
      ...getMastodonStatus(),
      fetchedCount: 0,
      message: `Tidak ada unggahan publik Mastodon yang relevan untuk "${keyword}".`,
    },
    items: [],
  };
}
