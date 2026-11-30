import React, { useState } from 'react';
import { Check, CheckSquare, Copy, Square } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';
import {
  ClarificationDraft,
  ClarificationTemplateId,
  ComputedAnalytics,
  DataMode,
} from '../types/sentiment';

interface ClarificationViewProps {
  mode: DataMode;
  keyword: string;
  analytics: ComputedAnalytics;
  metricResetKey?: number;
  draft: ClarificationDraft;
  onUpdateDraft: (patch: Partial<ClarificationDraft>) => void;
  onApplyTemplate: (templateId: ClarificationTemplateId) => void;
}

const TEMPLATES: { id: ClarificationTemplateId; label: string; desc: string }[] = [
  {
    id: 'rilis_pers',
    label: 'Rilis Pers Resmi',
    desc: 'Format siaran pers formal untuk media massa dan portal berita.',
  },
  {
    id: 'respon_sosmed',
    label: 'Pernyataan Resmi Media Sosial',
    desc: 'Respon ringkas dan empatik untuk komentar serta mention publik.',
  },
  {
    id: 'tanya_jawab',
    label: 'Lembar Tanya-Jawab (FAQ) Tim Humas',
    desc: 'Panduan jawaban terpadu bagi tim layanan pelanggan dan admin.',
  },
];

const CHECKLIST_ITEMS: {
  key: keyof ClarificationDraft['checklist'];
  label: string;
}[] = [
  { key: 'faktaTerverifikasi', label: 'Fakta lapangan dan rincian angka telah diverifikasi' },
  { key: 'persetujuanPimpinan', label: 'Draf telah ditinjau oleh pimpinan unit terkait' },
  { key: 'kanalPrioritasDipilih', label: 'Kanal publikasi prioritas sudah ditetapkan' },
  { key: 'jadwalPantauLanjutan', label: 'Jadwal pemantauan lanjutan pasca-rilis disiapkan' },
];

