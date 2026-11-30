import React, { useEffect, useRef, useState } from 'react';
import { PlatformBreakdown, TrendPoint } from '../types/sentiment';
import { AnimatedNumber } from './AnimatedNumber';

interface SentimentTrendChartProps {
  data: TrendPoint[];
}

export const SentimentTrendChart: React.FC<SentimentTrendChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [renderedData, setRenderedData] = useState<TrendPoint[]>(data);
  const [lineDrawn, setLineDrawn] = useState<boolean>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
    return false;
  });

  const currentDataRef = useRef<TrendPoint[]>(data);

  // Trigger smooth left-to-right SVG line draw on mount
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setLineDrawn(true);
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      setLineDrawn(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  // Sync renderedData smoothly when data changes (including dynamic length changes from real API)
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || data.length === 0) {
      currentDataRef.current = data;
      setRenderedData(data);
      return;
    }

    const from = currentDataRef.current;
    const to = data;

    if (from.length !== to.length) {
      currentDataRef.current = to;
      setRenderedData(to);
      return;
    }

    const unchanged = to.every(
      (pt, i) =>
        pt.label === from[i].label &&
        pt.positif === from[i].positif &&
        pt.netral === from[i].netral &&
        pt.negatif === from[i].negatif
    );
    if (unchanged) return;

    let rafId = 0;
    const duration = 620;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);

      const interpolated: TrendPoint[] = to.map((target, idx) => {
        const prev = from[idx] || target;
        return {
          ...target,
          positif: prev.positif + (target.positif - prev.positif) * eased,
          netral: prev.netral + (target.netral - prev.netral) * eased,
          negatif: prev.negatif + (target.negatif - prev.negatif) * eased,
          totalClean: prev.totalClean + (target.totalClean - prev.totalClean) * eased,
        };
      });

      currentDataRef.current = interpolated;
      setRenderedData(interpolated);

      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentDataRef.current = to;
        setRenderedData(to);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [data]);

  if (data.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center rounded-xl border border-white/10 bg-[#041022]/45 px-6 text-center text-sm text-[#94A3B8]">
        Tidak ada data yang relevan ditemukan untuk membentuk grafik tren waktu.
      </div>
    );
  }

  const width = 620;
  const height = 250;
  const padLeft = 36;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 38;

  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxY = Math.max(
    4,
    ...data.map((d) => Math.max(d.positif, d.netral, d.negatif, d.totalClean)),
    ...renderedData.map((d) => Math.max(d.positif, d.netral, d.negatif))
  );

  const getX = (idx: number) => {
    if (renderedData.length <= 1) return padLeft + innerW / 2;
    return padLeft + (idx / (renderedData.length - 1)) * innerW;
  };

  const getY = (val: number) => {
    return padTop + innerH - (val / maxY) * innerH;
  };

  const buildPath = (values: number[]) => {
    return values
      .map((val, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(val).toFixed(1)}`)
      .join(' ');
  };

  const buildAreaPath = (values: number[]) => {
    if (values.length === 0) return '';
    const line = buildPath(values);
    const lastX = getX(values.length - 1).toFixed(1);
    const firstX = getX(0).toFixed(1);
    const baseY = (padTop + innerH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  };

  const posValues = renderedData.map((d) => d.positif);
  const netValues = renderedData.map((d) => d.netral);
  const negValues = renderedData.map((d) => d.negatif);

  const posPath = buildPath(posValues);
  const netPath = buildPath(netValues);
  const negPath = buildPath(negValues);

  const yTicks = [0, Math.round(maxY / 2), Math.round(maxY)];
  const activePoint = hoveredIdx !== null && hoveredIdx < data.length ? data[hoveredIdx] : null;

  return (
    <div>
      {/* Legend & Active Hover Readout */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-5">
          <span
            className="chart-stagger-item inline-flex items-center gap-2 font-medium text-[#E2E8F0]"
            style={{ '--cd': '60ms' } as React.CSSProperties}
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-[#4ADE80]" aria-hidden="true" />
            <span>Positif</span>
          </span>
          <span
            className="chart-stagger-item inline-flex items-center gap-2 font-medium text-[#E2E8F0]"
            style={{ '--cd': '120ms' } as React.CSSProperties}
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-[#FACC15]" aria-hidden="true" />
            <span>Netral</span>
          </span>
          <span
            className="chart-stagger-item inline-flex items-center gap-2 font-medium text-[#E2E8F0]"
            style={{ '--cd': '180ms' } as React.CSSProperties}
          >
            <span className="h-2.5 w-2.5 rounded-sm bg-[#F87171]" aria-hidden="true" />
            <span>Negatif</span>
          </span>
        </div>

        <div className="text-xs sm:text-sm text-[#E2E8F0] tabular-nums min-h-[28px] flex items-center">
          {activePoint ? (
            <span className="liquid-glass-subpanel rounded-lg px-3 py-1 text-white transition-opacity duration-200">
              Slot <strong className="font-semibold">{activePoint.label}</strong>: {activePoint.positif} Positif ·{' '}
              {activePoint.netral} Netral · {activePoint.negatif} Negatif
            </span>
          ) : (
            <span className="text-[#94A3B8]">
              Arahkan kursor pada titik waktu untuk rincian
            </span>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[460px] h-auto"
          role="img"
          aria-label="Grafik tren sentimen positif, netral, dan negatif berdasarkan slot waktu"
        >
          <defs>
            <linearGradient id="posAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4ADE80" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="negAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F87171" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#F87171" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal grid lines */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#CBD5E1"
                  strokeOpacity="0.14"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#94A3B8] text-[11px] font-medium tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Translucent gradient area fills */}
          <path
            d={buildAreaPath(posValues)}
            fill="url(#posAreaGrad)"
            className="transition-opacity duration-500"
            style={{ opacity: lineDrawn ? 1 : 0 }}
          />
          <path
            d={buildAreaPath(negValues)}
            fill="url(#negAreaGrad)"
            className="transition-opacity duration-500"
            style={{ opacity: lineDrawn ? 1 : 0 }}
          />

          {/* Hover vertical guide */}
          {hoveredIdx !== null && (
            <line
              x1={getX(hoveredIdx)}
              y1={padTop}
              x2={getX(hoveredIdx)}
              y2={height - padBottom}
              stroke="#38BDF8"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
          )}

          {/* Smooth Drawing Trend Lines */}
          <path
            d={posPath}
            fill="none"
            stroke="#4ADE80"
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={lineDrawn ? 0 : 100}
            className="chart-line-draw"
          />
          <path
            d={netPath}
            fill="none"
            stroke="#FACC15"
            strokeWidth="2"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={lineDrawn ? 0 : 100}
            className="chart-line-draw"
            style={{ transitionDelay: '90ms' }}
          />
          <path
            d={negPath}
            fill="none"
            stroke="#F87171"
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={lineDrawn ? 0 : 100}
            className="chart-line-draw"
            style={{ transitionDelay: '160ms' }}
          />

          {/* Interactive Data Points & X Labels */}
          {renderedData.map((point, idx) => {
            const cx = getX(idx);
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={`${point.label}-${idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer transition-opacity duration-500"
                style={{ opacity: lineDrawn ? 1 : 0 }}
              >
                <rect
                  x={cx - innerW / Math.max(2, renderedData.length * 2)}
                  y={padTop}
                  width={innerW / Math.max(1, renderedData.length)}
                  height={innerH + padBottom}
                  fill="transparent"
                />
                <circle
                  cx={cx}
                  cy={getY(point.positif)}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#4ADE80"
                  className="transition-all duration-150"
                />
                <circle
                  cx={cx}
                  cy={getY(point.netral)}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#FACC15"
                  className="transition-all duration-150"
                />
                <circle
                  cx={cx}
                  cy={getY(point.negatif)}
                  r={isHovered ? 5.5 : 3.5}
                  fill="#F87171"
                  className="transition-all duration-150"
                />
                <text
                  x={cx}
                  y={height - 12}
                  textAnchor="middle"
                  className="fill-[#CBD5E1] text-[11px] font-medium tabular-nums"
                >
                  {point.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface SentimentDistributionChartProps {
  positifCount: number;
  netralCount: number;
  negatifCount: number;
  positifPct: number;
  netralPct: number;
  negatifPct: number;
  totalClean: number;
  platformBreakdowns: PlatformBreakdown[];
}

export const SentimentDistributionChart: React.FC<SentimentDistributionChartProps> = ({
  positifCount,
  netralCount,
  negatifCount,
  positifPct,
  netralPct,
  negatifPct,
  totalClean,
  platformBreakdowns,
}) => {
  const [revealed, setRevealed] = useState<boolean>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRevealed(true);
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      setRevealed(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const posLen = revealed ? (positifPct / 100) * circumference : 0;
  const netLen = revealed ? (netralPct / 100) * circumference : 0;
  const negLen = revealed ? (negatifPct / 100) * circumference : 0;

  return (
    <div className="space-y-5">
      {/* Donut Ring + Stacked Proportion Summary */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative h-24 w-24 shrink-0 mx-auto sm:mx-0">
          <svg viewBox="0 0 90 90" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle
              cx="45"
              cy="45"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="9"
            />
            <circle
              cx="45"
              cy="45"
              r={radius}
              fill="none"
              stroke="#22C55E"
              strokeWidth="9"
              strokeDasharray={`${posLen} ${circumference}`}
              strokeDashoffset={0}
              className="transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
            />
            <circle
              cx="45"
              cy="45"
              r={radius}
              fill="none"
              stroke="#EAB308"
              strokeWidth="9"
              strokeDasharray={`${netLen} ${circumference}`}
              strokeDashoffset={-posLen}
              className="transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
            />
            <circle
              cx="45"
              cy="45"
              r={radius}
              fill="none"
              stroke="#EF4444"
              strokeWidth="9"
              strokeDasharray={`${negLen} ${circumference}`}
              strokeDashoffset={-(posLen + netLen)}
              className="transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <AnimatedNumber value={totalClean} className="text-lg font-bold text-white" />
            <span className="text-[10px] font-medium text-[#94A3B8]">Bersih</span>
          </div>
        </div>

        <div className="flex-1 space-y-3">
          <div
            className="flex h-4 w-full overflow-hidden rounded-full border border-white/12 bg-[#041022]"
            role="img"
            aria-label={`Distribusi sentimen: Positif ${positifPct.toFixed(1)}%, Netral ${netralPct.toFixed(1)}%, Negatif ${negatifPct.toFixed(1)}%`}
          >
            <div
              style={{ width: `${revealed ? positifPct : 0}%` }}
              className="bg-[#22C55E] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
              title={`Positif: ${positifPct.toFixed(1)}%`}
            />
            <div
              style={{ width: `${revealed ? netralPct : 0}%` }}
              className="bg-[#EAB308] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
              title={`Netral: ${netralPct.toFixed(1)}%`}
            />
            <div
              style={{ width: `${revealed ? negatifPct : 0}%` }}
              className="bg-[#EF4444] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
              title={`Negatif: ${negatifPct.toFixed(1)}%`}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs sm:text-sm tabular-nums">
            <div className="chart-stagger-item" style={{ '--cd': '60ms' } as React.CSSProperties}>
              <span className="font-medium text-[#4ADE80]">Positif</span>
              <p className="font-bold text-white">
                <AnimatedNumber value={positifPct} decimals={1} suffix="%" /> (
                <AnimatedNumber value={positifCount} />)
              </p>
            </div>
            <div className="chart-stagger-item" style={{ '--cd': '120ms' } as React.CSSProperties}>
              <span className="font-medium text-[#FACC15]">Netral</span>
              <p className="font-bold text-white">
                <AnimatedNumber value={netralPct} decimals={1} suffix="%" /> (
                <AnimatedNumber value={netralCount} />)
              </p>
            </div>
            <div className="chart-stagger-item" style={{ '--cd': '180ms' } as React.CSSProperties}>
              <span className="font-medium text-[#F87171]">Negatif</span>
              <p className="font-bold text-white">
                <AnimatedNumber value={negatifPct} decimals={1} suffix="%" /> (
                <AnimatedNumber value={negatifCount} />)
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Distribusi Berdasarkan Sumber Data */}
      <div className="border-t border-white/12 pt-4">
        <p className="text-xs font-semibold text-[#38BDF8] mb-3">
          Distribusi Berdasarkan Sumber Data
        </p>

        {platformBreakdowns.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">Belum ada sumber data yang dipilih.</p>
        ) : (
          <div className="space-y-3">
            {platformBreakdowns.map((item, idx) => {
              const pPct = item.total > 0 ? (item.positif / item.total) * 100 : 0;
              const nPct = item.total > 0 ? (item.netral / item.total) * 100 : 0;
              const negPct = item.total > 0 ? (item.negatif / item.total) * 100 : 0;
              return (
                <div
                  key={item.platform}
                  className="chart-stagger-item"
                  style={{ '--cd': `${80 + idx * 55}ms` } as React.CSSProperties}
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
                    <span className="font-medium text-white">{item.platform}</span>
                    <span className="text-[#CBD5E1] font-medium tabular-nums">
                      <AnimatedNumber value={item.total} /> data (
                      <AnimatedNumber value={item.positif} />+ /{' '}
                      <AnimatedNumber value={item.netral} />= /{' '}
                      <AnimatedNumber value={item.negatif} />-)
                    </span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#041022] border border-white/10">
                    <div
                      style={{ width: `${revealed ? pPct : 0}%` }}
                      className="bg-[#22C55E] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
                    />
                    <div
                      style={{ width: `${revealed ? nPct : 0}%` }}
                      className="bg-[#EAB308] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
                    />
                    <div
                      style={{ width: `${revealed ? negPct : 0}%` }}
                      className="bg-[#EF4444] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
