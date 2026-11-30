import type {
  ConnectorResult,
  ConnectorSearchParams,
  IntegrationStatusCode,
  RawFetchedItem,
  SourceConnectionStatus,
} from '../types.ts';
import {
  buildCredentialFingerprint,
  getCachedVerification,
  sanitizeErrorMessage,
  setCachedVerification,
  STATUS_LABELS,
} from '../utils/security.ts';

interface YouTubeErrorPayload {
  error?: {
    code?: number;
    message?: string;
    errors?: { reason?: string; message?: string }[];
  };
}

interface YouTubeSearchResponse extends YouTubeErrorPayload {
  nextPageToken?: string;
  items?: {
    id?: { videoId?: string };
    snippet?: {
      title?: string;
      channelTitle?: string;
      publishedAt?: string;
    };
  }[];
}

interface YouTubeCommentThreadsResponse extends YouTubeErrorPayload {
  items?: {
    id: string;
    snippet?: {
      totalReplyCount?: number;
      topLevelComment?: {
        id: string;
        snippet?: {
          authorDisplayName?: string;
          textOriginal?: string;
          textDisplay?: string;
          publishedAt?: string;
          likeCount?: number;
        };
      };
    };
  }[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

const YOUTUBE_SUPPORTED_FUNCTIONS = [
  'Pencarian video publik berdasarkan kata kunci (search.list — 100 unit kuota)',
  'Pengambilan komentar tingkat atas video publik (commentThreads.list — 1 unit kuota)',
];
const YOUTUBE_ACCOUNT_REQUIREMENTS =
  'Memerlukan proyek Google Cloud aktif dengan YouTube Data API v3 diaktifkan dan kunci server YOUTUBE_API_KEY.';
const YOUTUBE_RATE_LIMIT_INFO = 'Kuota bawaan 10.000 unit/hari (~90–95 pencarian video + komentar per hari).';
const YOUTUBE_RESTRICTIONS =
  'Video yang menonaktifkan komentar publik mengembalikan hasil kosong; metadata lokasi geografis komentar tidak disediakan API.';

async function safeReadJson<T>(res: Response): Promise<{ data?: T; contentType: string; rawText?: string }> {
  const contentType = res.headers.get('content-type') || '';
  const rawText = await res.text();
  if (!rawText.trim()) {
    return { contentType, rawText: '' };
  }
  try {
    return { data: JSON.parse(rawText) as T, contentType, rawText };
  } catch {
    return { contentType, rawText };
  }
}

function buildYouTubeBaseStatus(
  status: IntegrationStatusCode,
  configured: boolean,
  message: string,
  setupHint?: string
): SourceConnectionStatus {
  return {
    id: 'youtube',
    name: 'YouTube Data API v3',
    categoryLabel: 'Komentar Video Publik',
    requiresKey: true,
    requiredEnvVars: ['YOUTUBE_API_KEY'],
    configured,
    keywordCommentMonitoringSupported: status === 'connected',
    status,
    statusLabel: STATUS_LABELS[status],
    message,
    supportedFunctions: YOUTUBE_SUPPORTED_FUNCTIONS,
    accountRequirements: YOUTUBE_ACCOUNT_REQUIREMENTS,
    rateLimitInfo: YOUTUBE_RATE_LIMIT_INFO,
    restrictions: YOUTUBE_RESTRICTIONS,
    setupHint,
  };
}

function classifyYouTubeError(
  httpStatus: number,
  payload?: YouTubeErrorPayload
): { status: IntegrationStatusCode; message: string } {
  const reason = payload?.error?.errors?.[0]?.reason || '';
  if (httpStatus === 403) {
    if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
      return {
        status: 'connection_failed',
        message: 'Kuota harian YouTube Data API v3 telah tercapai.',
      };
    }
    if (reason === 'accessNotConfigured' || reason === 'ipRefererBlocked') {
      return {
        status: 'access_restricted',
        message:
          'YouTube Data API v3 belum diaktifkan atau dibatasi oleh pembatasan proyek/IP pada kredensial ini.',
      };
    }
    if (reason === 'insufficientPermissions' || reason === 'forbidden') {
      return {
        status: 'access_restricted',
        message: 'Izin atau cakupan akses YouTube Data API v3 dibatasi pada proyek ini.',
      };
    }
    return {
      status: 'access_restricted',
      message: 'Akses YouTube Data API v3 dibatasi atau ditolak (HTTP 403).',
    };
  }

  return {
    status: 'connection_failed',
    message: `Permintaan YouTube Data API v3 gagal (HTTP ${httpStatus}).`,
  };
}

export async function verifyYouTubeIntegration(): Promise<SourceConnectionStatus> {
  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  if (!apiKey) {
    return buildYouTubeBaseStatus(
      'awaiting_credentials',
      false,
      'Variabel lingkungan server YOUTUBE_API_KEY belum dikonfigurasi.',
      'Tambahkan YOUTUBE_API_KEY di Project Settings → Environment Variables pada Vercel (atau Secrets server) lalu deploy ulang.'
    );
  }

  const fingerprint = buildCredentialFingerprint('youtube', [apiKey]);
  const cached = getCachedVerification(fingerprint);
  if (cached) return cached;

  try {
    const verifyUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    verifyUrl.searchParams.set('part', 'id');
    verifyUrl.searchParams.set('chart', 'mostPopular');
    verifyUrl.searchParams.set('regionCode', 'ID');
    verifyUrl.searchParams.set('maxResults', '1');
    verifyUrl.searchParams.set('key', apiKey);

    const res = await fetch(verifyUrl.toString(), {
      signal: AbortSignal.timeout(7000),
    });

    const parsed = await safeReadJson<YouTubeErrorPayload>(res);

    if (!res.ok) {
      const classified = classifyYouTubeError(res.status, parsed.data);
      const result = buildYouTubeBaseStatus(classified.status, true, classified.message);
      setCachedVerification(fingerprint, result);
      return result;
    }

    if (!parsed.data) {
      const invalidResp = buildYouTubeBaseStatus(
        'connection_failed',
        true,
        `Respons YouTube API bukan JSON yang valid (HTTP ${res.status}, ${parsed.contentType || 'tanpa Content-Type'}).`
      );
      setCachedVerification(fingerprint, invalidResp);
      return invalidResp;
    }

    const okStatus = buildYouTubeBaseStatus(
      'connected',
      true,
      'Kunci YouTube Data API v3 terverifikasi melalui permintaan resmi dan siap mengambil komentar video publik.'
    );
    setCachedVerification(fingerprint, okStatus);
    return okStatus;
  } catch (err) {
    const failStatus = buildYouTubeBaseStatus(
      'connection_failed',
      true,
      `Verifikasi YouTube API gagal: ${sanitizeErrorMessage(err, [apiKey])}`
    );
    setCachedVerification(fingerprint, failStatus);
    return failStatus;
  }
}

export async function searchYouTubeComments(params: ConnectorSearchParams): Promise<ConnectorResult> {
  const verification = await verifyYouTubeIntegration();
  if (verification.status !== 'connected') {
    return {
      sourceStatus: { ...verification, fetchedCount: 0 },
      items: [],
    };
  }

  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  const keyword = params.keyword.trim();
  if (!keyword) {
    return {
      sourceStatus: {
        ...verification,
        fetchedCount: 0,
        message: 'Masukkan kata kunci untuk mencari komentar YouTube.',
      },
      items: [],
    };
  }

  try {
    const retrievedAt = new Date().toISOString();
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('maxResults', '3');
    searchUrl.searchParams.set('q', keyword);
    searchUrl.searchParams.set('relevanceLanguage', 'id');
    searchUrl.searchParams.set('key', apiKey);
    if (params.pageToken) {
      searchUrl.searchParams.set('pageToken', params.pageToken);
    }

    const videoRes = await fetch(searchUrl.toString(), {
      signal: AbortSignal.timeout(9000),
    });

    const parsedVideo = await safeReadJson<YouTubeSearchResponse>(videoRes);

    if (!videoRes.ok) {
      const classified = classifyYouTubeError(videoRes.status, parsedVideo.data);
      return {
        sourceStatus: {
          ...buildYouTubeBaseStatus(classified.status, true, classified.message),
          fetchedCount: 0,
        },
        items: [],
      };
    }

    if (!parsedVideo.data) {
      return {
        sourceStatus: {
          ...buildYouTubeBaseStatus(
            'connection_failed',
            true,
            `Respons pencarian YouTube API bukan JSON valid (HTTP ${videoRes.status}).`
          ),
          fetchedCount: 0,
        },
        items: [],
      };
    }

    const videoJson = parsedVideo.data;
    const videos = (videoJson.items || []).filter((v) => v.id?.videoId);

    if (videos.length === 0) {
      return {
        sourceStatus: {
          ...verification,
          fetchedCount: 0,
          message: `Tidak ditemukan video YouTube publik untuk "${keyword}".`,
        },
        items: [],
      };
    }

    const collected: RawFetchedItem[] = [];
    for (const video of videos) {
      const videoId = video.id?.videoId;
      if (!videoId) continue;
      const videoTitle = decodeHtmlEntities(video.snippet?.title || 'Video YouTube');
      const channelTitle = decodeHtmlEntities(video.snippet?.channelTitle || '');

      const commentUrl = new URL('https://www.googleapis.com/youtube/v3/commentThreads');
      commentUrl.searchParams.set('part', 'snippet');
      commentUrl.searchParams.set('maxResults', '6');
      commentUrl.searchParams.set('order', 'relevance');
      commentUrl.searchParams.set('videoId', videoId);
      commentUrl.searchParams.set('key', apiKey);

      const commentRes = await fetch(commentUrl.toString(), {
        signal: AbortSignal.timeout(8000),
      });

      if (!commentRes.ok) continue;

      const parsedComments = await safeReadJson<YouTubeCommentThreadsResponse>(commentRes);
      if (!parsedComments.data) continue;
      const commentJson = parsedComments.data;
      for (const thread of commentJson.items || []) {
        const comment = thread.snippet?.topLevelComment;
        const snippet = comment?.snippet;
        const text = (snippet?.textOriginal || snippet?.textDisplay || '')
          .replace(/\s+/g, ' ')
          .trim();
        if (!text) continue;

        const parsedDate = snippet?.publishedAt ? new Date(snippet.publishedAt) : new Date();
        const validMs = Number.isNaN(parsedDate.getTime()) ? Date.now() : parsedDate.getTime();
        const commentId = comment?.id || thread.id;

        const metaParts: string[] = [];
        if (channelTitle) metaParts.push(`Kanal: ${channelTitle}`);
        metaParts.push(`ID Video: ${videoId}`);
        if (typeof snippet?.likeCount === 'number') {
          metaParts.push(`Suka komentar: ${snippet.likeCount}`);
        }
        if (typeof thread.snippet?.totalReplyCount === 'number') {
          metaParts.push(`Balasan: ${thread.snippet.totalReplyCount}`);
        }

        collected.push({
          id: `yt-${commentId}`,
          sourceId: 'youtube',
          platform: 'YouTube',
          author: snippet?.authorDisplayName || 'Pengguna YouTube',
          content: text.length > 420 ? `${text.slice(0, 417)}...` : text,
          postTitle: videoTitle,
          publishedAt: new Date(validMs).toISOString(),
          publishedMs: validMs,
          retrievedAt,
          metadata: metaParts.join(' · '),
          location: 'Data tidak tersedia',
          sourceUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(
            videoId
          )}&lc=${encodeURIComponent(commentId)}`,
        });
      }
    }

    if (collected.length === 0) {
      return {
        sourceStatus: {
          ...verification,
          fetchedCount: 0,
          message: `Video ditemukan untuk "${keyword}", tetapi komentar publik dinonaktifkan atau kosong.`,
        },
        items: [],
      };
    }

    return {
      sourceStatus: {
        ...verification,
        fetchedCount: collected.length,
        message: `Berhasil mengambil ${collected.length} komentar video YouTube resmi.`,
      },
      items: collected,
      nextPageToken: videoJson.nextPageToken,
    };
  } catch (err) {
    return {
      sourceStatus: {
        ...buildYouTubeBaseStatus(
          'connection_failed',
          true,
          `Permintaan YouTube API gagal: ${sanitizeErrorMessage(err, [apiKey])}`
        ),
        fetchedCount: 0,
      },
      items: [],
    };
  }
}
