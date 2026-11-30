import React, { useEffect, useRef } from 'react';

interface LightParticle {
  id: string;
  left: string;
  top: string;
  size: number;
  opacity: number;
  duration: string;
  delay: string;
  driftX: string;
  driftY: string;
  color: string;
}

const LIGHT_PARTICLES: LightParticle[] = [
  { id: 'p1', left: '8%', top: '18%', size: 2.5, opacity: 0.45, duration: '16s', delay: '0s', driftX: '14px', driftY: '-26px', color: '#7DD3FC' },
  { id: 'p2', left: '16%', top: '68%', size: 2, opacity: 0.35, duration: '21s', delay: '-4s', driftX: '-12px', driftY: '-30px', color: '#38BDF8' },
  { id: 'p3', left: '24%', top: '28%', size: 1.5, opacity: 0.3, duration: '18s', delay: '-7s', driftX: '10px', driftY: '-20px', color: '#BAE6FD' },
  { id: 'p4', left: '34%', top: '82%', size: 2.5, opacity: 0.4, duration: '23s', delay: '-2s', driftX: '16px', driftY: '-28px', color: '#60A5FA' },
  { id: 'p5', left: '42%', top: '14%', size: 2, opacity: 0.32, duration: '19s', delay: '-11s', driftX: '-14px', driftY: '-22px', color: '#7DD3FC' },
  { id: 'p6', left: '58%', top: '19%', size: 1.5, opacity: 0.28, duration: '22s', delay: '-5s', driftX: '12px', driftY: '-24px', color: '#E0F2FE' },
  { id: 'p7', left: '68%', top: '76%', size: 2.5, opacity: 0.42, duration: '17s', delay: '-9s', driftX: '-16px', driftY: '-32px', color: '#38BDF8' },
  { id: 'p8', left: '78%', top: '26%', size: 3, opacity: 0.48, duration: '20s', delay: '-3s', driftX: '-12px', driftY: '-26px', color: '#7DD3FC' },
  { id: 'p9', left: '86%', top: '62%', size: 2, opacity: 0.34, duration: '24s', delay: '-14s', driftX: '10px', driftY: '-28px', color: '#93C5FD' },
  { id: 'p10', left: '92%', top: '38%', size: 2, opacity: 0.38, duration: '18s', delay: '-6s', driftX: '-14px', driftY: '-20px', color: '#38BDF8' },
  { id: 'p11', left: '12%', top: '44%', size: 1.5, opacity: 0.26, duration: '25s', delay: '-12s', driftX: '12px', driftY: '-18px', color: '#BAE6FD' },
  { id: 'p12', left: '81%', top: '84%', size: 2, opacity: 0.36, duration: '19s', delay: '-8s', driftX: '-10px', driftY: '-24px', color: '#60A5FA' },
  { id: 'p13', left: '29%', top: '12%', size: 2, opacity: 0.3, duration: '22s', delay: '-15s', driftX: '8px', driftY: '-20px', color: '#7DD3FC' },
  { id: 'p14', left: '64%', top: '11%', size: 2.5, opacity: 0.35, duration: '20s', delay: '-10s', driftX: '-10px', driftY: '-22px', color: '#38BDF8' },
  { id: 'p15', left: '5%', top: '86%', size: 2.5, opacity: 0.38, duration: '23s', delay: '-1s', driftX: '14px', driftY: '-26px', color: '#7DD3FC' },
  { id: 'p16', left: '94%', top: '16%', size: 2, opacity: 0.32, duration: '17s', delay: '-13s', driftX: '-12px', driftY: '-18px', color: '#E0F2FE' },
];

