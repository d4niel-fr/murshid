'use client';

/**
 * The inner marketing pages (how it works, pricing, FAQ, security, privacy, study tools, judges, welcome, survey).
 * They share the landing page's frame: its nav, footer, the guide that travels the page and the demo chooser
 * (SiteShell, bare mode), and keep their own content blocks built from the small parts below.
 */

import type { ReactNode } from 'react';
import { MurshidStar } from '@/components/shell/icons';
import { usePathname } from 'next/navigation';
import { SiteFrame } from '@/components/classroom/Landing';
import './marketing.css';

/* ───────────────────────── shared bits ───────────────────────── */

export function Eyebrow({ children, tone = 'dark', className = '' }: { children: ReactNode; tone?: 'dark' | 'light'; className?: string }) {
  return <span className={`mk-eyebrow ${tone === 'light' ? 'is-light' : ''} ${className}`}>{children}</span>;
}

export function ArrowIcon({ className = 'size-4', flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`${className} rtl:-scale-x-100`} style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

const PILL = {
  light: 'bg-white text-[var(--deep)] hover:bg-[var(--spark)] hover:text-[#12110e]',
  solid: 'bg-[var(--text)] text-white hover:bg-[var(--deep)]',
  outline: 'border border-current text-[var(--text)] hover:bg-[var(--text)] hover:text-white hover:border-[var(--text)]',
  glass: 'border border-white/15 bg-white/10 text-white backdrop-blur hover:bg-white/20',
  accent: 'bg-[var(--brand)] text-white hover:bg-[var(--deep)]',
} as const;

/** The pill button: uppercase, tracked, with a trailing arrow that nudges on hover. */
export function Pill({
  children, href, onClick, variant = 'solid', className = '', testid, external, arrow = true, icon,
}: { children: ReactNode; href?: string; onClick?: () => void; variant?: keyof typeof PILL; className?: string; testid?: string; external?: boolean; arrow?: boolean; icon?: ReactNode }) {
  const cls = `mk-pill inline-flex max-w-full items-center justify-center gap-[0.6rem] text-balance rounded-full px-[1.75rem] py-[0.875rem] text-center text-[0.875rem] font-medium uppercase leading-[1.15] sm:whitespace-nowrap sm:leading-none tracking-[0.06em] transition-colors duration-200 ${PILL[variant]} ${className}`;
  const inner = <>{icon}{children}{arrow && <ArrowIcon className="mk-nudge size-4 shrink-0" />}</>;
  if (href) return <a href={href} className={cls} data-testid={testid} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>{inner}</a>;
  return <button type="button" onClick={onClick} className={cls} data-testid={testid}>{inner}</button>;
}
/** Older name, same pill. */
export const Cta = Pill;

/** A grey card (or, on navy, a glass one). */
export function Panel({ children, className = '', tone = 'light' }: { children: ReactNode; className?: string; tone?: 'light' | 'glass' }) {
  return <div className={`${tone === 'glass' ? 'mk-glass' : 'rounded-[1.5rem] bg-[var(--surface)]'} relative p-[1.5rem] ${className}`}>{children}</div>;
}

/** The school week as faint columns: the texture of every navy block. */
export function WeekColumns({ days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], labelTop = '7rem', className = '' }: { days?: string[]; labelTop?: string; className?: string }) {
  return (
    <div aria-hidden className={`mk-week ${className}`} style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}>
      {days.map((d, i) => <div key={i}><span style={{ marginTop: labelTop }}>{d}</span></div>)}
    </div>
  );
}

export function Brand({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[0.5rem] ${className}`}>
      <MurshidStar className="size-[1.25rem]" cutout />
      <span className="text-[1rem] font-medium uppercase leading-none tracking-[0.2em]">Murshid</span>
    </span>
  );
}


/* ───────────────────────── the shell ───────────────────────── */

export function MarketingShell({ children }: { children: ReactNode }) {
  // Same header, footer and type as the home page, so every public page reads as one product.
  const path = usePathname() ?? '';
  return (
    <SiteFrame path={path}>
      <div className="mk">
        <div className="mk-main">{children}</div>
      </div>
    </SiteFrame>
  );
}
