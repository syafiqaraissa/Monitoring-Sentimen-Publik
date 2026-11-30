import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Database,
  FileEdit,
  GitBranch,
  Home,
  LayoutDashboard,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { NavigationTab } from '../types/sentiment';

export type MenuSectionTarget =
  | 'home'
  | 'dashboard'
  | 'alur'
  | 'simulasi'
  | 'data'
  | 'klarifikasi';

interface TopBarGlassProps {
  isDashboardOpen: boolean;
  activeTab: NavigationTab;
  onSelectTarget: (target: MenuSectionTarget) => void;
}

interface MenuItem {
  id: MenuSectionTarget;
  label: string;
  helper: string;
  icon: typeof Home;
}

const MENU_ITEMS: MenuItem[] = [
  {
    id: 'home',
    label: 'Layar Awal',
    helper: 'Tampilan pembuka aplikasi',
    icon: Home,
  },
  {
    id: 'dashboard',
    label: 'Ringkasan Dashboard',
    helper: 'Statistik, grafik & riwayat',
    icon: LayoutDashboard,
  },
  {
    id: 'alur',
    label: 'Alur 8 Tahap',
    helper: 'Tahapan proses & evaluasi >30%',
    icon: GitBranch,
  },
  {
    id: 'simulasi',
    label: 'Simulasi & Target',
    helper: 'Skenario, kata kunci & sumber data',
    icon: SlidersHorizontal,
  },
  {
    id: 'data',
    label: 'Data & Pembersihan',
    helper: 'Audit data bersih & terhapus',
    icon: Database,
  },
  {
    id: 'klarifikasi',
    label: 'Klarifikasi Humas',
    helper: 'Template siaga & draf resmi',
    icon: FileEdit,
  },
];

const DASHBOARD_QUICK_LINKS: { id: MenuSectionTarget; label: string }[] = [
  { id: 'dashboard', label: 'Ringkasan' },
  { id: 'simulasi', label: 'Simulasi' },
  { id: 'data', label: 'Data Bersih' },
  { id: 'klarifikasi', label: 'Klarifikasi' },
];

