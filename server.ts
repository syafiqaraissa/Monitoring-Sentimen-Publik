import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  ConnectorResult,
  RawFetchedItem,
  RealSourceId,
  SourceConnectionStatus,
} from './server/types.ts';
import { getGoogleNewsStatus, searchGoogleNews } from './server/connectors/googleNewsConnector.ts';
import { getMastodonStatus, searchMastodon } from './server/connectors/mastodonConnector.ts';
import { getHackerNewsStatus, searchHackerNews } from './server/connectors/hackerNewsConnector.ts';
import {
  searchYouTubeComments,
  verifyYouTubeIntegration,
} from './server/connectors/youtubeConnector.ts';
import { runXDiagnosticProbe, searchXPosts, verifyXIntegration } from './server/connectors/xConnector.ts';
import {
  searchInstagramPublicHashtag,
  verifyInstagramIntegration,
} from './server/connectors/instagramConnector.ts';
import {
  searchTikTokComments,
  verifyTikTokIntegration,
} from './server/connectors/tiktokConnector.ts';
import { getGeminiClassifierStatus } from './server/analytics/geminiClassifier.ts';
import { analyzeRealFetchedData } from './server/analytics/sentimentAnalyzer.ts';
import { STATUS_LABELS } from './server/utils/security.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/sources/status', async (_req, res) => {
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

  app.get('/api/sources/x/diagnose', async (_req, res) => {
    try {
      const report = await runXDiagnosticProbe();
      res.json(report);
    } catch {
      res.status(500).json({ error: 'Gagal menjalankan diagnostik X API v2.' });
    }
  });

  app.post('/api/monitoring/search', async (req, res) => {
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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Monitoring Sentimen Publik server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
