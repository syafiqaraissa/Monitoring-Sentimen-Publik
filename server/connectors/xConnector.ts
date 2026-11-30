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

const X_RECENT_SEARCH_ENDPOINT = 'https://api.x.com/2/tweets/search/recent';

interface XErrorResponse {
  title?: string;
  detail?: string;
  type?: string;
  status?: number;
  reason?: string;
  errors?: { message?: string; code?: number }[];
}

interface XTweet {
  id: string;
  text: string;
  author_id?: string;
  created_at?: string;
  geo?: { place_id?: string };
  public_metrics?: {
    retweet_count?: number;
    reply_count?: number;
    like_count?: number;
  };
}

interface XSearchResponse extends XErrorResponse {
  data?: XTweet[];
  includes?: {
    users?: { id: string; username?: string; name?: string }[];
    places?: { id: string; full_name?: string; country?: string }[];
  };
  meta?: {
    next_token?: string;
    result_count?: number;
  };
}

export type XDiagnosticCause =
  | 'ok'
  | 'invalid_or_missing_bearer_token'
  | 'developer_account_or_app_approval'
  | 'insufficient_endpoint_permissions'
  | 'api_credit_or_billing_restriction'
  | 'rate_limit'
  | 'incorrect_api_request_configuration'
  | 'network_error';

export interface XDiagnosticReport {
  envVarPresent: boolean;
  authorizationHeaderValid: boolean;
  endpoint: string;
  fullArchiveUsed: false;
  maxResultsTested: number;
  httpStatus: number | null;
  sanitizedApiResponse: Record<string, unknown> | null;
  rootCause: XDiagnosticCause;
  rootCauseSummary: string;
  recommendedAction: string;
  sourceStatus: SourceConnectionStatus;
}

const X_SUPPORTED_FUNCTIONS = [
  'Pencarian unggahan publik 7 hari terakhir (GET https://api.x.com/2/tweets/search/recent)',
  'Ekspansi nama pengguna (@username), metrik publik asli, dan lokasi geo terverifikasi bila disematkan',
];
const X_ACCOUNT_REQUIREMENTS =
  'Memerlukan akun Developer Portal X dengan paket berbayar/kredit API aktif (Basic atau lebih tinggi) serta token server X_BEARER_TOKEN.';
const X_RATE_LIMIT_INFO = 'Tier Basic: 60 permintaan per 15 menit pada recent search (maks. 7 hari terakhir).';
const X_RESTRICTIONS =
  'Tier Free atau akun tanpa saldo kredit API diblokir untuk pencarian tweet publik (HTTP 402/403). Full-Archive Search tidak digunakan.';

