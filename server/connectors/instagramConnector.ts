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
  safeHttpUrl,
  sanitizeErrorMessage,
  setCachedVerification,
  STATUS_LABELS,
} from '../utils/security.ts';

interface MetaErrorPayload {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

interface MetaPermissionsResponse extends MetaErrorPayload {
  data?: { permission?: string; status?: string }[];
}

interface MetaAccountsResponse extends MetaErrorPayload {
  data?: {
    id: string;
    instagram_business_account?: { id?: string };
  }[];
}

interface IgHashtagSearchResponse extends MetaErrorPayload {
  data?: { id: string }[];
}

interface IgMediaItem {
  id: string;
  caption?: string;
  permalink?: string;
  timestamp?: string;
}

interface IgMediaResponse extends MetaErrorPayload {
  data?: IgMediaItem[];
}

const INSTAGRAM_SUPPORTED_FUNCTIONS = [
  'Pencarian tagar publik terbatas pada akun Profesional/Bisnis (ig_hashtag_search + recent_media)',
  'Membaca/mengelola komentar pada media milik akun Profesional terhubung',
];
const INSTAGRAM_ACCOUNT_REQUIREMENTS =
  'Wajib menggunakan akun Instagram Profesional (Business/Creator) tertaut ke Facebook Page, Meta App Review (instagram_basic, instagram_manage_comments, pages_read_engagement, Instagram Public Content Access), dan INSTAGRAM_ACCESS_TOKEN. Akun Pribadi tidak didukung.';
const INSTAGRAM_RATE_LIMIT_INFO =
  '200 panggilan/pengguna/jam dan maks. 30 tagar unik per akun Profesional dalam jendela 7 hari berjalan.';
const INSTAGRAM_RESTRICTIONS =
  'Akun Instagram Pribadi tidak memiliki akses Graph API. Instagram Graph API juga tidak mendukung pemantauan komentar publik berbasis kata kunci bebas di seluruh platform.';

function buildInstagramStatus(
  status: IntegrationStatusCode,
  configured: boolean,
  keywordSupported: boolean,
  message: string,
  setupHint?: string,
  customLabel?: IntegrationStatusLabel
): SourceConnectionStatus {
  return {
    id: 'instagram',
    name: 'Instagram Graph API',
    categoryLabel: 'Hashtag & Komentar Bisnis Resmi',
    requiresKey: true,
    requiredEnvVars: ['INSTAGRAM_ACCESS_TOKEN'],
    configured,
    keywordCommentMonitoringSupported: keywordSupported,
    status,
    statusLabel: customLabel ?? STATUS_LABELS[status],
    message,
    supportedFunctions: INSTAGRAM_SUPPORTED_FUNCTIONS,
    accountRequirements: INSTAGRAM_ACCOUNT_REQUIREMENTS,
    rateLimitInfo: INSTAGRAM_RATE_LIMIT_INFO,
    restrictions: INSTAGRAM_RESTRICTIONS,
    setupHint,
  };
}

function normalizeHashtag(keyword: string): string {
  return keyword
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

async function resolveIgBusinessUserId(token: string): Promise<{
  igUserId?: string;
  errorStatus?: SourceConnectionStatus;
}> {
  const accountsUrl = new URL('https://graph.facebook.com/v19.0/me/accounts');
  accountsUrl.searchParams.set('fields', 'id,instagram_business_account');
  accountsUrl.searchParams.set('access_token', token);

  const accRes = await fetch(accountsUrl.toString(), {
    signal: AbortSignal.timeout(7000),
  });

  if (!accRes.ok) {
    let payload: MetaErrorPayload | undefined;
    try {
      payload = (await accRes.json()) as MetaErrorPayload;
    } catch {
      // ignore
    }
    const code = payload?.error?.code;
    if (code === 190 || accRes.status === 401) {
      return {
        errorStatus: buildInstagramStatus(
          'connection_failed',
          true,
          false,
          'Token INSTAGRAM_ACCESS_TOKEN tidak valid atau kedaluwarsa.'
        ),
      };
    }
    if (code === 10 || code === 200 || accRes.status === 403) {
      return {
        errorStatus: buildInstagramStatus(
          'access_restricted',
          true,
          false,
          'Token tidak memiliki izin pages_read_engagement / instagram_basic untuk mengakses akun Bisnis Instagram.'
        ),
      };
    }
    return {
      errorStatus: buildInstagramStatus(
        'connection_failed',
        true,
        false,
        `Gagal memeriksa akun Bisnis Instagram (HTTP ${accRes.status}).`
      ),
    };
  }

  const accJson = (await accRes.json()) as MetaAccountsResponse;
  const igAccount = (accJson.data || []).find((p) => p.instagram_business_account?.id);
  if (!igAccount?.instagram_business_account?.id) {
    return {
      errorStatus: buildInstagramStatus(
        'access_restricted',
        true,
        false,
        'Tidak ditemukan Instagram Business Account tertaut ke Facebook Page. Pemantauan komentar publik berbasis kata kunci tidak didukung pada akun pribadi.'
      ),
    };
  }

  return { igUserId: igAccount.instagram_business_account.id };
}

export async function verifyInstagramIntegration(): Promise<SourceConnectionStatus> {
  const token = (process.env.INSTAGRAM_ACCESS_TOKEN || '').trim();
  if (!token) {
    return buildInstagramStatus(
      'not_configured',
      false,
      false,
      'Belum terhubung: saat ini menggunakan akun Instagram Pribadi dan belum memiliki token akses Instagram Graph API yang valid. Tidak ada akses tidak resmi yang dijalankan; modul siap diaktifkan di masa depan dengan akun Profesional resmi.',
      'Diaktifkan melalui Secrets server menggunakan INSTAGRAM_ACCESS_TOKEN dari akun Instagram Profesional (Business/Creator) tertaut Facebook Page dan Meta App Review.',
      'Belum terhubung'
    );
  }

  const fingerprint = buildCredentialFingerprint('instagram', [token]);
  const cached = getCachedVerification(fingerprint);
  if (cached) return cached;

  try {
    const permUrl = new URL('https://graph.facebook.com/v19.0/me/permissions');
    permUrl.searchParams.set('access_token', token);

    const permRes = await fetch(permUrl.toString(), {
      signal: AbortSignal.timeout(7000),
    });

    if (!permRes.ok) {
      const failStatus = buildInstagramStatus(
        'connection_failed',
        true,
        false,
        `Verifikasi INSTAGRAM_ACCESS_TOKEN gagal (HTTP ${permRes.status}). Token mungkin tidak valid atau bukan Facebook/Instagram Graph Business Token.`
      );
      setCachedVerification(fingerprint, failStatus);
      return failStatus;
    }

    const permJson = (await permRes.json()) as MetaPermissionsResponse;
    const granted = new Set(
      (permJson.data || [])
        .filter((p) => p.status === 'granted' && p.permission)
        .map((p) => p.permission as string)
    );

    const required = ['instagram_basic', 'instagram_manage_comments', 'pages_read_engagement'];
    const missing = required.filter((r) => !granted.has(r));

    if (missing.length > 0) {
      const insufficient = buildInstagramStatus(
        'access_restricted',
        true,
        false,
        `Izin Meta Graph API dibatasi (${missing.join(
          ', '
        )} belum disetujui). Pemantauan komentar publik berbasis kata kunci di Instagram tidak dapat diaktifkan.`
      );
      setCachedVerification(fingerprint, insufficient);
      return insufficient;
    }

    const igResolved = await resolveIgBusinessUserId(token);
    if (igResolved.errorStatus) {
      setCachedVerification(fingerprint, igResolved.errorStatus);
      return igResolved.errorStatus;
    }

    const probeUrl = new URL('https://graph.facebook.com/v19.0/ig_hashtag_search');
    probeUrl.searchParams.set('user_id', igResolved.igUserId!);
    probeUrl.searchParams.set('q', 'indonesia');
    probeUrl.searchParams.set('access_token', token);

    const probeRes = await fetch(probeUrl.toString(), {
      signal: AbortSignal.timeout(7000),
    });

    if (!probeRes.ok) {
      let payload: MetaErrorPayload | undefined;
      try {
        payload = (await probeRes.json()) as MetaErrorPayload;
      } catch {
        // ignore
      }
      const code = payload?.error?.code;
      const status: IntegrationStatusCode =
        code === 10 || code === 200 || probeRes.status === 403
          ? 'access_restricted'
          : 'connection_failed';
      const notApproved = buildInstagramStatus(
        status,
        true,
        false,
        'Izin pencarian konten publik Instagram (ig_hashtag_search / Instagram Public Content Access) belum disetujui Meta App Review. Instagram tidak menyediakan pencarian komentar publik bebas kata kunci.'
      );
      setCachedVerification(fingerprint, notApproved);
      return notApproved;
    }

    const okStatus = buildInstagramStatus(
      'connected',
      true,
      false,
      'Instagram Graph API terverifikasi (pencarian tagar publik resmi; komentar umum berbasis kata kunci di luar tagar tetap tidak disediakan API Instagram).'
    );
    setCachedVerification(fingerprint, okStatus);
    return okStatus;
  } catch (err) {
    const failStatus = buildInstagramStatus(
      'connection_failed',
      true,
      false,
      `Verifikasi Instagram Graph API gagal: ${sanitizeErrorMessage(err, [token])}`
    );
    setCachedVerification(fingerprint, failStatus);
    return failStatus;
  }
}

export async function searchInstagramPublicHashtag(
  params: ConnectorSearchParams
): Promise<ConnectorResult> {
  const verification = await verifyInstagramIntegration();
  if (verification.status !== 'connected') {
    return {
      sourceStatus: { ...verification, fetchedCount: 0 },
      items: [],
    };
  }

  const token = (process.env.INSTAGRAM_ACCESS_TOKEN || '').trim();
  const tag = normalizeHashtag(params.keyword);
  if (!tag) {
    return {
      sourceStatus: {
        ...verification,
        fetchedCount: 0,
        message: 'Masukkan kata kunci tagar alfanumerik valid untuk pencarian Instagram.',
      },
      items: [],
    };
  }

  try {
    const retrievedAt = new Date().toISOString();
    const igResolved = await resolveIgBusinessUserId(token);
    if (!igResolved.igUserId) {
      return {
        sourceStatus: {
          ...(igResolved.errorStatus ?? verification),
          fetchedCount: 0,
        },
        items: [],
      };
    }

    const hashtagUrl = new URL('https://graph.facebook.com/v19.0/ig_hashtag_search');
    hashtagUrl.searchParams.set('user_id', igResolved.igUserId);
    hashtagUrl.searchParams.set('q', tag);
    hashtagUrl.searchParams.set('access_token', token);

    const hRes = await fetch(hashtagUrl.toString(), { signal: AbortSignal.timeout(8000) });
    if (!hRes.ok) {
      return {
        sourceStatus: {
          ...buildInstagramStatus(
            hRes.status === 403 ? 'access_restricted' : 'connection_failed',
            true,
            false,
            `Pencarian tagar Instagram ditolak atau gagal (HTTP ${hRes.status}).`
          ),
          fetchedCount: 0,
        },
        items: [],
      };
    }

    const hJson = (await hRes.json()) as IgHashtagSearchResponse;
    const hashtagId = hJson.data?.[0]?.id;
    if (!hashtagId) {
      return {
        sourceStatus: {
          ...verification,
          fetchedCount: 0,
          message: `Tagar #${tag} tidak ditemukan di Instagram Graph API.`,
        },
        items: [],
      };
    }

    const mediaUrl = new URL(`https://graph.facebook.com/v19.0/${encodeURIComponent(hashtagId)}/recent_media`);
    mediaUrl.searchParams.set('user_id', igResolved.igUserId);
    mediaUrl.searchParams.set('fields', 'id,caption,permalink,timestamp');
    mediaUrl.searchParams.set('limit', String(params.limit ?? 15));
    mediaUrl.searchParams.set('access_token', token);

    const mRes = await fetch(mediaUrl.toString(), { signal: AbortSignal.timeout(8000) });
    if (!mRes.ok) {
      return {
        sourceStatus: {
          ...buildInstagramStatus(
            mRes.status === 403 ? 'access_restricted' : 'connection_failed',
            true,
            false,
            `Gagal mengambil media tagar Instagram (HTTP ${mRes.status}).`
          ),
          fetchedCount: 0,
        },
        items: [],
      };
    }

    const mJson = (await mRes.json()) as IgMediaResponse;
    const items: RawFetchedItem[] = [];
    for (const media of mJson.data || []) {
      const caption = (media.caption || '').replace(/\s+/g, ' ').trim();
      const permalink = safeHttpUrl(media.permalink || '');
      if (!caption || !permalink) continue;

      const parsedMs = media.timestamp ? new Date(media.timestamp).getTime() : Date.now();
      const validMs = Number.isNaN(parsedMs) ? Date.now() : parsedMs;

      items.push({
        id: `ig-${media.id}`,
        sourceId: 'instagram',
        platform: 'Instagram',
        author: `Tagar #${tag}`,
        content: caption.length > 420 ? `${caption.slice(0, 417)}...` : caption,
        postTitle: `Unggahan Tagar #${tag}`,
        publishedAt: new Date(validMs).toISOString(),
        publishedMs: validMs,
        retrievedAt,
        metadata: `Tagar: #${tag} · ID Media: ${media.id}`,
        location: 'Data tidak tersedia',
        sourceUrl: permalink,
      });
    }

    return {
      sourceStatus: {
        ...verification,
        fetchedCount: items.length,
        message:
          items.length > 0
            ? `Berhasil mengambil ${items.length} unggahan tagar #${tag} dari Instagram Graph API.`
            : `Tidak ada media tagar #${tag} dengan keterangan teks ditemukan.`,
      },
      items,
    };
  } catch (err) {
    return {
      sourceStatus: {
        ...buildInstagramStatus(
          'connection_failed',
          true,
          false,
          `Permintaan Instagram Graph API gagal: ${sanitizeErrorMessage(err, [token])}`
        ),
        fetchedCount: 0,
      },
      items: [],
    };
  }
}
