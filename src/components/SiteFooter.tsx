import React from 'react';
import { LegalPageType } from './LegalPageView';

interface SiteFooterProps {
  onOpenLegalPage: (page: LegalPageType) => void;
  onReturnHome?: () => void;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  onOpenLegalPage,
  onReturnHome,
}) => {
  return (
    <footer className="relative z-10 border-t border-white/12 bg-[#040E1E]/90 py-8 px-4 sm:px-8 lg:px-12">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="shrink-0">
          <img
            src="/assets/brand-logo.png"
            alt="Monitoring Sentimen Publik"
            width={481}
            height={431}
            className="h-12 sm:h-14 w-auto object-contain select-none drop-shadow-[0_0_16px_rgba(56,189,248,0.38)]"
          />
        </div>

        <div className="flex flex-col items-start sm:items-end gap-2.5 shrink-0">
          {/* Minimal Clickable Email Contact Row */}
          <a
            href="mailto:pantaupublik@gmail.com"
            aria-label="Kirim email ke pantaupublik@gmail.com"
            className="group inline-flex flex-nowrap items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-1.5 -ml-2.5 sm:ml-0 sm:-mr-2.5 text-xs sm:text-sm font-medium text-[#E2E8F0] transition-all duration-200 hover:border-[#38BDF8]/30 hover:bg-white/[0.06] hover:text-white hover:shadow-[0_6px_20px_rgba(14,165,233,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="gmailFooterBlueCyanMain" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#2563EB" />
                  <stop offset="55%" stopColor="#0EA5E9" />
                  <stop offset="100%" stopColor="#38BDF8" />
                </linearGradient>
                <linearGradient id="gmailFooterBlueCyanSoft" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#1D4ED8" />
                  <stop offset="100%" stopColor="#7DD3FC" />
                </linearGradient>
              </defs>
              <path
                d="M2.5 7.2V17.5C2.5 18.33 3.17 19 4 19H6.2V10.6L2.5 7.2Z"
                fill="url(#gmailFooterBlueCyanSoft)"
              />
              <path
                d="M21.5 7.2V17.5C21.5 18.33 20.83 19 20 19H17.8V10.6L21.5 7.2Z"
                fill="url(#gmailFooterBlueCyanMain)"
              />
              <path
                d="M2.5 7.2C2.5 5.95 3.92 5.24 4.92 6L12 11.35L19.08 6C20.08 5.24 21.5 5.95 21.5 7.2V8.2L12 15.35L2.5 8.2V7.2Z"
                fill="url(#gmailFooterBlueCyanMain)"
              />
              <path
                d="M6.2 10.6L12 15L17.8 10.6V10.05L12 14.4L6.2 10.05V10.6Z"
                fill="#BAE6FD"
                fillOpacity="0.45"
              />
            </svg>
            <span className="whitespace-nowrap tracking-[-0.01em]">
              pantaupublik@gmail.com
            </span>
          </a>

          {/* Legal Links & Navigation Below Email */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm font-medium">
            <button
              type="button"
              onClick={() => onOpenLegalPage('terms')}
              className="text-[#94A3B8] hover:text-[#38BDF8] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8] rounded"
            >
              Ketentuan Penggunaan
            </button>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegalPage('privacy')}
              className="text-[#94A3B8] hover:text-[#38BDF8] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8] rounded"
            >
              Kebijakan Privasi
            </button>
            {onReturnHome && (
              <>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <button
                  type="button"
                  onClick={onReturnHome}
                  className="liquid-glass-pill-btn rounded-xl px-3.5 py-1.5 text-xs sm:text-sm text-[#38BDF8] font-semibold hover:text-white whitespace-nowrap"
                >
                  Kembali ke Layar Awal
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