export const ClarificationView: React.FC<ClarificationViewProps> = ({
  mode,
  keyword,
  analytics,
  metricResetKey = 0,
  draft,
  onUpdateDraft,
  onApplyTemplate,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyDraft = async () => {
    const fullText = `${draft.title}\nJuru Bicara: ${draft.spokesperson}\nKanal: ${draft.channels.join(
      ', '
    )}\n\n${draft.body}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const toggleChecklist = (key: keyof ClarificationDraft['checklist']) => {
    onUpdateDraft({
      checklist: {
        ...draft.checklist,
        [key]: !draft.checklist[key],
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Translucent Status Context Banner */}
      <section
        className={`rounded-2xl border p-5 sm:p-6 backdrop-blur-xl transition-all duration-300 ${
          analytics.isAlertTriggered
            ? 'border-[#F87171]/55 bg-[#3D0F18]/75 text-white'
            : 'liquid-glass-hero-card text-white'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p
              className={`text-xs font-semibold ${
                analytics.isAlertTriggered ? 'text-[#FCA5A5]' : 'text-[#7DD3FC]'
              }`}
            >
              {analytics.isAlertTriggered
                ? 'Peringatan Tim Humas Aktif (>30% Negatif)'
                : 'Mode Kesiapsiagaan · Template Siaga Humas'}
            </p>
            <h3 className="mt-1 font-heading text-xl sm:text-2xl font-semibold text-white">
              Persiapan Klarifikasi &amp; Template Respon Humas
            </h3>
            <p className="mt-1 text-sm text-[#E0F2FE] tabular-nums">
              Target aktif: <strong className="text-white">{keyword}</strong> · Sentimen negatif tercatat{' '}
              <strong className="text-white">
                <AnimatedNumber
                  value={analytics.negatifPct}
                  decimals={1}
                  suffix="%"
                  resetKey={metricResetKey}
                />{' '}
                (<AnimatedNumber value={analytics.negatifCount} resetKey={metricResetKey} /> dari{' '}
                <AnimatedNumber value={analytics.totalClean} resetKey={metricResetKey} /> data bersih)
              </strong>
              .{' '}
              {mode === 'realtime'
                ? 'Disusun berdasarkan hasil pemantauan data publik nyata.'
                : 'Data simulasi contoh untuk latihan respon tim Humas.'}
            </p>
          </div>
        </div>
      </section>

      {/* Template Selector */}
      <section className="liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white">
        <p className="text-xs font-semibold text-[#38BDF8] mb-3.5">
          Pilih Template Siap Pakai
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {TEMPLATES.map((tpl) => {
            const active = draft.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onApplyTemplate(tpl.id)}
                className={`rounded-xl p-4 text-left ${
                  active
                    ? 'liquid-glass-active text-white'
                    : 'glass-btn text-[#E2E8F0]'
                }`}
              >
                <p className="font-heading text-base font-semibold text-white">{tpl.label}</p>
                <p className="mt-1.5 text-xs sm:text-sm text-[#CBD5E1]">{tpl.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Unified Liquid Glass Editor & Checklist */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3">
            <h4 className="font-heading text-lg sm:text-xl font-semibold text-white">
              Penyuntingan Draf Klarifikasi
            </h4>
            <button
              type="button"
              onClick={handleCopyDraft}
              className="liquid-glass-active inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Draf Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Salin Draf Klarifikasi</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="draft-title"
                className="block text-xs sm:text-sm font-medium text-[#E2E8F0] mb-1.5"
              >
                Judul Pernyataan / Rilis
              </label>
              <input
                id="draft-title"
                type="text"
                value={draft.title}
                onChange={(e) => onUpdateDraft({ title: e.target.value })}
                className="liquid-glass-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="draft-spokesperson"
                className="block text-xs sm:text-sm font-medium text-[#E2E8F0] mb-1.5"
              >
                Penanggung Jawab / Juru Bicara
              </label>
              <input
                id="draft-spokesperson"
                type="text"
                value={draft.spokesperson}
                onChange={(e) => onUpdateDraft({ spokesperson: e.target.value })}
                className="liquid-glass-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="draft-body"
              className="block text-xs sm:text-sm font-medium text-[#E2E8F0] mb-1.5"
            >
              Isi Naskah Klarifikasi
            </label>
            <textarea
              id="draft-body"
              rows={12}
              value={draft.body}
              onChange={(e) => onUpdateDraft({ body: e.target.value })}
              className="liquid-glass-input w-full rounded-xl p-3.5 text-sm leading-relaxed"
            />
          </div>
        </section>

        <section className="liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white lg:col-span-4 space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#38BDF8]">Status Publikasi</p>
            <h4 className="mt-1 font-heading text-lg sm:text-xl font-semibold text-white">
              Kesiapan Rilis Humas
            </h4>
          </div>

          <div>
            <label
              htmlFor="draft-status"
              className="block text-xs sm:text-sm font-medium text-[#E2E8F0] mb-2"
            >
              Tahap Persetujuan
            </label>
            <select
              id="draft-status"
              value={draft.status}
              onChange={(e) =>
                onUpdateDraft({
                  status: e.target.value as ClarificationDraft['status'],
                })
              }
              className="liquid-glass-input w-full rounded-xl px-3 py-2.5 text-sm"
            >
              <option value="Draf Awal" className="bg-[#071A33] text-white">
                Draf Awal
              </option>
              <option value="Menunggu Persetujuan" className="bg-[#071A33] text-white">
                Menunggu Persetujuan
              </option>
              <option value="Siap Dipublikasikan" className="bg-[#071A33] text-white">
                Siap Dipublikasikan
              </option>
            </select>
          </div>

          <div className="border-t border-white/12 pt-4">
            <p className="text-xs sm:text-sm font-semibold text-[#38BDF8] mb-3">
              Daftar Periksa Kesiapan
            </p>
            <div className="space-y-2.5">
              {CHECKLIST_ITEMS.map((item) => {
                const checked = draft.checklist[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleChecklist(item.key)}
                    aria-pressed={checked}
                    className="flex w-full items-start gap-2.5 text-left text-xs sm:text-sm text-[#E2E8F0] hover:text-white transition-colors"
                  >
                    {checked ? (
                      <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                    ) : (
                      <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8]" />
                    )}
                    <span className={checked ? 'line-through opacity-75' : ''}>
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-white/12 pt-4 text-xs sm:text-sm text-[#CBD5E1]">
            <span className="font-semibold text-white">Kanal Target:</span>{' '}
            {draft.channels.join(', ')}
          </div>
        </section>
      </div>
    </div>
  );
};
