import type {
  ConnectorResult,
  ConnectorSearchParams,
  IntegrationStatusCode,
  IntegrationStatusLabel,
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

interface TikTokTokenResponse {
  access_token?: string;
  scope?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface TikTokResearchVideo {
  id: string;
  username?: string;
  video_description?: string;
  create_time?: number;
}

interface TikTokVideoQueryResponse {
  data?: {
    videos?: TikTokResearchVideo[];
  };
  error?: {
    code?: string;
    message?: string;
  };
}

interface TikTokCommentItem {
  id: string;
  text?: string;
  create_time?: number;
}

interface TikTokCommentListResponse {
  data?: {
    comments?: TikTokCommentItem[];
  };
}

const TIKTOK_SUPPORTED_FUNCTIONS = [
  'Pencarian video & komentar publik lintas kreator HANYA melalui TikTok Research API (/v2/research/video/query/, /v2/research/video/comment/list/)',
  'Display API standar hanya mengakses video milik pengguna terautentikasi OAuth',
];
const TIKTOK_ACCOUNT_REQUIREMENTS =
  'Memerlukan proyek TikTok for Developers (TIKTOK_CLIENT_KEY & TIKTOK_CLIENT_SECRET) serta persetujuan khusus cakupan research.data.basic.';
const TIKTOK_RATE_LIMIT_INFO = 'Research API: 1.000 permintaan/hari (jendela waktu maksimal 30 hari per kueri).';
const TIKTOK_RESTRICTIONS =
  'Persetujuan TikTok Research API umumnya dibatasi bagi lembaga riset akademik/nirlaba yang memenuhi syarat; aplikasi komersial standar tidak mendapat pencarian komentar publik berbasis kata kunci.';

function buildTikTokStatus(
  status: IntegrationStatusCode,
  configured: boolean,
  keywordSupported: boolean,
  message: string,
  setupHint?: string,
  customLabel?: IntegrationStatusLabel
): SourceConnectionStatus {
  return {
    id: 'tiktok',
    name: 'TikTok API v2 (Research)',
    categoryLabel: 'Komentar & Video Publik',
    requiresKey: true,
    requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    configured,
    keywordCommentMonitoringSupported: keywordSupported,
    status,
    statusLabel: customLabel ?? STATUS_LABELS[status],
    message,
    supportedFunctions: TIKTOK_SUPPORTED_FUNCTIONS,
    accountRequirements: TIKTOK_ACCOUNT_REQUIREMENTS,
    rateLimitInfo: TIKTOK_RATE_LIMIT_INFO,
    restrictions: TIKTOK_RESTRICTIONS,
    setupHint,
  };
}

function formatYyyymmdd(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

async function fetchTikTokClientToken(
  clientKey: string,
  clientSecret: string
): Promise<{ token?: string; scopes: string[]; errorStatus?: SourceConnectionStatus }> {
  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  });

  const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Cache-Control': 'no-cache',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(7500),
  });

  const payload = (await tokenRes.json().catch(() => ({}))) as TikTokTokenResponse;
  if (!tokenRes.ok || !payload.access_token) {
    return {
      scopes: [],
      errorStatus: buildTikTokStatus(
        'connection_failed',
        true,
        false,
        `Autentikasi klien TikTok gagal (HTTP ${tokenRes.status}). Pemantauan komentar publik berbasis kata kunci tidak aktif.`
      ),
    };
  }

  const scopes = (payload.scope || '')
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return { token: payload.access_token, scopes };
}

