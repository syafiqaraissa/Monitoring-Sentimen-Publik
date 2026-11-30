import { createHash } from 'crypto';
import type {
  IntegrationStatusCode,
  IntegrationStatusLabel,
  SourceConnectionStatus,
} from '../types.ts';

export const STATUS_LABELS: Record<IntegrationStatusCode, IntegrationStatusLabel> = {
  not_configured: 'Not configured',
  awaiting_credentials: 'Awaiting credentials',
  connected: 'Connected',
  access_restricted: 'Access restricted',
  connection_failed: 'Connection failed',
};

export function sanitizeErrorMessage(err: unknown, secrets: (string | undefined)[]): string {
  let msg = err instanceof Error ? err.message : 'Permintaan API gagal';
  for (const secret of secrets) {
    const trimmed = (secret || '').trim();
    if (trimmed.length >= 4) {
      msg = msg.split(trimmed).join('[REDACTED]');
    }
  }
  msg = msg.replace(/([?&](?:key|access_token|token|client_secret)=)[^&\s]+/gi, '$1[REDACTED]');
  return msg;
}

export function safeHttpUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

interface CacheEntry {
  expiresAt: number;
  status: SourceConnectionStatus;
}

const verificationCache = new Map<string, CacheEntry>();
const VERIFY_TTL_MS = 60_000;

export function buildCredentialFingerprint(sourceId: string, secretParts: string[]): string {
  return createHash('sha256')
    .update(`${sourceId}:${secretParts.join('|')}`)
    .digest('hex');
}

export function getCachedVerification(fingerprint: string): SourceConnectionStatus | null {
  const entry = verificationCache.get(fingerprint);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    verificationCache.delete(fingerprint);
    return null;
  }
  return entry.status;
}

export function setCachedVerification(
  fingerprint: string,
  status: SourceConnectionStatus
): void {
  verificationCache.set(fingerprint, {
    expiresAt: Date.now() + VERIFY_TTL_MS,
    status,
  });
}