function normalizeBearerToken(rawEnv: string | undefined): {
  raw: string;
  token: string;
  headerValue: string;
  validFormat: boolean;
} {
  const raw = (rawEnv || '').trim();
  const unwrapped = raw.replace(/^["']|["']$/g, '').trim();
  const token = unwrapped.replace(/^Bearer\s+/i, '').trim();
  const validFormat = token.length > 0 && !/\s/.test(token);
  return {
    raw,
    token,
    headerValue: `Bearer ${token}`,
    validFormat,
  };
}

function buildXStatus(
  status: IntegrationStatusCode,
  configured: boolean,
  message: string,
  setupHint?: string
): SourceConnectionStatus {
  return {
    id: 'x',
    name: 'X / Twitter API v2',
    categoryLabel: 'Mention & Percakapan Publik',
    requiresKey: true,
    requiredEnvVars: ['X_BEARER_TOKEN'],
    configured,
    keywordCommentMonitoringSupported: status === 'connected',
    status,
    statusLabel: STATUS_LABELS[status],
    message,
    supportedFunctions: X_SUPPORTED_FUNCTIONS,
    accountRequirements: X_ACCOUNT_REQUIREMENTS,
    rateLimitInfo: X_RATE_LIMIT_INFO,
    restrictions: X_RESTRICTIONS,
    setupHint,
  };
}

function sanitizePayload(
  payload: XErrorResponse | undefined,
  secrets: string[]
): Record<string, unknown> | null {
  if (!payload || typeof payload !== 'object') return null;
  const cleanText = (val: unknown): string | undefined => {
    if (typeof val !== 'string' || !val.trim()) return undefined;
    return sanitizeErrorMessage(new Error(val), secrets);
  };

  const out: Record<string, unknown> = {};
  const title = cleanText(payload.title);
  const detail = cleanText(payload.detail);
  const type = cleanText(payload.type);
  const reason = cleanText(payload.reason);

  if (title) out.title = title;
  if (detail) out.detail = detail;
  if (type) out.type = type;
  if (reason) out.reason = reason;
  if (typeof payload.status === 'number') out.status = payload.status;
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    out.errors = payload.errors.map((e) => ({
      code: e.code,
      message: cleanText(e.message),
    }));
  }
  return Object.keys(out).length > 0 ? out : null;
}

function classifyXHttpError(
  httpStatus: number,
  payload: XErrorResponse | undefined,
  secrets: string[]
): {
  status: IntegrationStatusCode;
  message: string;
  setupHint?: string;
  rootCause: XDiagnosticCause;
  rootCauseSummary: string;
  recommendedAction: string;
} {
  const sanitized = sanitizePayload(payload, secrets);
  const rawReason = [
    typeof sanitized?.title === 'string' ? sanitized.title : '',
    typeof sanitized?.detail === 'string' ? sanitized.detail : '',
  ]
    .filter(Boolean)
    .join(': ');

  if (httpStatus === 402) {
    return {
      status: 'access_restricted',
      message: `X API v2 menolak pencarian karena keterbatasan saldo kredit/paket penagihan akun (HTTP 402${
        rawReason ? ` — ${rawReason}` : ''
      }).`,
      setupHint:
        'Tambahkan saldo kredit API atau aktifkan langganan X Developer berbayar (Basic/Pro) di X Developer Portal agar GET https://api.x.com/2/tweets/search/recent dapat diakses.',
      rootCause: 'api_credit_or_billing_restriction',
      rootCauseSummary:
        'Pembatasan kredit API / penagihan akun X Developer (HTTP 402 CreditsDepleted). Token valid dan header Authorization diterima, tetapi saldo kredit API pada akun sudah habis atau belum memiliki paket berbayar aktif.',
      recommendedAction:
        'Buka X Developer Portal > Billing / Credits untuk mengisi kredit API atau berlangganan paket Basic/Pro, lalu uji ulang koneksi.',
    };
  }

  const lower = rawReason.toLowerCase();
  if (httpStatus === 403) {
    if (
      lower.includes('enrolled') ||
      lower.includes('tier') ||
      lower.includes('access level') ||
      lower.includes('not permitted') ||
      lower.includes('client-not-enrolled')
    ) {
      return {
        status: 'access_restricted',
        message: `Level akses aplikasi/akun X Developer belum mengizinkan Recent Search (HTTP 403${
          rawReason ? ` — ${rawReason}` : ''
        }).`,
        setupHint:
          'Tingkatkan proyek di X Developer Portal ke tier Basic atau Pro yang memiliki izin endpoint /2/tweets/search/recent.',
        rootCause: 'developer_account_or_app_approval',
        rootCauseSummary:
          'Persetujuan tingkat akun/aplikasi X Developer tidak mencukupi (tier Free tidak mencakup Recent Search).',
        recommendedAction:
          'Pastikan aplikasi tergabung dalam Project tier Basic/Pro di X Developer Portal.',
      };
    }
    return {
      status: 'access_restricted',
      message: `Izin endpoint X API v2 tidak mencukupi (HTTP 403${
        rawReason ? ` — ${rawReason}` : ''
      }).`,
      rootCause: 'insufficient_endpoint_permissions',
      rootCauseSummary: 'Token valid tetapi tidak memiliki izin endpoint pencarian publik.',
      recommendedAction:
        'Periksa pengaturan izin App & Project di X Developer Portal dan buat ulang Bearer Token bila perlu.',
    };
  }

  if (httpStatus === 401) {
    return {
      status: 'connection_failed',
      message: `Autentikasi X_BEARER_TOKEN ditolak (HTTP 401${
        rawReason ? ` — ${rawReason}` : ''
      }).`,
      rootCause: 'invalid_or_missing_bearer_token',
      rootCauseSummary: 'X_BEARER_TOKEN tidak valid, dicabut, atau salah format.',
      recommendedAction:
        'Perbarui nilai X_BEARER_TOKEN di Secrets server menggunakan Bearer Token aktif dari X Developer Portal.',
    };
  }

  if (httpStatus === 429) {
    return {
      status: 'connection_failed',
      message: `Batas permintaan X API v2 tercapai (HTTP 429${
        rawReason ? ` — ${rawReason}` : ''
      }).`,
      rootCause: 'rate_limit',
      rootCauseSummary: 'Batas rate limit endpoint Recent Search terlampaui.',
      recommendedAction: 'Tunggu jendela reset 15 menit sebelum menjalankan permintaan baru.',
    };
  }

  if (httpStatus === 400) {
    return {
      status: 'connection_failed',
      message: `Konfigurasi parameter permintaan X API v2 tidak valid (HTTP 400${
        rawReason ? ` — ${rawReason}` : ''
      }).`,
      rootCause: 'incorrect_api_request_configuration',
      rootCauseSummary: 'Parameter kueri X API v2 ditolak (HTTP 400).',
      recommendedAction: 'Periksa format query pencarian dan parameter field.',
    };
  }

  return {
    status: 'connection_failed',
    message: `Permintaan X API v2 gagal (HTTP ${httpStatus}${rawReason ? ` — ${rawReason}` : ''}).`,
    rootCause: 'incorrect_api_request_configuration',
    rootCauseSummary: `Respons error HTTP ${httpStatus} dari X API v2.`,
    recommendedAction: 'Tinjau respons API dan coba ulang beberapa saat lagi.',
  };
}

export async function runXDiagnosticProbe(): Promise<XDiagnosticReport> {
  const authInfo = normalizeBearerToken(process.env.X_BEARER_TOKEN);
  const secrets = [authInfo.raw, authInfo.token].filter(Boolean);

  if (!authInfo.raw) {
    const status = buildXStatus(
      'awaiting_credentials',
      false,
      'Menunggu kredensial X_BEARER_TOKEN di variabel lingkungan server.',
      'Tambahkan X_BEARER_TOKEN (dari Developer Portal X dengan akses pencarian v2 tier Basic/Pro) pada Secrets server saat siap diaktifkan.'
    );
    return {
      envVarPresent: false,
      authorizationHeaderValid: false,
      endpoint: X_RECENT_SEARCH_ENDPOINT,
      fullArchiveUsed: false,
      maxResultsTested: 10,
      httpStatus: null,
      sanitizedApiResponse: null,
      rootCause: 'invalid_or_missing_bearer_token',
      rootCauseSummary: 'Variabel lingkungan X_BEARER_TOKEN tidak ditemukan di server.',
      recommendedAction: 'Tambahkan X_BEARER_TOKEN pada Secrets server.',
      sourceStatus: status,
    };
  }

  if (!authInfo.validFormat) {
    const status = buildXStatus(
      'connection_failed',
      true,
      'Format X_BEARER_TOKEN tidak valid untuk header Authorization: Bearer [X_BEARER_TOKEN].'
    );
    return {
      envVarPresent: true,
      authorizationHeaderValid: false,
      endpoint: X_RECENT_SEARCH_ENDPOINT,
      fullArchiveUsed: false,
      maxResultsTested: 10,
      httpStatus: null,
      sanitizedApiResponse: null,
      rootCause: 'invalid_or_missing_bearer_token',
      rootCauseSummary: 'Nilai X_BEARER_TOKEN mengandung spasi atau karakter tidak valid.',
      recommendedAction: 'Pastikan X_BEARER_TOKEN hanya berisi token mentah tanpa spasi berlebih.',
      sourceStatus: status,
    };
  }

  const probeUrl = new URL(X_RECENT_SEARCH_ENDPOINT);
  probeUrl.searchParams.set('query', 'jakarta -is:retweet');
  probeUrl.searchParams.set('max_results', '10');

  try {
    const res = await fetch(probeUrl.toString(), {
      method: 'GET',
      headers: {
        Authorization: authInfo.headerValue,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    let rawJson: XSearchResponse | undefined;
    try {
      rawJson = (await res.json()) as XSearchResponse;
    } catch {
      rawJson = undefined;
    }

    if (!res.ok) {
      const classified = classifyXHttpError(res.status, rawJson, secrets);
      const sourceStatus = buildXStatus(
        classified.status,
        true,
        classified.message,
        classified.setupHint
      );
      return {
        envVarPresent: true,
        authorizationHeaderValid: true,
        endpoint: X_RECENT_SEARCH_ENDPOINT,
        fullArchiveUsed: false,
        maxResultsTested: 10,
        httpStatus: res.status,
        sanitizedApiResponse: sanitizePayload(rawJson, secrets),
        rootCause: classified.rootCause,
        rootCauseSummary: classified.rootCauseSummary,
        recommendedAction: classified.recommendedAction,
        sourceStatus,
      };
    }

    const okStatus = buildXStatus(
      'connected',
      true,
      'Token X API v2 terverifikasi melalui GET https://api.x.com/2/tweets/search/recent dan siap mengambil percakapan publik.'
    );
    return {
      envVarPresent: true,
      authorizationHeaderValid: true,
      endpoint: X_RECENT_SEARCH_ENDPOINT,
      fullArchiveUsed: false,
      maxResultsTested: 10,
      httpStatus: res.status,
      sanitizedApiResponse: rawJson?.meta ? { meta: rawJson.meta } : { ok: true },
      rootCause: 'ok',
      rootCauseSummary: 'Permintaan uji X API v2 Recent Search berhasil.',
      recommendedAction: 'Tidak ada tindakan tambahan yang diperlukan.',
      sourceStatus: okStatus,
    };
  } catch (err) {
    const msg = sanitizeErrorMessage(err, secrets);
    const failStatus = buildXStatus(
      'connection_failed',
      true,
      `Verifikasi X API v2 gagal: ${msg}`
    );
    return {
      envVarPresent: true,
      authorizationHeaderValid: true,
      endpoint: X_RECENT_SEARCH_ENDPOINT,
      fullArchiveUsed: false,
      maxResultsTested: 10,
      httpStatus: null,
      sanitizedApiResponse: { error: msg },
      rootCause: 'network_error',
      rootCauseSummary: `Kegagalan jaringan/timeout saat menghubungi ${X_RECENT_SEARCH_ENDPOINT}: ${msg}`,
      recommendedAction: 'Periksa konektivitas keluar server ke api.x.com lalu coba ulang.',
      sourceStatus: failStatus,
    };
  }
}

export async function verifyXIntegration(): Promise<SourceConnectionStatus> {
  const authInfo = normalizeBearerToken(process.env.X_BEARER_TOKEN);
  if (!authInfo.raw) {
    return buildXStatus(
      'awaiting_credentials',
      false,
      'Menunggu kredensial X_BEARER_TOKEN di variabel lingkungan server.',
      'Tambahkan X_BEARER_TOKEN (dari Developer Portal X dengan akses pencarian v2 tier Basic/Pro) pada Secrets server saat siap diaktifkan.'
    );
  }

  const fingerprint = buildCredentialFingerprint('x', [authInfo.token]);
  const cached = getCachedVerification(fingerprint);
  if (cached) return cached;

  const diagnostic = await runXDiagnosticProbe();
  setCachedVerification(fingerprint, diagnostic.sourceStatus);
  return diagnostic.sourceStatus;
}

export async function searchXPosts(params: ConnectorSearchParams): Promise<ConnectorResult> {
  const verification = await verifyXIntegration();
  if (verification.status !== 'connected') {
    return {
      sourceStatus: { ...verification, fetchedCount: 0 },
      items: [],
    };
  }

  const authInfo = normalizeBearerToken(process.env.X_BEARER_TOKEN);
  const secrets = [authInfo.raw, authInfo.token].filter(Boolean);
  const keyword = params.keyword.trim();
  if (!keyword) {
    return {
      sourceStatus: {
        ...verification,
        fetchedCount: 0,
        message: 'Masukkan kata kunci untuk mencari percakapan X.',
      },
      items: [],
    };
  }

  try {
    const retrievedAt = new Date().toISOString();
    const searchUrl = new URL(X_RECENT_SEARCH_ENDPOINT);
    searchUrl.searchParams.set('query', `${keyword} -is:retweet`);
    searchUrl.searchParams.set('max_results', String(Math.min(20, Math.max(10, params.limit ?? 15))));
    searchUrl.searchParams.set('tweet.fields', 'created_at,author_id,geo,public_metrics');
    searchUrl.searchParams.set('expansions', 'author_id,geo.place_id');
    searchUrl.searchParams.set('user.fields', 'username,name');
    searchUrl.searchParams.set('place.fields', 'full_name,country');
    if (params.pageToken) {
      searchUrl.searchParams.set('next_token', params.pageToken);
    }

    const res = await fetch(searchUrl.toString(), {
      method: 'GET',
      headers: {
        Authorization: authInfo.headerValue,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!res.ok) {
      let payload: XErrorResponse | undefined;
      try {
        payload = (await res.json()) as XErrorResponse;
      } catch {
        // ignore
      }
      const classified = classifyXHttpError(res.status, payload, secrets);
      return {
        sourceStatus: {
          ...buildXStatus(classified.status, true, classified.message, classified.setupHint),
          fetchedCount: 0,
        },
        items: [],
      };
    }

    const json = (await res.json()) as XSearchResponse;
    const tweets = Array.isArray(json.data) ? json.data : [];

    const userMap = new Map<string, string>();
    for (const u of json.includes?.users || []) {
      if (u.id && u.username) userMap.set(u.id, u.username);
    }

    const placeMap = new Map<string, string>();
    for (const p of json.includes?.places || []) {
      if (p.id && p.full_name) placeMap.set(p.id, p.full_name);
    }

    const items: RawFetchedItem[] = tweets.map((tw) => {
      const username = tw.author_id ? userMap.get(tw.author_id) : undefined;
      const verifiedPlace = tw.geo?.place_id ? placeMap.get(tw.geo.place_id) : undefined;
      const parsedMs = tw.created_at ? new Date(tw.created_at).getTime() : Date.now();
      const validMs = Number.isNaN(parsedMs) ? Date.now() : parsedMs;

      const metaParts: string[] = [`ID Post: ${tw.id}`];
      if (tw.public_metrics) {
        if (typeof tw.public_metrics.like_count === 'number') {
          metaParts.push(`Suka: ${tw.public_metrics.like_count}`);
        }
        if (typeof tw.public_metrics.reply_count === 'number') {
          metaParts.push(`Balasan: ${tw.public_metrics.reply_count}`);
        }
        if (typeof tw.public_metrics.retweet_count === 'number') {
          metaParts.push(`Repost: ${tw.public_metrics.retweet_count}`);
        }
      }

      return {
        id: `x-${tw.id}`,
        sourceId: 'x',
        platform: 'X',
        author: username ? `@${username}` : 'pengguna_x',
        content: tw.text.replace(/\s+/g, ' ').trim(),
        postTitle: `Unggahan X (${keyword})`,
        publishedAt: new Date(validMs).toISOString(),
        publishedMs: validMs,
        retrievedAt,
        metadata: metaParts.join(' · '),
        location: verifiedPlace || 'Data tidak tersedia',
        sourceUrl: username
          ? `https://x.com/${encodeURIComponent(username)}/status/${encodeURIComponent(tw.id)}`
          : `https://x.com/i/web/status/${encodeURIComponent(tw.id)}`,
      };
    });

    if (items.length === 0) {
      return {
        sourceStatus: {
          ...verification,
          fetchedCount: 0,
          message: `Tidak ada unggahan publik X ditemukan untuk "${keyword}".`,
        },
        items: [],
      };
    }

    return {
      sourceStatus: {
        ...verification,
        fetchedCount: items.length,
        message: `Berhasil mengambil ${items.length} unggahan publik resmi dari X API v2.`,
      },
      items,
      nextPageToken: json.meta?.next_token,
    };
  } catch (err) {
    return {
      sourceStatus: {
        ...buildXStatus(
          'connection_failed',
          true,
          `Permintaan X API v2 gagal: ${sanitizeErrorMessage(err, secrets)}`
        ),
        fetchedCount: 0,
      },
      items: [],
    };
  }
}
