import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ArrowUpRight, Timer } from 'lucide-react';
import { allHolds, clock, occurs, plusDay } from '@murshid/core/compass';
import { addReport, dayLabel, editedWeek, now, student, type Week } from './week';
import type { Draft } from './interpret';
import type { Localise } from '../agent/Studio';
import { changedSessions } from '../manager/proposals';

const dates = Array.from({ length: 7 }, (_, i) => plusDay(now.day, i));

export function Agenda({
  week,
  draft,
  openCalendar,
  minutes,
  ar,
  l,
}: {
  week: Week;
  draft?: Draft;
  openCalendar: () => void;
  minutes: number;
  ar: boolean;
  l: Localise;
}) {
  const [date, select] = useState(now.day);
  const rail = useRef<HTMLElement>(null);
  const previousDay = useRef(now.day);
  const pendingWeek = useRef<Week | undefined>(undefined);
  const [expanded, toggle] = useState(false);
  useEffect(() => {
    if (draft?.date) {
      if (!pendingWeek.current) previousDay.current = date;
      pendingWeek.current = draft.week;
      select(draft.date);
    } else if (pendingWeek.current) {
      if (pendingWeek.current !== week) select(previousDay.current);
      pendingWeek.current = undefined;
    }
  }, [draft, week]);
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const highlight = draft?.date === date ? el.querySelector<HTMLElement>('li[data-proposed=true]') : null;
    const top =
      highlight && highlight.offsetTop > el.clientHeight - 100 ? Math.max(0, highlight.offsetTop - 190) : 0;
    el.scrollTo({
      top,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }, [date, draft]);
  const planWeek = draft?.week ?? week;
  const shown = draft ? planWeek : addReport(planWeek, minutes);
  const view = student(shown);
  const blocks = editedWeek(shown).blocks;
  const changed = changedSessions(editedWeek(week).blocks, blocks).added;
  const focus = blocks.filter((x) => x.date === date);
  const total = focus.reduce((n, b) => n + b.end - b.at, 0);
  const original = student(week).journal.holds;
  const items = [
    ...allHolds(view.journal)
      .filter((h) => occurs(h, date) && (date !== now.day || h.end > now.minute))
      .map((h) => ({
        title: ar
          ? ((
              {
                'Family time': 'وقت العائلة',
                Breakfast: 'الفطور',
                Lunch: 'الغداء',
                Dinner: 'العشاء',
                'School bus': 'حافلة المدرسة',
                '10B · Physics': 'الفيزياء 10B',
              } as Record<string, string>
            )[h.label] ?? h.label)
          : h.label,
        start: h.start,
        end: h.end,
        study: false,
        proposed:
          !!draft &&
          !original.some(
            (old) => old.id === h.id && old.start === h.start && old.date === h.date && old.end === h.end,
          ) &&
          view.journal.holds.some((event) => event.id === h.id),
      })),
    ...blocks
      .filter((b) => b.date === date)
      .map((b) => {
        const group = blocks.filter((x) => x.task.id === b.task.id);
        return {
          title:
            (ar && b.task.id === 'lab' ? 'تقرير الفيزياء' : b.task.title) +
            (group.length > 1 ? ' · ' + l('Session ', 'جلسة ') + (group.indexOf(b) + 1) : ''),
          start: b.at,
          end: b.end,
          study: true,
          proposed: changed.includes(b),
        };
      }),
  ].sort((a, b) => a.start - b.start);
  const format = (d: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(ar ? 'ar-AE' : 'en-GB', { ...options, timeZone: 'UTC' }).format(new Date(d));
  return (
    <aside
      ref={rail}
      aria-label={l('Week at a glance', 'نظرة على الأسبوع')}
      className="mj-agenda"
      data-open={expanded}
    >
      <button className="mj-disclosure" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
        <CalendarDays size={17} />
        {l('View my week', 'عرض أسبوعي')}
        <ChevronDown size={16} />
      </button>
      <div className="mj-schedule">
        <div className="mj-side-head">
          <h2>
            {dayLabel(date, ar)}
            {ar ? '، ' : ', '}
            {format(date, { day: 'numeric', month: 'short' })}
          </h2>
          <button
            title={l('Open calendar', 'عرض التقويم')}
            aria-label={l('Open calendar', 'عرض التقويم')}
            onClick={openCalendar}
          >
            <ArrowUpRight size={18} />
          </button>
        </div>
        <div className="mj-week">
          {dates.map((d) => (
            <button key={d} aria-label={dayLabel(d, ar)} aria-pressed={date === d} onClick={() => select(d)}>
              {ar ? dayLabel(d, ar).replace(/^ال/, '') : dayLabel(d, false).slice(0, 3)}
              <span>{format(d, { day: 'numeric' })}</span>
            </button>
          ))}
        </div>
        <div className="mj-focus" key={date + '-' + total}>
          <div>
            <Timer size={16} />
            {l('Focus time', 'وقت التركيز')}
          </div>
          <b>
            {total >= 60 ? Math.floor(total / 60) + l('h ', 'س ') : ''}
            {total % 60 || !total ? (total % 60) + l('m', 'د') : ''}
          </b>
          <svg viewBox="0 0 130 43" preserveAspectRatio="none" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => {
              const start = 900 + i * 15;
              const overlap = focus.reduce(
                (s, b) => s + Math.max(0, Math.min(b.end, start + 15) - Math.max(start, b.at)),
                0,
              );
              const h = overlap ? 8 + overlap * 2 : 4;
              return (
                <rect
                  key={i}
                  style={{ animationDelay: i * 22 + 'ms' }}
                  x={i * 5.4}
                  y={42 - h}
                  width={3.6}
                  height={h}
                  rx={1.8}
                  fill={overlap ? 'var(--ma-key)' : 'var(--ma-deep)'}
                />
              );
            })}
          </svg>
          <small dir="ltr">15:00 – 21:00</small>
        </div>
        <h3>
          {date === now.day ? l('Today’s plan', 'خطة اليوم') : l('Day plan', 'خطة اليوم')}
          {items.some((x) => x.proposed) && <small>{l('Preview', 'معاينة')}</small>}
        </h3>
        <ol>
          {items.map((item, i) => (
            <li
              key={date + item.title + item.start + i}
              style={{ animationDelay: i * 68 + 'ms' }}
              data-study={item.study}
              data-proposed={item.proposed}
            >
              <b dir="auto">{item.title}</b>
              <span dir="ltr">
                {clock(item.start)} – {clock(item.end)}
              </span>
            </li>
          ))}
        </ol>
        {!items.length && <p>{l('No plans for this day.', 'لا مواعيد لهذا اليوم.')}</p>}
      </div>
    </aside>
  );
}