export async function verifyTikTokIntegration(): Promise<SourceConnectionStatus> {
  const clientKey = (process.env.TIKTOK_CLIENT_KEY || '').trim();
  const clientSecret = (process.env.TIKTOK_CLIENT_SECRET || '').trim();

  if (!clientKey && !clientSecret) {
    return buildTikTokStatus(
      'not_configured',
      false,
      false,
      'Belum tersedia – akses Research API belum disetujui (TIKTOK_CLIENT_KEY & TIKTOK_CLIENT_SECRET belum tersedia). Tidak ada mekanisme pintas pembatasan TikTok yang dijalankan; modul siap diaktifkan jika akses resmi disetujui.',
      'Diaktifkan melalui Secrets server dengan TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, dan cakupan research.data.basic yang disetujui TikTok.',
      'Belum tersedia – akses Research API belum disetujui'
    );
  }

  if (!clientKey || !clientSecret) {
    const missingVar = !clientKey ? 'TIKTOK_CLIENT_KEY' : 'TIKTOK_CLIENT_SECRET';
    return buildTikTokStatus(
      'awaiting_credentials',
      false,
      false,
      `Kredensial belum lengkap: variabel lingkungan ${missingVar} masih menunggu konfigurasi server.`,
      'Lengkapi pasangan TIKTOK_CLIENT_KEY dan TIKTOK_CLIENT_SECRET pada Secrets server.',
      'Belum tersedia – akses Research API belum disetujui'
    );
  }

  const fingerprint = buildCredentialFingerprint('tiktok', [clientKey, clientSecret]);
  const cached = getCachedVerification(fingerprint);
  if (cached) return cached;

  try {
    const auth = await fetchTikTokClientToken(clientKey, clientSecret);
    if (auth.errorStatus || !auth.token) {
      const errStatus =
        auth.errorStatus ??
        buildTikTokStatus('connection_failed', true, false, 'Gagal memperoleh token TikTok API.');
      setCachedVerification(fingerprint, errStatus);
      return errStatus;
    }

    if (!auth.scopes.includes('research.data.basic')) {
      const insufficient = buildTikTokStatus(
        'access_restricted',
        true,
        false,
        'Kredensial TikTok tidak memiliki cakupan research.data.basic. Pemantauan komentar publik berbasis kata kunci di TikTok dibatasi pada tingkat izin ini.'
      );
      setCachedVerification(fingerprint, insufficient);
      return insufficient;
    }

    const end = new Date();
    const start = new Date(end.getTime() - 3 * 24 * 60 * 60 * 1000);
    const probeUrl = 'https://open.tiktokapis.com/v2/research/video/query/?fields=id';
    const probeRes = await fetch(probeUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: {
          and: [{ operation: 'IN', field_name: 'region_code', field_values: ['ID'] }],
        },
        start_date: formatYyyymmdd(start),
        end_date: formatYyyymmdd(end),
        max_count: 1,
      }),
      signal: AbortSignal.timeout(7500),
    });

    if (!probeRes.ok) {
      const status: IntegrationStatusCode =
        probeRes.status === 403 || probeRes.status === 401
          ? 'access_restricted'
          : 'connection_failed';
      const denied = buildTikTokStatus(
        status,
        true,
        false,
        'Akses TikTok Research API belum disetujui atau dibatasi untuk proyek ini. Pemantauan komentar publik berbasis kata kunci tidak dapat diaktifkan.'
      );
      setCachedVerification(fingerprint, denied);
      return denied;
    }

    const okStatus = buildTikTokStatus(
      'connected',
      true,
      true,
      'TikTok Research API terverifikasi dan siap mengambil video serta komentar publik.'
    );
    setCachedVerification(fingerprint, okStatus);
    return okStatus;
  } catch (err) {
    const failStatus = buildTikTokStatus(
      'connection_failed',
      true,
      false,
      `Verifikasi TikTok API gagal: ${sanitizeErrorMessage(err, [clientKey, clientSecret])}`
    );
    setCachedVerification(fingerprint, failStatus);
    return failStatus;
  }
}

