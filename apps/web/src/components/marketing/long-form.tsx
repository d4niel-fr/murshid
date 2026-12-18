'use client';

import type { ReactNode } from 'react';
import Landing from '@/components/classroom/Landing';

export interface Section { id: string; title: string; body: ReactNode }

/** Long-form page (privacy, security) in the site's current layout: header, title, intro, sections, footer. */
export function LongForm({ eyebrow, lines, intro, sections, after, path }: { eyebrow: string; lines: string[]; intro: ReactNode; sections: Section[]; after?: ReactNode; path: string }) {
  return <Landing path={path} doc={{ eyebrow, title: lines.join(' '), intro, sections, after }} />;
}
