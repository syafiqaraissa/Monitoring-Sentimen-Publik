import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { LandingAbstractBackground } from './LandingAbstractBackground';

interface InitialIntroScreenProps {
  onOpenDashboard: () => void;
}

interface HeadlineWord {
  text: string;
  delayMs: number;
  parallaxY: string;
  accent?: boolean;
}

const HEADLINE_WORDS: HeadlineWord[] = [
  { text: "What's", delayMs: 220, parallaxY: '-18px' },
  { text: 'being', delayMs: 340, parallaxY: '-34px' },
  { text: 'said', delayMs: 460, parallaxY: '-48px' },
  { text: 'matters.', delayMs: 580, parallaxY: '-24px', accent: true },
];

export const InitialIntroScreen: React.FC<InitialIntroScreenProps> = ({
  onOpenDashboard,
}) => {
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const [tappedWordIdx, setTappedWordIdx] = useState<number | null>(null);

  // Scroll parallax via single rAF-throttled scroll listener (zero React re-renders per frame)
  useEffect(() => {
    const heroEl = heroSectionRef.current;
    if (!heroEl) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId: number | null = null;
    let ticking = false;

    const updateHeroScroll = () => {
      ticking = false;
      if (reducedMotion.matches) {
        heroEl.style.setProperty('--hero-scroll', '0');
        return;
      }
      const rect = heroEl.getBoundingClientRect();
      const range = Math.max(1, rect.height * 0.78);
      const progress = Math.min(1, Math.max(0, -rect.top / range));
      heroEl.style.setProperty('--hero-scroll', progress.toFixed(4));
    };

    const onScrollOrResize = () => {
      if (ticking) return;
      ticking = true;
      rafId = window.requestAnimationFrame(updateHeroScroll);
    };

    updateHeroScroll();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    reducedMotion.addEventListener('change', onScrollOrResize);

    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      reducedMotion.removeEventListener('change', onScrollOrResize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleScrollToNext = () => {
    const nextEl = document.getElementById('pengantar-alur');
    if (nextEl) {
      nextEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="relative animate-screen-enter">
      <LandingAbstractBackground />

      {/* =================================================================== */}
      {/* HERO SECTION: Full-Viewport Interactive Editorial Typography        */}
      {/* =================================================================== */}
      <section
        ref={heroSectionRef}
        aria-label="Halaman pembuka Monitoring Sentimen Publik"
        className="relative z-10 flex min-h-[100svh] flex-col justify-between px-5 pt-24 pb-8 sm:px-10 lg:px-16 overflow-x-clip"
      >
        {/* Top Spacer to keep Hero vertically balanced */}
        <div className="h-4 sm:h-8" aria-hidden="true" />

        {/* Centered Editorial Typography Stage */}
        <div className="hero-scroll-fade relative z-10 mx-auto w-full max-w-[1120px] text-center">
          {/* Subtle Main Title */}
          <p className="hero-title-enter font-heading text-sm sm:text-base font-semibold tracking-[0.04em] text-[#38BDF8]">
            Monitoring Sentimen Publik
          </p>

          {/* Word-by-word Interactive Editorial Headline */}
          <h1
            className="mt-5 sm:mt-6 font-heading text-[clamp(2.5rem,7.2vw,5.75rem)] font-bold leading-[1.06] tracking-[-0.03em] text-white select-text"
          >
            {HEADLINE_WORDS.map((word, idx) => (
              <React.Fragment key={word.text}>
                <span
                  className="hero-word-parallax"
                  style={{ '--py': word.parallaxY } as React.CSSProperties}
                >
                  <span
                    onClick={() =>
                      setTappedWordIdx((prev) => (prev === idx ? null : idx))
                    }
                    className={`hero-word-reveal ${
                      word.accent ? '' : ''
                    } ${tappedWordIdx === idx ? 'hero-word-active' : ''}`}
                    style={{ '--wd': `${word.delayMs}ms` } as React.CSSProperties}
                  >
                    {word.accent ? (
                      <span className="hero-matters-shimmer">{word.text}</span>
                    ) : (
                      word.text
                    )}
                  </span>
                </span>
                {idx < HEADLINE_WORDS.length - 1 ? ' ' : ''}
              </React.Fragment>
            ))}
          </h1>

          {/* Supporting Description */}
          <p className="hero-desc-enter mx-auto mt-6 sm:mt-7 max-w-xl text-base sm:text-lg leading-relaxed text-[#CBD5E1]">
            Pantau percakapan digital dan pahami respons publik melalui satu ruang pemantauan.
          </p>

          {/* Primary Liquid Glass CTA */}
          <div className="hero-cta-enter mt-9 sm:mt-10 flex justify-center">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="liquid-glass-active inline-flex items-center justify-center gap-2.5 rounded-2xl px-8 py-3.5 text-sm sm:text-base font-semibold text-white whitespace-nowrap"
            >
              <span>Buka Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Bottom Subtle Animated Scroll Indicator */}
        <div className="hero-scroll-fade relative z-10 flex justify-center pt-6">
          <button
            type="button"
            onClick={handleScrollToNext}
            aria-label="Gulir ke bawah untuk mengenal alur pemantauan"
            className="glass-nav-btn group inline-flex flex-col items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-medium text-[#94A3B8] hover:text-[#E2E8F0]"
          >
            <span>Gulir untuk jelajahi</span>
            <span
              aria-hidden="true"
              className="relative h-7 w-[2px] overflow-hidden rounded-full bg-white/15"
            >
              <span className="hero-scroll-beam absolute inset-x-0 top-0 h-1/2 rounded-full bg-gradient-to-b from-[#38BDF8] to-white" />
            </span>
            <ArrowDown className="h-3.5 w-3.5 text-[#38BDF8] transition-transform duration-200 group-hover:translate-y-0.5" />
          </button>
        </div>
      </section>

      {/* =================================================================== */}
      {/* EDITORIAL CONTINUATION BAND (Revealed smoothly on Scroll)           */}
      {/* =================================================================== */}
      <section
        id="pengantar-alur"
        className="relative z-10 px-5 py-20 sm:px-10 sm:py-28 lg:px-16 border-t border-white/10"
      >
        <div className="mx-auto max-w-[1120px] space-y-12">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs sm:text-sm font-medium text-[#38BDF8]">
                Ringkasan Cara Kerja
              </p>
              <h2 className="mt-2 font-heading text-2xl sm:text-4xl font-semibold text-white">
                Dari percakapan mentah menuju langkah Humas yang tepat.
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="liquid-glass-pill-btn inline-flex items-center gap-2 self-start rounded-xl px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors"
            >
              <span>Buka Dashboard</span>
              <ArrowRight className="h-4 w-4 text-[#38BDF8]" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="liquid-glass-panel rounded-2xl p-6 space-y-2.5">
              <p className="text-xs font-semibold text-[#38BDF8]">01 · Kumpulkan</p>
              <h3 className="font-heading text-lg font-semibold text-white">
                Komentar YouTube &amp; Sumber Publik
              </h3>
              <p className="text-sm leading-relaxed text-[#CBD5E1]">
                Pantau komentar YouTube serta berita dan diskusi publik nyata berdasarkan kata kunci serta kategori target pilihan Anda.
              </p>
            </div>

            <div className="liquid-glass-panel rounded-2xl p-6 space-y-2.5">
              <p className="text-xs font-semibold text-[#38BDF8]">02 · Saring</p>
              <h3 className="font-heading text-lg font-semibold text-white">
                Bersihkan Gangguan Data
              </h3>
              <p className="text-sm leading-relaxed text-[#CBD5E1]">
                Pisahkan spam, entri duplikat, dan akun bot sebelum mengelompokkan sentimen positif, netral, dan negatif.
              </p>
            </div>

            <div className="liquid-glass-panel rounded-2xl p-6 space-y-2.5">
              <p className="text-xs font-semibold text-[#38BDF8]">03 · Evaluasi</p>
              <h3 className="font-heading text-lg font-semibold text-white">
                Ambang Peringatan 30%
              </h3>
              <p className="text-sm leading-relaxed text-[#CBD5E1]">
                Jika sentimen negatif melebihi 30%, peringatan tim Humas dan draf klarifikasi langsung disiapkan.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