export async function searchTikTokComments(
  params: ConnectorSearchParams
): Promise<ConnectorResult> {
  const verification = await verifyTikTokIntegration();
  if (verification.status !== 'connected') {
    return {
      sourceStatus: { ...verification, fetchedCount: 0 },
      items: [],
    };
  }

  const clientKey = (process.env.TIKTOK_CLIENT_KEY || '').trim();
  const clientSecret = (process.env.TIKTOK_CLIENT_SECRET || '').trim();
  const keyword = params.keyword.trim();

  if (!keyword) {
    return {
      sourceStatus: {
        ...verification,
        fetchedCount: 0,
        message: 'Masukkan kata kunci untuk mencari komentar TikTok.',
      },
      items: [],
    };
  }

  try {
    const retrievedAt = new Date().toISOString();
    const auth = await fetchTikTokClientToken(clientKey, clientSecret);
    if (!auth.token) {
      return {
        sourceStatus: {
          ...(auth.errorStatus ?? verification),
          fetchedCount: 0,
        },
        items: [],
      };
    }

    const end = new Date();
    const start = new Date(end.getTime() - 14 * 24 * 60 * 60 * 1000);
    const videoQueryRes = await fetch(
      'https://open.tiktokapis.com/v2/research/video/query/?fields=id,username,video_description,create_time',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: {
            and: [{ operation: 'IN', field_name: 'keyword', field_values: [keyword] }],
          },
          start_date: formatYyyymmdd(start),
          end_date: formatYyyymmdd(end),
          max_count: 5,
        }),
        signal: AbortSignal.timeout(9000),
      }
    );

    if (!videoQueryRes.ok) {
      return {
        sourceStatus: {
          ...buildTikTokStatus(
            videoQueryRes.status === 403 ? 'access_restricted' : 'connection_failed',
            true,
            false,
            `Permintaan TikTok Research API gagal (HTTP ${videoQueryRes.status}).`
          ),
          fetchedCount: 0,
        },
        items: [],
      };
    }

    const videoJson = (await videoQueryRes.json()) as TikTokVideoQueryResponse;
    const videos = videoJson.data?.videos || [];
    const collected: RawFetchedItem[] = [];

    for (const vid of videos.slice(0, 3)) {
      const commentRes = await fetch(
        'https://open.tiktokapis.com/v2/research/video/comment/list/?fields=id,text,create_time',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${auth.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            video_id: Number(vid.id),
            max_count: 5,
          }),
          signal: AbortSignal.timeout(7000),
        }
      );

      if (!commentRes.ok) continue;
      const commentJson = (await commentRes.json()) as TikTokCommentListResponse;
      for (const c of commentJson.data?.comments || []) {
        const text = (c.text || '').replace(/\s+/g, ' ').trim();
        if (!text) continue;
        const validMs = c.create_time ? c.create_time * 1000 : Date.now();
        const videoUrl = vid.username
          ? `https://www.tiktok.com/@${encodeURIComponent(vid.username)}/video/${encodeURIComponent(vid.id)}`
          : `https://www.tiktok.com/`;

        collected.push({
          id: `tt-${c.id}`,
          sourceId: 'tiktok',
          platform: 'TikTok',
          author: vid.username ? `Komentar pada @${vid.username}` : 'Komentar TikTok',
          content: text.length > 420 ? `${text.slice(0, 417)}...` : text,
          postTitle: vid.video_description || `Video TikTok (${keyword})`,
          publishedAt: new Date(validMs).toISOString(),
          publishedMs: validMs,
          retrievedAt,
          metadata: `ID Video: ${vid.id}`,
          location: 'Data tidak tersedia',
          sourceUrl: videoUrl,
        });
      }
    }

    return {
      sourceStatus: {
        ...verification,
        fetchedCount: collected.length,
        message:
          collected.length > 0
            ? `Berhasil mengambil ${collected.length} komentar TikTok resmi.`
            : `Tidak ditemukan komentar publik TikTok untuk "${keyword}".`,
      },
      items: collected,
    };
  } catch (err) {
    return {
      sourceStatus: {
        ...buildTikTokStatus(
          'connection_failed',
          true,
          false,
          `Permintaan TikTok API gagal: ${sanitizeErrorMessage(err, [clientKey, clientSecret])}`
        ),
        fetchedCount: 0,
      },
      items: [],
    };
  }
}
