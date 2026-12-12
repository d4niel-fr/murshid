'use client';

import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Fragment, useState, type FormEvent, type ReactNode } from 'react';
import { useApp, useEndpoint } from '@/components/providers/app-provider';
import { Bento, Page, RevealTitle } from '@/components/shared/page';
import { SchoolToday } from '@/components/life/school-today';
import { isKidsBand } from '@/components/shell/nav';
import { Arrow, Button } from '@/components/ui/button';
import { visibleWidgets, greetingKey, type WidgetId } from '@/lib/bands';
import { diffDays, dubaiHour, formatDate, relativeDay } from '@/lib/dates';
import { applyTaskState } from '@/lib/merge';
import type { Dashboard } from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  AcademicsWidget, ApplicationsWidget, AskWidget, BadgesWidget, BriefingWidget, ExtracurricularsWidget, GoalsWidget,
  OpportunitiesWidget, ProfileLinksWidget, RingsWidget, StreakWidget, TodayWidget, UpcomingWidget,
} from './widgets';
import { NextStepCard } from './next-step';

/** Column placement: 'main' widgets fill the wide column, 'side' widgets the narrow one (desktop ≥1280). */
const PLACE: Record<WidgetId, 'main' | 'side' | 'full' | 'none'> = {
  greeting: 'none', today: 'main', 'progress-rings': 'side', upcoming: 'side', streaks: 'side', goals: 'side',
  academics: 'main', extracurriculars: 'main', opportunities: 'side', applications: 'side', cv: 'side', 'social-links': 'side',
  'ai-chat-entry': 'main', badges: 'side', 'weekly-briefing': 'main',
};

const PERSONA_WIDGETS = new Set<WidgetId>(['today', 'ai-chat-entry', 'upcoming', 'progress-rings', 'streaks']);

/** Grades 5 to 8: the few cards Home shows under the next step, so the eye has one place to start. No streaks. */
const KIDS_CARDS: Partial<Record<string, WidgetId[]>> = {
  'g5-6': ['today', 'ai-chat-entry', 'badges'],
  'g7-8': ['today', 'ai-chat-entry', 'upcoming', 'goals'],
};

export function DashboardView() {
  const { world, locale, bt, band, user, prefs } = useApp();
  // Live API when available (auto mode), bundled mock otherwise; local ticks/added tasks always layered on top.
  const { data: raw } = useEndpoint<Dashboard>(`dashboard:${band}`, (c) => c.getDashboard(), world.dashboard);
  const data: Dashboard = raw === world.dashboard ? raw : { ...raw, today: applyTaskState(raw.today, user) };
  // A persona (e.g. the flagship student) lives in the API: show only the widgets fed by GET /dashboard,
  // not band widgets that would fall back to another student's bundled data.
  const widgets = prefs.persona ? visibleWidgets(band).filter((w) => PERSONA_WIDGETS.has(w)) : visibleWidgets(band);
  const s = data.student;
  const name = locale === 'ar' ? s.nameAr.split(' ')[0] : s.firstName;
  const hello = bt(greetingKey(dubaiHour()), { name });
  const subtitle = bt('dashboard.subtitle');

  const render = (w: WidgetId): ReactNode => {
    switch (w) {
      case 'today': return <TodayWidget key={w} data={data} />;
      case 'streaks': return <StreakWidget key={w} data={data} />;
      case 'progress-rings': return <RingsWidget key={w} data={data} />;
      case 'upcoming': return <UpcomingWidget key={w} data={data} />;
      case 'academics': return <AcademicsWidget key={w} />;
      case 'extracurriculars': return <ExtracurricularsWidget key={w} />;
      case 'ai-chat-entry': return <AskWidget key={w} />;
      case 'cv': return <ProfileLinksWidget key={w} cv />;
      case 'social-links': return widgets.includes('cv') ? null : <ProfileLinksWidget key={w} />;
      case 'opportunities': return <OpportunitiesWidget key={w} />;
      case 'applications': return <ApplicationsWidget key={w} />;
      case 'goals': return <GoalsWidget key={w} />;
      case 'badges': return <BadgesWidget key={w} />;
      case 'weekly-briefing': return <BriefingWidget key={w} />;
      default: return null;
    }
  };

  // Ask Murshid always sits right under Today so the AI entry is above the fold.
  const sorted = [...widgets].sort((a, b) => (a === 'ai-chat-entry' ? (b === 'today' ? 1 : -1) : b === 'ai-chat-entry' ? (a === 'today' ? -1 : 1) : 0));
  const kids = isKidsBand(band);
  const cap = KIDS_CARDS[band];
  const ordered = cap ? sorted.filter((w) => cap.includes(w)) : sorted;
  const main = ordered.filter((w) => PLACE[w] === 'main');
  const side = ordered.filter((w) => PLACE[w] === 'side');

  return (
    <Page wide>
      {kids
        ? <NextStepCard data={data} hello={hello.includes(name) ? hello : `${hello}, ${name}`} />
        : <DashHero data={data} hello={hello.includes(name) ? hello : `${hello}, ${name}`} subtitle={subtitle !== 'dashboard.subtitle' ? subtitle : data.highlights[0] ?? ''} />}
      {/* Desktop: two columns (8 + 4). iPad: one stacked column of full-width cards, side widgets pair up 6+6. */}
      <Bento className="items-start">
        <div className="col-span-12 grid min-w-0 grid-cols-12 gap-4 lg:col-span-7 xl:col-span-8">
          {main.map((w, i) => (
            <Fragment key={w}>
              <Slot w={w}>{render(w)}</Slot>
              {/* phones and iPad portrait: school today sits near the top, not after every other card */}
              {i === 0 && <SchoolToday className="col-span-12 grid min-w-0 lg:hidden" />}
            </Fragment>
          ))}
        </div>
        <div className="col-span-12 grid min-w-0 grid-cols-12 gap-4 lg:col-span-5 xl:col-span-4">
          <SchoolToday className="col-span-12 hidden min-w-0 lg:grid" />
          {side.map((w) => <Slot key={w} w={w} side>{render(w)}</Slot>)}
        </div>
      </Bento>
    </Page>
  );
}

