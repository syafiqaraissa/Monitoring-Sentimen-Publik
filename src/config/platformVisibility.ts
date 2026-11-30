import {
  PlatformType,
  RealSourceId,
  SourceConnectionStatus,
} from '../types/sentiment';

/**
 * Konfigurasi terpusat untuk visibilitas integrasi sumber data di antarmuka pengguna (UI).
 *
 * Modul backend dan kredensial untuk platform yang bernilai `false` tetap dipertahankan
 * tanpa dihapus. Ubah flag menjadi `true` ketika API resmi platform terkait sudah aktif
 * dan siap mengambil data publik nyata.
 */
export const REAL_SOURCE_UI_VISIBILITY: Record<RealSourceId, boolean> = {
  youtube: true,
  google_news: true,
  mastodon: true,
  hacker_news: true,
  x: false,
  instagram: false,
  tiktok: false,
};

const REAL_SOURCE_ORDER: RealSourceId[] = [
  'youtube',
  'google_news',
  'mastodon',
  'hacker_news',
  'x',
  'instagram',
  'tiktok',
];

const SOURCE_TO_PLATFORM_LABEL: Record<RealSourceId, PlatformType> = {
  youtube: 'YouTube',
  google_news: 'Google Berita',
  mastodon: 'Mastodon',
  hacker_news: 'Hacker News',
  x: 'X',
  instagram: 'Instagram',
  tiktok: 'TikTok',
};

export function isRealSourceVisibleInUI(sourceId: RealSourceId): boolean {
  return Boolean(REAL_SOURCE_UI_VISIBILITY[sourceId]);
}

export const VISIBLE_REAL_SOURCES: RealSourceId[] = REAL_SOURCE_ORDER.filter(
  isRealSourceVisibleInUI
);

export const VISIBLE_REAL_PLATFORMS: PlatformType[] = VISIBLE_REAL_SOURCES.map(
  (id) => SOURCE_TO_PLATFORM_LABEL[id]
);

export function filterVisibleSourceStatuses(
  statuses: SourceConnectionStatus[]
): SourceConnectionStatus[] {
  return statuses.filter((src) => isRealSourceVisibleInUI(src.id));
}
