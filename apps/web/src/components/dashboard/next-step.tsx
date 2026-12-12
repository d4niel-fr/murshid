'use client';

import Link from 'next/link';
import { MyMascot } from '@/components/mascot/my-mascot';
import { useApp } from '@/components/providers/app-provider';
import { Arrow, Button } from '@/components/ui/button';
import { nextStep, weekTrail } from '@/lib/next-step';
import type { Dashboard } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * Grades 5 to 8 open Home on this: the companion greets them, one next step in gold, and the school week
 * drawn as a path of five points with today's point lit. It replaces the navy hero for these bands.
 */
export function NextStepCard({ data, hello }: { data: Dashboard; hello: string }) {
  const { world, locale, tx } = useApp();
  const step = nextStep(data, world.today, locale, tx);
  const trail = weekTrail(world.today);
  const done = data.today.filter((t) => t.done).length;
  const days = locale === 'ar' ? ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  return (
    <section aria-labelledby="next-step-title" className="mb-4 grid gap-5 rounded-[var(--radius-band)] bg-[var(--surface)] p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:p-7">
      <div className="flex items-center gap-4 sm:block">
        <MyMascot size={104} mood="happy" grounded={false} />
        <h1 className="text-[1.5rem] font-semibold leading-tight sm:hidden">{hello}</h1>
      </div>
      <div className="min-w-0">
        <h1 className="hidden text-[1.75rem] font-semibold leading-tight sm:block">{hello}</h1>
        <div className="mt-4 rounded-[var(--radius-lg)] border-s-[6px] border-[var(--next)] bg-[var(--bg)] p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--next-text)] rtl:tracking-normal">{step.clear ? tx('Next idea', 'فكرة تالية') : tx('Your next step', 'خطوتك التالية')}</p>
          <p id="next-step-title" className="mt-1.5 text-[1.25rem] font-semibold leading-snug">{step.title}</p>
          {step.reason && <p className="mt-1 text-[0.9375rem] text-muted-foreground">{step.reason}</p>}
          <Button asChild className="mt-4"><Link href={step.href}>{step.cta}<Arrow /></Link></Button>
        </div>
        <div className="mt-5">
          <ol aria-label={tx('Your school week', 'أسبوعك الدراسي')} className="relative flex items-center justify-between">
            <span aria-hidden className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-[var(--border)]" />
            {trail.map((s, i) => (
              <li key={days[i]} className="relative flex flex-col items-center gap-1.5">
                <span aria-hidden className={cn('block rounded-full ring-4 ring-[var(--surface)]',
                  s === 'today' ? 'size-5 bg-[var(--next)]' : s === 'walked' ? 'size-3.5 bg-[var(--accent)]' : 'size-3.5 border-2 border-[var(--border)] bg-[var(--surface)]')} />
                <span className={cn('text-[0.6875rem] font-medium', s === 'today' ? 'text-foreground' : 'text-muted-foreground')}>
                  {days[i]}<span className="sr-only">{s === 'today' ? tx(', today', '، اليوم') : s === 'walked' ? tx(', done', '، مضى') : ''}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted-foreground">{tx(`${done} of ${data.today.length} things done today`, `أنجزت ${done} من ${data.today.length} اليوم`)}</p>
        </div>
      </div>
    </section>
  );
}
