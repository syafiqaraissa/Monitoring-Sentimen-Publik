import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Filter, Loader2, MapPin, Search, X } from 'lucide-react';
import { ALL_PLATFORMS } from '../data/mockScenarios';
import { VISIBLE_REAL_PLATFORMS } from '../config/platformVisibility';
import { AnimatedNumber } from './AnimatedNumber';
import { ComputedAnalytics, DataMode, PlatformType, SentimentLabel } from '../types/sentiment';

interface DataCleaningViewProps {
  mode: DataMode;
  analytics: ComputedAnalytics;
  metricResetKey?: number;
  isLoadingReal?: boolean;
  initialTopicFilter?: string;
  onClearTopicFilter: () => void;
}

function safeExternalHref(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function formatIsoToWib(iso?: string, fallbackTime?: string): string {
  if (!iso) return fallbackTime || '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallbackTime || iso;
  return (
    d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }) + ' WIB'
  );
}

export const DataCleaningView: React.FC<DataCleaningViewProps> = ({
  mode,
  analytics,
  metricResetKey = 0,
  isLoadingReal = false,
  initialTopicFilter = '',
  onClearTopicFilter,
}) => {
  const [viewMode, setViewMode] = useState<'clean' | 'removed'>('clean');
  const [platformFilter, setPlatformFilter] = useState<'Semua' | PlatformType>('Semua');
  const [sentimentFilter, setSentimentFilter] = useState<'Semua' | SentimentLabel>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (initialTopicFilter) {
      setViewMode('clean');
    }
  }, [initialTopicFilter]);

  const availablePlatforms = useMemo(() => {
    const set = new Set<PlatformType>();
    if (mode === 'simulation') {
      ALL_PLATFORMS.forEach((p) => set.add(p));
    } else {
      VISIBLE_REAL_PLATFORMS.forEach((p) => set.add(p));
    }
    analytics.cleanRecords.forEach((r) => set.add(r.platform));
    analytics.removedRecords.forEach((r) => set.add(r.platform));
    return Array.from(set);
  }, [mode, analytics.cleanRecords, analytics.removedRecords]);

  useEffect(() => {
    if (platformFilter !== 'Semua' && !availablePlatforms.includes(platformFilter)) {
      setPlatformFilter('Semua');
    }
  }, [availablePlatforms, platformFilter]);

  const filteredClean = analytics.cleanRecords.filter((rec) => {
    if (platformFilter !== 'Semua' && rec.platform !== platformFilter) return false;
    if (sentimentFilter !== 'Semua' && rec.sentiment !== sentimentFilter) return false;
    if (initialTopicFilter && rec.topic !== initialTopicFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        rec.content.toLowerCase().includes(q) ||
        rec.author.toLowerCase().includes(q) ||
        rec.topic.toLowerCase().includes(q) ||
        (rec.postTitle || '').toLowerCase().includes(q) ||
        rec.location.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredRemoved = analytics.removedRecords.filter((rec) => {
    if (platformFilter !== 'Semua' && rec.platform !== platformFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        rec.content.toLowerCase().includes(q) ||
        rec.author.toLowerCase().includes(q) ||
        rec.reason.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Frosted Glass Summary Header & Filters */}
      <section className="liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white">
        <div className="flex flex-col gap-4 border-b border-white/12 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#38BDF8]">
              Tahap 2 &amp; 3 · Pembersihan &amp; Data Bersih (
              {mode === 'realtime' ? 'Data Publik Nyata' : 'Data Simulasi Contoh'})
            </p>
            <h3 className="mt-1 font-heading text-xl sm:text-2xl font-semibold text-white">
              Audit Data Terklasifikasi &amp; Log Penyaringan
            </h3>
          </div>

          <div className="liquid-glass-subpanel flex w-full sm:w-auto flex-wrap items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setViewMode('clean')}
              className={`flex-1 sm:flex-initial rounded-lg px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap ${
                viewMode === 'clean'
                  ? 'liquid-glass-active text-white'
                  : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
              }`}
            >
              Data Bersih (<AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} />)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('removed')}
              className={`flex-1 sm:flex-initial rounded-lg px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap ${
                viewMode === 'removed'
                  ? 'liquid-glass-active text-white'
                  : 'glass-nav-btn text-[#CBD5E1] hover:text-white'
              }`}
            >
              Data Dihapus (<AnimatedNumber value={analytics.removedTotal} resetKey={metricResetKey} />)
            </button>
          </div>
        </div>

        {/* Cleaning Breakdown Metrics */}
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="liquid-glass-subpanel rounded-xl p-3.5">
            <p className="text-xs font-medium text-[#38BDF8]">Total Terkumpul</p>
            <p className="mt-1 text-2xl font-bold text-white">
              <AnimatedNumber value={analytics.totalRaw} resetKey={metricResetKey} />
            </p>
          </div>
          <div className="liquid-glass-subpanel rounded-xl p-3.5">
            <p className="text-xs font-medium text-[#38BDF8]">Spam Dihapus</p>
            <p className="mt-1 text-2xl font-bold text-white">
              <AnimatedNumber value={analytics.spamCount} resetKey={metricResetKey} />
            </p>
          </div>
          <div className="liquid-glass-subpanel rounded-xl p-3.5">
            <p className="text-xs font-medium text-[#38BDF8]">Duplikat Dihapus</p>
            <p className="mt-1 text-2xl font-bold text-white">
              <AnimatedNumber value={analytics.duplicateCount} resetKey={metricResetKey} />
            </p>
          </div>
          <div className="liquid-glass-subpanel rounded-xl p-3.5">
            <p className="text-xs font-medium text-[#38BDF8]">Akun Bot Dihapus</p>
            <p className="mt-1 text-2xl font-bold text-white">
              <AnimatedNumber value={analytics.botCount} resetKey={metricResetKey} />
            </p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="relative w-full min-w-0 sm:flex-1 sm:min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari isi percakapan, penulis, topik, atau lokasi..."
              aria-label="Cari percakapan"
              className="liquid-glass-input w-full rounded-xl py-2.5 pl-9 pr-3 text-sm placeholder:text-[#94A3B8]"
            />
          </div>

          <div className="flex min-w-0 items-center gap-2">
            <Filter className="h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden="true" />
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'Semua' | PlatformType)}
              aria-label="Saring berdasarkan sumber data"
              className="liquid-glass-input min-w-0 max-w-full rounded-xl px-3 py-2.5 text-sm"
            >
              <option value="Semua" className="bg-[#071A33] text-white">
                Semua Sumber Data
              </option>
              {availablePlatforms.map((p) => (
                <option key={p} value={p} className="bg-[#071A33] text-white">
                  {p}
                </option>
              ))}
            </select>
          </div>

          {viewMode === 'clean' && (
            <select
              value={sentimentFilter}
              onChange={(e) => setSentimentFilter(e.target.value as 'Semua' | SentimentLabel)}
              aria-label="Saring berdasarkan sentimen"
              className="liquid-glass-input rounded-xl px-3 py-2.5 text-sm"
            >
              <option value="Semua" className="bg-[#071A33] text-white">
                Semua Sentimen
              </option>
              <option value="Positif" className="bg-[#071A33] text-white">
                Positif
              </option>
              <option value="Netral" className="bg-[#071A33] text-white">
                Netral
              </option>
              <option value="Negatif" className="bg-[#071A33] text-white">
                Negatif
              </option>
            </select>
          )}

          {initialTopicFilter && (
            <button
              type="button"
              onClick={onClearTopicFilter}
              className="liquid-glass-active inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-white"
            >
              <span>Topik: {initialTopicFilter}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* Frosted Glass Audit Data Table */}
      <section className="liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white">
        {isLoadingReal ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-sm text-[#CBD5E1]">
            <Loader2 className="h-6 w-6 animate-spin text-[#38BDF8]" />
            <p>Mengambil dan membersihkan data publik terbaru dari API resmi...</p>
          </div>
        ) : viewMode === 'clean' ? (
          filteredClean.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#94A3B8]">
              {analytics.totalClean === 0
                ? 'Tidak ada data yang relevan ditemukan.'
                : 'Tidak ada data bersih yang cocok dengan filter aktif.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/15 text-xs font-semibold text-[#38BDF8]">
                    <th className="py-3 pr-4">Publikasi &amp; Pengambilan</th>
                    <th className="py-3 pr-4">Sumber &amp; Lokasi</th>
                    <th className="py-3 pr-4">Penulis</th>
                    <th className="py-3 pr-4">
                      {mode === 'realtime'
                        ? 'Konten Asli, Metadata & Tautan'
                        : 'Percakapan (Data Contoh)'}
                    </th>
                    <th className="py-3 pr-4">Topik (Sistem)</th>
                    <th className="py-3 text-right">Klasifikasi Sentimen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredClean.map((row) => {
                    const sentimentColor =
                      row.sentiment === 'Positif'
                        ? 'text-[#4ADE80]'
                        : row.sentiment === 'Negatif'
                        ? 'text-[#F87171]'
                        : 'text-[#FACC15]';
                    const safeHref = safeExternalHref(row.sourceUrl);
                    const classifierTag =
                      mode === 'simulation'
                        ? 'Simulasi'
                        : row.classificationSource === 'gemini'
                        ? 'Gemini AI'
                        : 'Leksikon';
                    return (
                      <tr key={row.id} className="hover:bg-white/5 transition-colors align-top">
                        <td className="py-3.5 pr-4 tabular-nums text-xs text-[#CBD5E1] whitespace-nowrap">
                          <p>Terbit: {formatIsoToWib(row.publishedAt, row.timestamp)}</p>
                          {row.retrievedAt && (
                            <p className="mt-1 text-[11px] text-[#7DD3FC]/85">
                              Diambil: {formatIsoToWib(row.retrievedAt)}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <p className="font-medium text-white">{row.platform}</p>
                          <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>{row.location || 'Data tidak tersedia'}</span>
                          </p>
                        </td>
                        <td className="py-3.5 pr-4 text-[#CBD5E1] max-w-[160px] truncate">
                          {row.author}
                        </td>
                        <td className="py-3.5 pr-4 text-[#F8FAFC] leading-relaxed min-w-[260px]">
                          {row.postTitle && row.postTitle !== row.content && (
                            <p className="mb-1 text-xs font-semibold text-[#7DD3FC]">
                              {row.postTitle}
                            </p>
                          )}
                          <p>{row.content}</p>
                          {row.metadata && (
                            <p className="mt-1 text-[11px] text-[#94A3B8]">
                              Metadata: <span className="text-[#CBD5E1]">{row.metadata}</span>
                            </p>
                          )}
                          {safeHref && (
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline"
                            >
                              <span>Buka Sumber Asli</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 text-[#93C5FD] font-medium whitespace-nowrap">
                          {row.topic}
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <p className={`font-semibold ${sentimentColor}`}>{row.sentiment}</p>
                          <p className="mt-0.5 text-[10px] text-[#94A3B8]">{classifierTag}</p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filteredRemoved.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#94A3B8]">
            {analytics.removedTotal === 0
              ? 'Tidak ada data spam, duplikat, atau pola bot yang terdeteksi pada hasil saat ini.'
              : 'Tidak ada log data terhapus yang cocok dengan filter aktif.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/15 text-xs font-semibold text-[#38BDF8]">
                  <th className="py-3 pr-4">Waktu</th>
                  <th className="py-3 pr-4">Sumber Data</th>
                  <th className="py-3 pr-4">Akun</th>
                  <th className="py-3 pr-4">Konten Disaring</th>
                  <th className="py-3 text-right">Alasan Pembersihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredRemoved.map((row) => {
                  const safeHref = safeExternalHref(row.sourceUrl);
                  return (
                    <tr key={row.id} className="hover:bg-white/5 transition-colors align-top">
                      <td className="py-3.5 pr-4 tabular-nums text-[#CBD5E1] whitespace-nowrap">
                        {row.timestamp}
                      </td>
                      <td className="py-3.5 pr-4 font-medium text-white whitespace-nowrap">
                        {row.platform}
                      </td>
                      <td className="py-3.5 pr-4 text-[#CBD5E1] whitespace-nowrap">{row.author}</td>
                      <td className="py-3.5 pr-4 text-[#F8FAFC] leading-relaxed min-w-[260px]">
                        <p>{row.content}</p>
                        {safeHref && (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline"
                          >
                            <span>Lihat Sumber</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </td>
                      <td className="py-3.5 font-semibold text-right text-[#F87171] whitespace-nowrap">
                        {row.reason}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
