import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { calendarPrefix } from '../../lib/calendar-session';
import { CalendarDays, BookOpen, ChevronRight, Bell } from 'lucide-react';
import {
  clock,
  occurs,
  plusDay,
  type PlannerSource,
  type ProtectedTime,
  type Student,
  type Slot,
  type Work,
} from '@murshid/core/compass';
import { dayName, nextDeadlineReminder, remaining } from './day';
import { useDesk } from './workspace-kit';
import {
  buildDraft,
  fetchLink,
  readFile,
  refreshInterval,
  sourceDiff,
  type DraftSource,
} from './calendar-sources';

const CalendarSheet = dynamic(() => import('./CalendarSheet'));

export function CalendarAccess({ v, summary = false }: { v: Student; summary?: boolean }) {
  const { l, open } = useDesk();
  const count = (v.journal.sources?.length ?? 0) + Number(!!v.journal.school?.length);
  return (
    <button onClick={() => open('calendars')} className={summary ? 'calendar-access' : ''}>
      <CalendarDays />
      {l('Calendars', 'التقاويم')}
      {count > 0 ? ' · ' + count : ''}
      {summary && <ChevronRight />}
    </button>
  );
}

export function upcomingClasses(holds: ProtectedTime[], v: Student) {
  const lessons = holds.filter((h) => h.lesson);
  if (!lessons.length) return [];
  for (let i = 0; i <= 14; i++) {
    const date = plusDay(v.now.day, i);
    const list = lessons
      .filter((h) => occurs(h, date) && (i > 0 || h.end > v.now.minute))
      .sort((a, b) => a.start - b.start);
    if (list.length) return list.map((h) => ({ ...h, date }));
  }
  return [];
}

export function DayReminder({
  v,
  holds,
  sessions,
  review,
}: {
  v: Student;
  holds: ProtectedTime[];
  sessions: Slot[];
  review: (task: Work) => void;
}) {
  const { l, ar, go, showDay, focus } = useDesk();
  const upcoming = upcomingClasses(holds, v);
  const next = upcoming[0];
  const current = next && next.date === v.now.day && next.start <= v.now.minute;
  const soon = nextDeadlineReminder(v);
  const block = soon && sessions.find((b) => b.task.id === soon.id);
  if (focus.active || (!next && !soon)) return null;
  return (
    <section className="paper calendar-reminders" aria-label={l('Reminders', 'تذكيرات')}>
      {soon && (
        <button onClick={() => review(soon)}>
          <Bell />
          <span>
            <small>
              {l('Due soon', 'التسليم قريب')} · {clock(soon.by)}
            </small>
            <strong>{soon.title}</strong>
            <small>
              {remaining(v, soon)}
              {l(' min left · ', ' د متبقية · ')}
              {block ? l('Start at ', 'ابدأ الساعة ') + clock(block.at) : l('Review work', 'راجع المهمة')}
            </small>
          </span>
          <ChevronRight />
        </button>
      )}
      {next && (
        <button
          onClick={() => {
            showDay(next.date);
            go('week');
          }}
        >
          <BookOpen />
          <span>
            <small>
              {current ? l('In class', 'حصة الآن') : l('Next class', 'الحصة القادمة')} ·{' '}
              {dayName(next.date, v.now.day, ar)}
            </small>
            <strong>
              <bdi>{next.label}</bdi> ·{' '}
              <bdi dir="ltr">
                {clock(next.start)}–{clock(next.end)}
              </bdi>
            </strong>
          </span>
          <ChevronRight />
        </button>
      )}
    </section>
  );
}

export type Check = {
  version: string;
  at: number;
  checking?: boolean;
  pending?: DraftSource;
  failed?: boolean;
};
type Link = { url: string; automatic: boolean };
export type CalendarChecks = {
  results: Record<string, Check>;
  read: (id: string) => Link | undefined;
  check: (source: PlannerSource) => Promise<DraftSource | undefined>;
  remember: (d: DraftSource) => boolean;
  pause: (id: string) => void;
};

// A subscription address can grant access to a private calendar. Keep it in
// this tab only, scoped to the current student. Neither export nor sync the URL.
function useChecks(v: Student): CalendarChecks {
  const { demo } = useDesk();
  const prefix = calendarPrefix(demo) + v.actor.id + ':';
  const [results, set] = useState<Record<string, Check>>({});
  const read = useCallback(
    (id: string): Link | undefined => {
      try {
        return JSON.parse(sessionStorage.getItem(prefix + id) ?? 'null') ?? undefined;
      } catch {
        return;
      }
    },
    [prefix],
  );
  const checking = useRef(new Set<string>());
  const check = useCallback(
    async (source: PlannerSource) => {
      const { id, version } = source;
      const link = read(id);
      if (!link || checking.current.has(id)) return;
      checking.current.add(id);
      const mark = (info: Partial<Check>) =>
        set((old) => ({ ...old, [id]: { version, at: Date.now(), ...info } }));
      mark({ checking: true });
      try {
        const text = await fetchLink(link.url);
        const rows = await readFile(text, {
          day: v.now.day,
          mode: source.mode,
          allDay: source.allDay,
          showNames: source.showNames,
        });
        const draft = buildDraft(source, rows, source, link.url, link.automatic);
        if (read(id)?.url !== link.url) return;
        const changed = sourceDiff(source, draft.action.value, v.now.day).total > 0;
        mark({ pending: changed ? draft : undefined });
        return changed ? draft : undefined;
      } catch {
        if (read(id)?.url === link.url) mark({ failed: true });
      } finally {
        checking.current.delete(id);
      }
    },
    [read, v.now.day],
  );

  useEffect(() => {
    let active = true;
    async function tick() {
      if (document.hidden) return;
      for (const s of v.journal.sources ?? []) {
        if (!active) return;
        if (!s.linked || !read(s.id)?.automatic) continue;
        const result = results[s.id];
        if (result?.version === s.version && (result.pending || Date.now() - result.at < refreshInterval))
          continue;
        await check(s);
      }
    }
    void tick();
    const timer = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [v.journal.sources, results, read, check]);
  const pause = (id: string) => {
    try {
      sessionStorage.removeItem(prefix + id);
    } catch {}
    set((old) => {
      const next = { ...old };
      delete next[id];
      return next;
    });
  };
  const remember = ({ action, link, automatic }: DraftSource) => {
    pause(action.id);
    if (!action.value || !link) return true;
    try {
      sessionStorage.setItem(prefix + action.id, JSON.stringify({ url: link, automatic: !!automatic }));
      set((old) => ({ ...old, [action.id]: { version: action.value!.version, at: Date.now() } }));
      return true;
    } catch {
      return false;
    }
  };
  return { results, read, check, pause, remember };
}

export function CalendarCenter({ v }: { v: Student }) {
  const { dialog, open, l } = useDesk();
  const checks = useChecks(v);
  const update = v.journal.sources?.find((s) => {
    const result = checks.results[s.id];
    return (result?.version === s.version && (result.pending || result.failed)) || s.through < v.now.day;
  });
  return (
    <>
      {update && dialog !== 'calendars' && (
        <button className="calendar-update" onClick={() => open('calendars')}>
          <CalendarDays />
          <span>
            {update.name} ·{' '}
            {checks.results[update.id]?.pending
              ? l('Review changes', 'راجع التغييرات')
              : l('Refresh needed · previous times kept', 'يلزم التحديث · احتفظنا بالمواعيد السابقة')}
          </span>
          <ChevronRight />
        </button>
      )}
      {dialog === 'calendars' && <CalendarSheet v={v} checks={checks} />}
    </>
  );
}
