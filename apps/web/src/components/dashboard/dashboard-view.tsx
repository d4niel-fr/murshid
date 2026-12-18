'use client';

import { DayBrief } from './day-brief';
import { Fragment, type ReactNode } from 'react';
import { useApp, useEndpoint } from '@/components/providers/app-provider';
import { Bento, Page } from '@/components/shared/page';
import { SchoolToday } from '@/components/life/school-today';
import { visibleWidgets, greetingKey, type WidgetId } from '@/lib/bands';
import { dubaiHour } from '@/lib/dates';
import { applyTaskState } from '@/lib/merge';
import type { Dashboard } from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  AcademicsWidget, ApplicationsWidget, AskWidget, BadgesWidget, BriefingWidget, ExtracurricularsWidget, GoalsWidget,
  OpportunitiesWidget, ProfileLinksWidget, RingsWidget, StreakWidget, TodayWidget, UpcomingWidget,
} from './widgets';

/** Column placement: 'main' widgets fill the wide column, 'side' widgets the narrow one (desktop ≥1280). */
const PLACE: Record<WidgetId, 'main' | 'side' | 'full' | 'none'> = {
  greeting: 'none', today: 'main', 'progress-rings': 'side', upcoming: 'side', streaks: 'side', goals: 'side',
  academics: 'main', extracurriculars: 'main', opportunities: 'side', applications: 'side', cv: 'side', 'social-links': 'side',
  'ai-chat-entry': 'main', badges: 'side', 'weekly-briefing': 'main',
};

const PERSONA_WIDGETS = new Set<WidgetId>(['today', 'ai-chat-entry', 'upcoming', 'progress-rings', 'streaks']);

export function DashboardView() {
  const { world, locale, bt, band, user, prefs } = useApp();
  // Live API when available (auto mode), bundled mock otherwise; local ticks/added tasks always layered on top.
  const { data: raw, source } = useEndpoint<Dashboard>(`dashboard:${band}`, (c) => c.getDashboard(), world.dashboard);
  const data: Dashboard = raw === world.dashboard ? raw : { ...raw, today: applyTaskState(raw.today, user) };
  // A persona (e.g. the flagship student) lives in the API: show only the widgets fed by GET /dashboard,
  // not band widgets that would fall back to another student's bundled data.
  const widgets = prefs.persona ? visibleWidgets(band).filter((w) => PERSONA_WIDGETS.has(w)) : visibleWidgets(band);
  const s = data.student;
  const name = locale === 'ar' ? s.nameAr.split(' ')[0] : s.firstName;
  const hello = bt(greetingKey(dubaiHour()), { name });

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
  const ordered = [...widgets].sort((a, b) => (a === 'ai-chat-entry' ? (b === 'today' ? 1 : -1) : b === 'ai-chat-entry' ? (a === 'today' ? -1 : 1) : 0));
  const main = ordered.filter((w) => PLACE[w] === 'main');
  const side = ordered.filter((w) => PLACE[w] === 'side');

  return (
    <Page wide>
      <DayBrief data={data} hello={hello.includes(name) ? hello : `${hello}, ${name}`} ready={source === 'api' || prefs.dataMode === 'mock'} />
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

function Slot({ children, side, w }: { w: WidgetId; side?: boolean; children: ReactNode }) {
  if (!children) return null;
  return <div data-guide={w==='today'?'tasks':undefined} className={cn('col-span-12 grid min-w-0', side && 'md:col-span-6 lg:col-span-12')}>{children}</div>;
}