function Slot({ children, side }: { w: WidgetId; side?: boolean; children: ReactNode }) {
  if (!children) return null;
  return <div className={cn('col-span-12 grid min-w-0', side && 'md:col-span-6 lg:col-span-12')}>{children}</div>;
}

/**
 * Daylight Home, answer-first: the date, the greeting, one place to ask, and three quiet readouts on the paper page.
 * No block of colour: the gold light on the ask field is the one accent.
 */
function DashHero({ data, hello, subtitle }: { data: Dashboard; hello: string; subtitle: string }) {
  const { world, locale, tx } = useApp();
  const router = useRouter();
  const [q, setQ] = useState('');
  const done = data.today.filter((x) => x.done).length;
  const total = data.today.length;
  const next = data.upcoming.find((u) => u.date >= world.today);
  const week = data.upcoming.filter((u) => u.date >= world.today && diffDays(u.date, world.today) <= 7);
  const tests = week.filter((u) => u.type === 'test' || u.type === 'exam').length;
  const suggestion = tx('Plan my week around my tests and training', 'خطّط أسبوعي حول اختباراتي وتدريبي');
  const ask = (e: FormEvent) => {
    e.preventDefault();
    router.push(`/app/chat?q=${encodeURIComponent(q.trim() || suggestion)}`);
  };
  return (
    <section className="relative mb-8 pt-2 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">{formatDate(world.today, locale, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <Button asChild variant="outline" size="sm"><Link href="/app/planner"><CalendarDays />{tx('Planner', 'المخطط')}</Link></Button>
      </div>
      <h1 className="display mt-8 max-w-[18ch] text-[2.5rem] leading-[1.02] sm:mt-10 sm:text-[3.5rem]"><RevealTitle text={hello} /></h1>
      {subtitle && <p className="mt-3 max-w-[56ch] text-[1rem] leading-relaxed text-[var(--text-muted)]">{subtitle}</p>}
      <form onSubmit={ask} role="search" aria-label={tx('Ask Murshid', 'اسأل مرشد')}
        className="mt-7 flex max-w-[44rem] items-center gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1.5 pe-1.5 ps-5 transition-[border-color,box-shadow] duration-150 focus-within:border-[color-mix(in_oklab,var(--border)_40%,var(--text)_40%)] focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--next)_22%,transparent)]">
        <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-[var(--next)]" />
        <label htmlFor="home-ask" className="sr-only">{tx('Ask Murshid', 'اسأل مرشد')}</label>
        <input id="home-ask" value={q} onChange={(e) => setQ(e.target.value)} placeholder={suggestion} autoComplete="off"
          className="h-10 min-w-0 flex-1 bg-transparent text-[1rem] text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]" />
        <Button type="submit" size="md">{tx('Ask', 'اسأل')}<Arrow /></Button>
      </form>
      <dl className="mt-8 grid max-w-[52rem] grid-cols-1 border-y border-[var(--border)] sm:grid-cols-3">
        <Readout label={tx('Today', 'اليوم')}>
          <p className="figure text-[1.75rem]">{done}<span className="text-[var(--text-muted)]">/{total}</span></p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{tx('tasks done', 'مهام منجزة')}</p>
          <div className="mt-3 h-1 max-w-[10rem] overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-[var(--deep)] dark:bg-[var(--brand-light)]" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
        </Readout>
        <Readout label={tx('Next up', 'التالي')}>
          <p className="truncate text-[0.9375rem] font-medium">{next?.title ?? tx('Nothing due', 'لا شيء مستحق')}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{next ? `${formatDate(next.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })} · ${relativeDay(next.date, world.today, locale)}` : ''}</p>
        </Readout>
        <Readout label={tx('Next 7 days', 'الأيام السبعة القادمة')}>
          <p className="figure text-[1.75rem]">{tests}<span className="ms-1.5 text-sm font-normal tracking-normal text-[var(--text-muted)]">{tx(tests === 1 ? 'test' : 'tests', 'اختبارات')}</span></p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{tx(`${week.length} things on the calendar`, `${week.length} مواعيد في التقويم`)}</p>
        </Readout>
      </dl>
    </section>
  );
}

function Readout({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 border-[var(--border)] py-4 sm:px-5 sm:first:ps-0 [&:not(:first-child)]:border-t sm:[&:not(:first-child)]:border-s sm:[&:not(:first-child)]:border-t-0">
      <dt className="mb-2 text-[0.6875rem] font-medium uppercase tracking-[0.2em] text-[var(--text-muted)] rtl:tracking-normal">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