export const LandingAbstractBackground: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) {
      el.style.setProperty('--bg-mx', '50%');
      el.style.setProperty('--bg-my', '42%');
      el.style.setProperty('--bg-px', '0');
      el.style.setProperty('--bg-py', '0');
      el.style.setProperty('--bg-scroll', '0');
      return;
    }

    let targetMx = 50;
    let targetMy = 42;
    let currentMx = 50;
    let currentMy = 42;

    let targetPx = 0;
    let targetPy = 0;
    let currentPx = 0;
    let currentPy = 0;

    let targetScroll = 0;
    let currentScroll = 0;

    let rafId: number | null = null;
    let isRunning = false;

    const tick = () => {
      currentMx += (targetMx - currentMx) * 0.08;
      currentMy += (targetMy - currentMy) * 0.08;
      currentPx += (targetPx - currentPx) * 0.07;
      currentPy += (targetPy - currentPy) * 0.07;
      currentScroll += (targetScroll - currentScroll) * 0.1;

      el.style.setProperty('--bg-mx', `${currentMx.toFixed(2)}%`);
      el.style.setProperty('--bg-my', `${currentMy.toFixed(2)}%`);
      el.style.setProperty('--bg-px', currentPx.toFixed(4));
      el.style.setProperty('--bg-py', currentPy.toFixed(4));
      el.style.setProperty('--bg-scroll', currentScroll.toFixed(4));

      const stillMoving =
        Math.abs(targetMx - currentMx) > 0.03 ||
        Math.abs(targetMy - currentMy) > 0.03 ||
        Math.abs(targetPx - currentPx) > 0.001 ||
        Math.abs(targetPy - currentPy) > 0.001 ||
        Math.abs(targetScroll - currentScroll) > 0.001;

      if (stillMoving) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        isRunning = false;
      }
    };

    const ensureLoop = () => {
      if (reducedMotion.matches) return;
      if (!isRunning) {
        isRunning = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const updateFromClientCoords = (clientX: number, clientY: number) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const normX = Math.min(1, Math.max(0, clientX / vw));
      const normY = Math.min(1, Math.max(0, clientY / vh));
      targetMx = normX * 100;
      targetMy = normY * 100;
      targetPx = (normX - 0.5) * 2;
      targetPy = (normY - 0.5) * 2;
      ensureLoop();
    };

    const onPointerMove = (e: PointerEvent) => {
      updateFromClientCoords(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      updateFromClientCoords(e.clientX, e.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) {
        updateFromClientCoords(touch.clientX, touch.clientY);
      }
    };

    const onScroll = () => {
      const maxScroll = Math.max(1, window.innerHeight * 1.15);
      targetScroll = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      ensureLoop();
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null && e.beta === null) return;
      const gamma = Math.max(-30, Math.min(30, e.gamma ?? 0));
      const beta = Math.max(-30, Math.min(30, (e.beta ?? 35) - 35));
      targetPx = gamma / 30;
      targetPy = beta / 30;
      targetMx = 50 + targetPx * 18;
      targetMy = 42 + targetPy * 16;
      ensureLoop();
    };

    onScroll();
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });

    const onMotionChange = () => {
      if (reducedMotion.matches && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        isRunning = false;
      }
    };
    reducedMotion.addEventListener('change', onMotionChange);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      reducedMotion.removeEventListener('change', onMotionChange);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="landing-bg-root pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Layer 1: Deep Midnight Navy & Dark Blue Base Gradient */}
      <div className="landing-bg-base absolute inset-0" />

      {/* Layer 2: Slowly Shifting Ambient Lighting Blooms */}
      <div className="landing-bg-ambient-a absolute -top-[18%] -left-[12%] h-[62vw] w-[62vw] max-h-[780px] max-w-[780px] rounded-full" />
      <div className="landing-bg-ambient-b absolute top-[14%] -right-[14%] h-[56vw] w-[56vw] max-h-[700px] max-w-[700px] rounded-full" />
      <div className="landing-bg-ambient-c absolute -bottom-[24%] left-[22%] h-[58vw] w-[68vw] max-h-[680px] max-w-[840px] rounded-full" />

      {/* Layer 3: Cursor & Touch Responsive Radial Blue Glow */}
      <div className="landing-bg-cursor-glow absolute inset-0" />

      {/* Layer 4: Smooth Abstract Flowing Wave Ribbons (Multi-Direction & Parallax) */}
      <div className="landing-wave-parallax-back absolute inset-[-8%]">
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          className="landing-wave-drift-a h-full w-full"
        >
          <defs>
            <linearGradient id="waveGradBack" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0B2D5C" stopOpacity="0.18" />
              <stop offset="45%" stopColor="#1D4ED8" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#071A33" stopOpacity="0.14" />
            </linearGradient>
          </defs>
          <path
            d="M-120,560 C180,410 420,690 740,510 C1040,340 1260,540 1560,390 L1560,960 L-120,960 Z"
            fill="url(#waveGradBack)"
          />
          <path
            d="M-120,230 C240,120 490,340 830,200 C1120,80 1320,240 1560,150 L1560,-60 L-120,-60 Z"
            fill="url(#waveGradBack)"
            opacity="0.55"
          />
        </svg>
      </div>

      <div className="landing-wave-parallax-mid absolute inset-[-8%]">
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          className="landing-wave-drift-b h-full w-full"
        >
          <defs>
            <linearGradient id="waveGradMid" x1="0%" y1="20%" x2="100%" y2="80%">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.16" />
              <stop offset="50%" stopColor="#2563EB" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient id="waveRimMid" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="38%" stopColor="#60A5FA" stopOpacity="0.35" />
              <stop offset="68%" stopColor="#38BDF8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M-140,635 C220,760 510,435 860,585 C1150,708 1340,470 1580,560 L1580,960 L-140,960 Z"
            fill="url(#waveGradMid)"
          />
          <path
            d="M-140,635 C220,760 510,435 860,585 C1150,708 1340,470 1580,560"
            fill="none"
            stroke="url(#waveRimMid)"
            strokeWidth="1.6"
          />
        </svg>
      </div>

      <div className="landing-wave-parallax-front absolute inset-[-8%]">
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          className="landing-wave-drift-c h-full w-full"
        >
          <defs>
            <linearGradient id="waveGradFront" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#2563EB" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0B2D5C" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id="waveRimFront" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="30%" stopColor="#7DD3FC" stopOpacity="0.42" />
              <stop offset="72%" stopColor="#2563EB" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M-120,745 C260,605 560,840 920,685 C1185,570 1370,695 1560,625 L1560,960 L-120,960 Z"
            fill="url(#waveGradFront)"
          />
          <path
            d="M-120,745 C260,605 560,840 920,685 C1185,570 1370,695 1560,625"
            fill="none"
            stroke="url(#waveRimFront)"
            strokeWidth="1.25"
          />
        </svg>
      </div>

      {/* Layer 5: Delicate Curved Orbital Lines */}
      <div className="landing-orbit-parallax absolute inset-0">
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <defs>
            <linearGradient id="orbitStrokeA" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.24" />
              <stop offset="70%" stopColor="#60A5FA" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="orbitStrokeB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#60A5FA" stopOpacity="0" />
              <stop offset="45%" stopColor="#7DD3FC" stopOpacity="0.2" />
              <stop offset="80%" stopColor="#2563EB" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g className="landing-orbit-drift-a">
            <ellipse
              cx="720"
              cy="460"
              rx="640"
              ry="245"
              transform="rotate(-11 720 460)"
              fill="none"
              stroke="url(#orbitStrokeA)"
              strokeWidth="1"
            />
          </g>
          <g className="landing-orbit-drift-b">
            <ellipse
              cx="740"
              cy="475"
              rx="510"
              ry="315"
              transform="rotate(14 740 475)"
              fill="none"
              stroke="url(#orbitStrokeB)"
              strokeWidth="0.9"
            />
          </g>
          <path
            d="M-60,290 Q680,45 1500,340"
            fill="none"
            stroke="url(#orbitStrokeA)"
            strokeWidth="0.85"
            opacity="0.7"
          />
        </svg>
      </div>

      {/* Layer 6: Subtle Floating Light Particles */}
      <div className="landing-particles-parallax absolute inset-0">
        {LIGHT_PARTICLES.map((p) => (
          <span
            key={p.id}
            className="landing-particle-dot absolute rounded-full"
            style={
              {
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 ${p.size * 4}px ${p.color}`,
                '--p-opacity': p.opacity,
                '--p-dur': p.duration,
                '--p-delay': p.delay,
                '--p-dx': p.driftX,
                '--p-dy': p.driftY,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
};