export const TopBarGlass: React.FC<TopBarGlassProps> = ({
  isDashboardOpen,
  activeTab,
  onSelectTarget,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const currentHighlight: MenuSectionTarget = !isDashboardOpen ? 'home' : activeTab;

  const handleChoose = (target: MenuSectionTarget) => {
    setMenuOpen(false);
    onSelectTarget(target);
  };

  const hamburgerButton = (
    <button
      type="button"
      onClick={() => setMenuOpen((prev) => !prev)}
      aria-expanded={menuOpen}
      aria-controls="floating-glass-nav"
      aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
      className={`glass-btn relative flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl text-white ${
        menuOpen
          ? 'liquid-glass-active text-white'
          : ''
      }`}
    >
      <span className="sr-only">Menu</span>
      <span className="relative flex h-4 w-[18px] flex-col justify-between">
        <span
          className={`block h-[2px] w-full rounded-full bg-white transition-all duration-200 origin-center ${
            menuOpen ? 'translate-y-[7px] rotate-45' : ''
          }`}
        />
        <span
          className={`block h-[2px] w-full rounded-full bg-white transition-all duration-200 ${
            menuOpen ? 'opacity-0 scale-x-50' : 'opacity-100'
          }`}
        />
        <span
          className={`block h-[2px] w-full rounded-full bg-white transition-all duration-200 origin-center ${
            menuOpen ? '-translate-y-[7px] -rotate-45' : ''
          }`}
        />
      </span>
    </button>
  );

  return (
    <>
      {!isDashboardOpen ? (
        /* Landing Page Upper-Left Branding: Hamburger + Clickable Logo & Brand Name */
        <header className="fixed inset-x-0 top-3 sm:top-5 z-50 px-3 sm:px-6 pointer-events-none">
          <div className="pointer-events-auto inline-flex max-w-full items-center gap-2 sm:gap-3">
            {hamburgerButton}
            <button
              type="button"
              onClick={() => handleChoose('home')}
              aria-label="Monitoring Sentimen Publik — Kembali ke halaman awal"
              className="group inline-flex min-w-0 items-center gap-2 sm:gap-2.5 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8]"
            >
              <img
                src="/assets/brand-logo.png"
                alt=""
                width={481}
                height={431}
                className="h-6 w-auto sm:h-8 shrink-0 object-contain select-none drop-shadow-[0_0_10px_rgba(56,189,248,0.34)] transition-transform duration-200 group-hover:scale-[1.03]"
              />
              <span className="min-w-0 font-heading text-[12.5px] leading-[1.2] sm:text-lg sm:leading-normal font-semibold tracking-tight text-white whitespace-normal sm:whitespace-nowrap break-words group-hover:text-[#BAE6FD]">
                Monitoring Sentimen Publik
              </span>
            </button>
          </div>
        </header>
      ) : (
        /* Dashboard Screen: Full Floating Liquid Glass Header */
        <header className="fixed inset-x-0 top-3 z-50 px-3 sm:px-6 pointer-events-none">
          <div className="pointer-events-auto relative mx-auto flex w-full max-w-[1400px] items-center justify-between gap-2 sm:gap-4 lg:gap-5 xl:gap-8 overflow-hidden rounded-2xl px-3 sm:px-5 py-2.5 sm:py-3 liquid-glass-nav text-white">
            <div
              aria-hidden="true"
              className="progress-rail pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#60A5FA]"
            />

            {/* Top-Left: Hamburger + Brand Logo & Title (Responsive on Mobile, Zero Overlap) */}
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 lg:flex-initial">
              {hamburgerButton}
              <button
                type="button"
                onClick={() => handleChoose('dashboard')}
                className="group inline-flex min-w-0 flex-1 sm:flex-initial items-center gap-2 sm:gap-2.5 rounded-xl px-1 py-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#38BDF8]"
              >
                <img
                  src="/assets/brand-logo.png"
                  alt=""
                  width={481}
                  height={431}
                  className="h-6 w-auto sm:h-8 shrink-0 object-contain select-none drop-shadow-[0_0_10px_rgba(56,189,248,0.34)] transition-transform duration-200 group-hover:scale-[1.03]"
                />
                <span className="min-w-0 flex-1 sm:flex-initial font-heading text-[12.5px] leading-[1.2] sm:text-lg sm:leading-normal font-semibold tracking-tight text-white whitespace-normal sm:whitespace-nowrap break-words group-hover:text-[#BAE6FD]">
                  Monitoring Sentimen Publik
                </span>
              </button>
            </div>

            {/* Center: Quick Tab Links on Desktop */}
            <nav aria-label="Navigasi dashboard" className="hidden lg:flex items-center gap-2.5 xl:gap-3">
              {DASHBOARD_QUICK_LINKS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleChoose(item.id)}
                    className={`glass-nav-btn relative rounded-xl px-3.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'text-[#38BDF8] font-semibold border-[#38BDF8]/40 bg-[#1D4ED8]/25'
                        : 'text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    {item.label}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] origin-center ${
                        isActive ? 'scale-x-100' : 'scale-x-0'
                      }`}
                    />
                  </button>
                );
              })}
            </nav>

            {/* Right: Return to Initial Screen CTA (Compact Icon on Narrow Mobile, Full Label on sm+) */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => handleChoose('home')}
                aria-label="Kembali ke Layar Awal"
                title="Kembali ke Layar Awal"
                className="liquid-glass-pill-btn inline-flex h-10 w-10 sm:h-auto sm:w-auto items-center justify-center gap-1.5 rounded-xl px-0 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium text-white whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[#38BDF8]" />
                <span className="hidden sm:inline">Layar Awal</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Click-outside Backdrop */}
      <div
        aria-hidden="true"
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-40 bg-[#040E1E]/50 backdrop-blur-[3px] transition-opacity duration-200 ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Floating Liquid Glass Sidebar / Navigation Panel */}
      <aside
        id="floating-glass-nav"
        aria-label="Panel navigasi utama"
        aria-hidden={!menuOpen}
        className={`fixed top-[4.5rem] sm:top-20 left-3 sm:left-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-3rem)] max-w-[320px] rounded-2xl liquid-glass-shell p-4 text-white transition-all duration-200 ease-out origin-top-left ${
          menuOpen
            ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
            : 'opacity-0 -translate-y-2 scale-95 pointer-events-none'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/12 pb-3 mb-3">
          <div>
            <p className="text-xs font-medium text-[#38BDF8]">Menu Navigasi</p>
            <p className="font-heading text-sm font-semibold text-white">
              Monitoring Sentimen Publik
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Tutup menu"
            className="liquid-glass-pill-btn flex h-8 w-8 items-center justify-center rounded-lg text-[#CBD5E1] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1.5">
          {MENU_ITEMS.map((item) => {
            const isActive = currentHighlight === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleChoose(item.id)}
                className={`flex w-full items-start gap-3 rounded-xl px-3.5 py-2.5 text-left ${
                  isActive
                    ? 'liquid-glass-active text-white'
                    : 'glass-nav-btn text-[#E2E8F0] hover:text-white'
                }`}
              >
                <Icon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-[#38BDF8]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight">{item.label}</p>
                  <p
                    className={`mt-0.5 text-xs leading-snug ${
                      isActive ? 'text-[#DBEAFE]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {item.helper}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
};
