import express from 'express';
import type {
  ConnectorResult,
  RawFetchedItem,
  RealSourceId,
  SourceConnectionStatus,
} from './types.ts';
import { getGoogleNewsStatus, searchGoogleNews } from './connectors/googleNewsConnector.ts';
import { getMastodonStatus, searchMastodon } from './connectors/mastodonConnector.ts';
import { getHackerNewsStatus, searchHackerNews } from './connectors/hackerNewsConnector.ts';
import {
  searchYouTubeComments,
  verifyYouTubeIntegration,
} from './connectors/youtubeConnector.ts';
import { runXDiagnosticProbe, searchXPosts, verifyXIntegration } from './connectors/xConnector.ts';
import {
  searchInstagramPublicHashtag,
  verifyInstagramIntegration,
} from './connectors/instagramConnector.ts';
import {
  searchTikTokComments,
  verifyTikTokIntegration,
} from './connectors/tiktokConnector.ts';
import { getGeminiClassifierStatus } from './analytics/geminiClassifier.ts';
import { analyzeRealFetchedData } from './analytics/sentimentAnalyzer.ts';
import { STATUS_LABELS } from './utils/security.ts';

const ALL_SOURCES: RealSourceId[] = [
  'google_news',
  'mastodon',
  'hacker_news',
  'youtube',
  'x',
  'instagram',
  'tiktok',
];

function isValidSourceId(val: unknown): val is RealSourceId {
  return ALL_SOURCES.includes(val as RealSourceId);
}

async function getAllVerifiedSourceStatuses(): Promise<SourceConnectionStatus[]> {
  const [yt, x, ig, tt] = await Promise.all([
    verifyYouTubeIntegration(),
    verifyXIntegration(),
    verifyInstagramIntegration(),
    verifyTikTokIntegration(),
  ]);

  return [
    getGoogleNewsStatus(),
    getMastodonStatus(),
    getHackerNewsStatus(),
    yt,
    x,
    ig,
    tt,
  ];
}

async function runConnectorSafely(
  sourceId: RealSourceId,
  keyword: string,
  pageToken?: string
): Promise<ConnectorResult> {
  try {
    switch (sourceId) {
      case 'google_news':
        return await searchGoogleNews({ keyword, pageToken, limit: 15 });
      case 'mastodon':
        return await searchMastodon({ keyword, pageToken, limit: 15 });
      case 'hacker_news':
        return await searchHackerNews({ keyword, pageToken, limit: 15 });
      case 'youtube':
        return await searchYouTubeComments({ keyword, pageToken, limit: 15 });
      case 'x':
        return await searchXPosts({ keyword, pageToken, limit: 15 });
      case 'instagram':
        return await searchInstagramPublicHashtag({ keyword, pageToken, limit: 15 });
      case 'tiktok':
        return await searchTikTokComments({ keyword, pageToken, limit: 15 });
    }
  } catch {
    const baseList = await getAllVerifiedSourceStatuses();
    const base = baseList.find((s) => s.id === sourceId) ?? getGoogleNewsStatus();
    return {
      sourceStatus: {
        ...base,
        status: 'connection_failed',
        statusLabel: STATUS_LABELS.connection_failed,
        fetchedCount: 0,
        message: 'Terjadi kegagalan tak terduga saat menghubungi sumber API ini.',
      },
      items: [],
    };
  }
}

export function createApiRouter() {
  const router = express.Router();

  router.get('/sources/status', async (_req, res) => {
    try {
      const sources = await getAllVerifiedSourceStatuses();
      res.json({
        sources,
        geminiStatus: getGeminiClassifierStatus(),
        checkedAt: new Date().toISOString(),
      });
    } catch {
      res.status(500).json({ error: 'Gagal memeriksa status integrasi sumber data.' });
    }
  });

  router.get('/sources/x/diagnose', async (_req, res) => {
    try {
      const report = await runXDiagnosticProbe();
      res.json(report);
    } catch {
      res.status(500).json({ error: 'Gagal menjalankan diagnostik X API v2.' });
    }
  });

  router.post('/monitoring/search', async (req, res) => {
    const body = (req.body || {}) as {
      keyword?: unknown;
      sources?: unknown;
      pageTokens?: unknown;
    };

    const keyword = typeof body.keyword === 'string' ? body.keyword.trim() : '';
    if (!keyword) {
      res.status(400).json({
        error: 'Kata kunci pencarian tidak boleh kosong.',
      });
      return;
    }

    const requestedSources: RealSourceId[] = Array.isArray(body.sources)
      ? body.sources.filter(isValidSourceId)
      : ALL_SOURCES;

    const activeSources = requestedSources.length > 0 ? requestedSources : ALL_SOURCES;
    const pageTokens =
      body.pageTokens && typeof body.pageTokens === 'object'
        ? (body.pageTokens as Partial<Record<RealSourceId, string>>)
        : {};

    const settled = await Promise.allSettled(
      activeSources.map((sourceId) => runConnectorSafely(sourceId, keyword, pageTokens[sourceId]))
    );

    const results: ConnectorResult[] = [];
    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        results.push(outcome.value);
      }
    }

    const verifiedStatuses = await getAllVerifiedSourceStatuses();
    const allStatuses = verifiedStatuses.map((base) => {
      const matched = results.find((r) => r.sourceStatus.id === base.id);
      return matched ? matched.sourceStatus : base;
    });

    const combinedRaw: RawFetchedItem[] = [];
    const nextPageTokens: Partial<Record<RealSourceId, string>> = {};

    for (const resItem of results) {
      combinedRaw.push(...resItem.items);
      if (resItem.nextPageToken) {
        nextPageTokens[resItem.sourceStatus.id] = resItem.nextPageToken;
      }
    }

    const { analytics, sentimentEngine } = await analyzeRealFetchedData(combinedRaw, keyword);

    res.json({
      keyword,
      retrievedAt: new Date().toISOString(),
      records: analytics.cleanRecords,
      removedRecords: analytics.removedRecords,
      analytics,
      sourceStatuses: allStatuses,
      geminiStatus: getGeminiClassifierStatus(),
      sentimentEngine,
      nextPageTokens,
    });
  });

  router.get('/youtube/status', async (_req, res) => {
    try {
      const youtube = await verifyYouTubeIntegration();
      res.status(200).json({
        youtube,
        checkedAt: new Date().toISOString(),
      });
    } catch {
      res.status(500).json({ error: 'Gagal memverifikasi status YouTube Data API v3.' });
    }
  });

  router.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  return router;
}

export function createApiApp(options?: { mountRootAlias?: boolean }) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const router = createApiRouter();
  app.use('/api', router);
  if (options?.mountRootAlias) {
    app.use('/', router);
  }

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (!req.path.startsWith('/api') && !options?.mountRootAlias) {
        next(err);
        return;
      }
      if (res.headersSent) {
        next(err);
        return;
      }
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? ((err as { status: number }).status)
          : 500;
      res.status(status).json({
        error:
          err instanceof Error && err.message
            ? err.message
            : 'Terjadi kesalahan internal pada server API.',
      });
    }
  );

  return app;
}
