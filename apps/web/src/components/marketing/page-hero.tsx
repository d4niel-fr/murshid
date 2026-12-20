'use client';

import type { ReactNode } from 'react';
import { Eyebrow } from './chrome';
import { Lines } from './motion';

/** The opening block of every inner page, in the home page's style: a rounded green panel with the title and intro. */
export function PageHero({ eyebrow, lines, intro, aside }: { eyebrow: string; lines: string[]; intro: ReactNode; aside?: ReactNode }) {
  return (
    <section className="frameHero">
      <div className="frameHeroTitle">
        <Eyebrow tone="light">{eyebrow}</Eyebrow>
        <h1>{lines.join(' ')}</h1>
      </div>
      {/* the intro is part of the first view, so it shows at once rather than fading in */}
      <div className="frameHeroIntro">
        <div>{intro}</div>
        {aside && <div className="frameHeroAside">{aside}</div>}
      </div>
    </section>
  );
}

/** A section heading in the house style: eyebrow, stacked title, optional note opposite. */
export function SectionHead({ eyebrow, lines, note, tone = 'light' }: { eyebrow: string; lines: string[]; note?: ReactNode; tone?: 'light' | 'dark' }) {
  return (
    <div className="relative flex flex-col gap-[1.5rem] sm:flex-row sm:items-end sm:justify-between">
      <i className="perch perch--mk-head" data-perch data-size="42" data-size-m="36" data-mood={tone === 'dark' ? 'listening' : 'thinking'} data-look="down" />
      <div>
        <Eyebrow tone={tone === 'dark' ? 'light' : 'dark'}>{eyebrow}</Eyebrow>
        <h2 className="mk-h2 mt-[1rem] text-[3rem]"><Lines lines={lines} /></h2>
      </div>
      {note && <div className={`max-w-[26rem] text-[0.875rem] leading-relaxed sm:text-right ${tone === 'dark' ? 'text-white/65' : 'text-[var(--text-muted)]'}`}>{note}</div>}
    </div>
  );
}
