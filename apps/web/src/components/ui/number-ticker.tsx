'use client';

import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';

/**
 * Numeral that counts up from zero when it first appears, then ticks from its old value to a new one when the value changes.
 * Writes textContent directly (no React re-render per frame).
 */
export function NumberTicker({ value, decimals = 0, suffix = '', className, locale = 'en' }: { value: number; decimals?: number; suffix?: string; className?: string; locale?: 'en' | 'ar' }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const fmt = (v: number) => new Intl.NumberFormat(locale === 'ar' ? 'ar-AE' : 'en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v) + suffix;
  const prev = useRef<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const first = prev.current === null;
    const from = prev.current ?? 0;
    prev.current = value;
    if (reduced || from === value) { el.textContent = fmt(value); return; }
    const controls = animate(from, value, { duration: first ? 0.9 : 0.4, ease: [0.23, 1, 0.32, 1], onUpdate: (v) => { el.textContent = fmt(v); } });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduced, locale]);
  return <span ref={ref} className={`tabular ${className ?? ''}`}>{fmt(value)}</span>;
}
