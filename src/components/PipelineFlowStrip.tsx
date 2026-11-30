import React from 'react';
import { ArrowRight, Check, Play, RotateCcw } from 'lucide-react';
import { PipelinePhase } from '../types/sentiment';
import { AnimatedNumber } from './AnimatedNumber';

interface PipelineFlowStripProps {
  currentPhase: PipelinePhase;
  negatifPct: number;
  isAlertTriggered: boolean;
  onAdvanceStep: () => void;
  onRunAuto: () => void;
  onResetFlow: () => void;
}

const STAGES: { phase: PipelinePhase; stepNum: string; title: string; subtitle: string }[] = [
  { phase: 'configuring', stepNum: '01', title: 'Kata Kunci & Sumber', subtitle: 'Target pantauan' },
  { phase: 'collecting', stepNum: '02', title: 'Kumpulkan Data', subtitle: 'Komentar, mention, berita, forum' },
  { phase: 'cleaning', stepNum: '03', title: 'Bersihkan Data', subtitle: 'Hapus spam, duplikat, bot' },
  { phase: 'classifying', stepNum: '04', title: 'Klasifikasi Sentimen', subtitle: 'Positif, netral, negatif' },
  { phase: 'calculating', stepNum: '05', title: 'Hitung Persentase', subtitle: 'Rasio sentimen negatif' },
  { phase: 'evaluating', stepNum: '06', title: 'Evaluasi >30%', subtitle: 'Cabang keputusan Humas' },
  { phase: 'ready', stepNum: '07', title: 'Laporan & Dashboard', subtitle: 'Tren, topik, rekomendasi' },
  { phase: 'completed', stepNum: '08', title: 'Keputusan Siklus', subtitle: 'Lanjut atau selesai' },
];

export const PipelineFlowStrip: React.FC<PipelineFlowStripProps> = ({
  currentPhase,
  negatifPct,
  isAlertTriggered,
  onAdvanceStep,
  onRunAuto,
  onResetFlow,
}) => {
  const activeIdx = STAGES.findIndex((s) => s.phase === currentPhase);
  const progressPct = Math.round(((activeIdx + 1) / STAGES.length) * 100);
  const isAnimating =
    currentPhase === 'collecting' ||
    currentPhase === 'cleaning' ||
    currentPhase === 'classifying' ||
    currentPhase === 'calculating' ||
    currentPhase === 'evaluating';

  const statusText =
    currentPhase === 'completed'
      ? 'Selesai'
      : currentPhase === 'ready'
      ? 'Menunggu Keputusan'
      : isAnimating
      ? 'Berlangsung'
      : 'Siap Dijalankan';

  return (
    <section
      id="alur-proses"
      aria-label="Alur proses monitoring 8 tahap"
      className="scroll-mt-24 liquid-glass-panel rounded-2xl p-5 sm:p-6 text-white"
    >
      <div className="flex flex-col gap-4 border-b border-white/12 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium">
            <span className="text-[#38BDF8]">Alur Flowchart · 8 Tahapan Proses</span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span className="text-[#E2E8F0] font-semibold tabular-nums">
              Status: {statusText} (<AnimatedNumber value={progressPct} suffix="%" durationMs={360} />)
            </span>
          </div>
          <h3 className="mt-1 font-heading text-lg sm:text-xl font-semibold text-white">
            Progres Eksekusi Siklus Monitoring
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onResetFlow}
            className="liquid-glass-pill-btn inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium text-[#E2E8F0] whitespace-nowrap hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Ulangi Tahap 1</span>
          </button>

          <button
            type="button"
            onClick={onAdvanceStep}
            disabled={currentPhase === 'completed'}
            className="liquid-glass-pill-btn inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium text-white whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span>Jalankan Tahap Berikutnya</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onRunAuto}
            disabled={isAnimating}
            className="liquid-glass-active inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Jalankan Otomatis</span>
          </button>
        </div>
      </div>

      {/* Smooth Animated Progress Track */}
      <div
        className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#041022] border border-white/10"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8] transition-[width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* 8 Step Cards: 4x2 on Desktop, 2 Columns on Tablet, 1 Column on Mobile */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((stage, idx) => {
          const isDone = idx < activeIdx || currentPhase === 'completed';
          const isCurrent = idx === activeIdx && currentPhase !== 'completed';
          return (
            <div
              key={stage.phase}
              className={`min-w-0 min-h-[118px] flex flex-col justify-between gap-3 rounded-xl p-4 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                isCurrent
                  ? 'liquid-glass-active text-white ring-1 ring-[#7DD3FC]/45'
                  : isDone
                  ? 'liquid-glass-subpanel border-[#38BDF8]/35 text-white'
                  : 'border border-white/10 bg-[#041022]/60 text-[#94A3B8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span
                  className={`font-heading font-semibold tracking-wide ${
                    isCurrent ? 'text-white' : 'text-[#38BDF8]'
                  }`}
                >
                  Tahap {stage.stepNum}
                </span>
                <span className="text-[11px] font-medium whitespace-nowrap">
                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-[#4ADE80]">
                      <Check className="h-3 w-3 shrink-0" /> Selesai
                    </span>
                  ) : isCurrent ? (
                    <span className="text-[#E0F2FE]">Aktif</span>
                  ) : (
                    <span>Menunggu</span>
                  )}
                </span>
              </div>

              <div className="min-w-0 space-y-1">
                <h4 className="font-heading text-sm sm:text-[15px] font-semibold leading-snug text-white">
                  {stage.title}
                </h4>
                <p className="text-xs sm:text-[13px] font-normal leading-relaxed text-[#CBD5E1]/90">
                  {stage.subtitle}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Stage 6 Branching Display */}
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div
          className={`rounded-xl border p-4 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            !isAlertTriggered
              ? 'border-[#4ADE80]/50 bg-[#063322]/65 text-white shadow-[0_0_24px_rgba(34,197,94,0.16)]'
              : 'border-white/10 bg-[#041022]/50 text-[#94A3B8] opacity-75'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className={!isAlertTriggered ? 'text-[#4ADE80]' : 'text-[#94A3B8]'}>
              Cabang TIDAK (&lt;= 30% Negatif)
            </span>
            {!isAlertTriggered && (
              <span className="text-[#4ADE80] tabular-nums">
                Jalur Aktif (<AnimatedNumber value={negatifPct} decimals={1} suffix="%" />)
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#E2E8F0]">
            Sentimen negatif tidak melebihi 30% (termasuk tepat 30%). Lanjutkan pemantauan rutin menuju laporan dan dashboard.
          </p>
        </div>

        <div
          className={`rounded-xl border p-4 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isAlertTriggered
              ? 'border-[#F87171]/60 bg-[#3B0D14]/70 text-white shadow-[0_0_24px_rgba(239,68,68,0.2)]'
              : 'border-white/10 bg-[#041022]/50 text-[#94A3B8] opacity-75'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className={isAlertTriggered ? 'text-[#F87171]' : 'text-[#94A3B8]'}>
              Cabang YA (&gt; 30% Negatif)
            </span>
            {isAlertTriggered && (
              <span className="text-[#F87171] tabular-nums">
                Jalur Aktif (<AnimatedNumber value={negatifPct} decimals={1} suffix="%" />)
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#E2E8F0]">
            Sentimen negatif melebihi 30%. Kirim peringatan merah kepada tim Humas, siapkan klarifikasi, dan lanjutkan ke laporan dashboard.
          </p>
        </div>
      </div>
    </section>
  );
};
