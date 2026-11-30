import React, { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  durationMs?: number;
  startDelayMs?: number;
  resetKey?: string | number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

/**
 * Smoothly animates numerical metrics using requestAnimationFrame.
 * - Starts from 0 on initial mount (with a brief paint delay so entrance animations don't hide the count-up).
 * - Smoothly interpolates from previous displayed value to the new target value when `value` changes.
 * - Resets from 0 when `resetKey` changes (e.g., new live search batch).
 * - Stops precisely at the exact final `value` and respects prefers-reduced-motion.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 0,
  durationMs = 950,
  startDelayMs = 120,
  resetKey,
  suffix = '',
  prefix = '',
  className = '',
}) => {
  const safeTarget = Number.isFinite(value) ? value : 0;

  const [displayValue, setDisplayValue] = useState<number>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return safeTarget;
    }
    return 0;
  });

  const currentRef = useRef<number>(displayValue);
  const isFirstMountRef = useRef<boolean>(true);
  const lastResetKeyRef = useRef<string | number | undefined>(resetKey);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion || durationMs <= 0) {
      currentRef.current = safeTarget;
      setDisplayValue(safeTarget);
      isFirstMountRef.current = false;
      lastResetKeyRef.current = resetKey;
      return;
    }

    const isReset =
      !isFirstMountRef.current &&
      resetKey !== undefined &&
      lastResetKeyRef.current !== resetKey;

    if (isReset) {
      currentRef.current = 0;
      setDisplayValue(0);
    }

    const from = isFirstMountRef.current || isReset ? 0 : currentRef.current;
    const to = safeTarget;
    const delay = isFirstMountRef.current ? startDelayMs : 0;

    isFirstMountRef.current = false;
    lastResetKeyRef.current = resetKey;

    if (Math.abs(to - from) < 0.0001) {
      currentRef.current = to;
      setDisplayValue(to);
      return;
    }

    let rafId = 0;
    let timeoutId = 0;

    const beginAnimation = () => {
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        // Ease-out cubic: clearly visible progression across the full duration
        const eased = 1 - Math.pow(1 - progress, 3);
        const nextVal = from + (to - from) * eased;

        currentRef.current = nextVal;
        setDisplayValue(nextVal);

        if (progress < 1) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          currentRef.current = to;
          setDisplayValue(to);
        }
      };

      rafId = window.requestAnimationFrame(tick);
    };

    if (delay > 0) {
      timeoutId = window.setTimeout(beginAnimation, delay);
    } else {
      beginAnimation();
    }

    return () => {
      if (timeoutId) window.clearTimeout(timeoutId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, durationMs, startDelayMs, resetKey]);

  const rounded =
    decimals > 0
      ? Number(displayValue.toFixed(decimals))
      : Math.round(displayValue);

  const formatted =
    decimals > 0
      ? rounded.toFixed(decimals)
      : rounded.toLocaleString('id-ID');

  return (
    <span className={`tabular-nums ${className}`.trim()}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};
