import { useEffect, useMemo, useState } from 'react';
import { dayLabel, now, type Week } from '@/components/judges/week';
import { accept, dates, formatDay, time, range, titleFor, upcoming, type Offer } from '../plan';
import { insightData } from './insights/data';
import { ArrowUpRight, ChevronRight, LockKeyhole, X } from './glyphs';
import { ClayIcon } from './icons';
import type { Locale } from './places';
import './day-margin.css';

type DayProps = Locale & {
  week: Week;
  offer?: Offer;
  openDay: (day: string) => void;
  review: () => void;
  collapse: () => void;
  expand: (day: number) => void;
};
function freeTime(minutes: number, ar: boolean) {
  const hours = Math.floor(minutes / 60),
    rest = minutes % 60;
  return [hours ? hours + (ar ? ' س' : ' hr') : '', rest ? rest + (ar ? ' د' : ' min') : '']
    .filter(Boolean)
    .join(' ');
}
export function DayMargin({ week, offer, ar, l, openDay, review, collapse, expand }: DayProps) {
  const [day, pick] = useState(offer?.primary.date ?? now.day);
  useEffect(() => {
    if (offer && dates.includes(offer.primary.date)) pick(offer.primary.date);
  }, [offer]);
  const staged = useMemo(() => (offer ? accept(week, offer) : week), [week, offer]);
  const projected = week !== staged;
  const facts = useMemo(() => insightData(staged), [staged]);
  const index = Math.max(0, dates.indexOf(day)),
    isToday = day === now.day;
  const events = upcoming(staged, day);
  const dt = dayLabel(day, ar) + ' · ' + formatDay(day, ar);
  const free = facts.days[index].free;
  const hasChange = (date: string) => projected && !!offer?.changes.some((item) => item.date === date);
  const expanded = dayLabel(day, ar);
  return (
    <aside className="day-margin" aria-label={l('Schedule preview', 'معاينة الجدول')}>
      <div className="margin-top">
        <h2>{l('Your week', 'أسبوعك')}</h2>
        <button
          title={l('Hide schedule', 'إخفاء الجدول')}
          aria-label={l('Hide schedule', 'إخفاء الجدول')}
          onClick={collapse}
        >
          <X size={18} />
        </button>
      </div>
      <div className="margin-dates" role="group" aria-label={l('Choose a day', 'اختر اليوم')}>
        {dates.map((date, i) => {
          const name = dayLabel(date, ar);
          return (
            <button
              key={date}
              aria-pressed={date === day}
              aria-label={name + ' ' + formatDay(date, ar)}
              onClick={() => pick(date)}
            >
              <span>{ar ? ['ن', 'ث', 'ر', 'خ', 'ج', 'س', 'ح'][i] : name.slice(0, 1)}</span>
              <b data-dot={hasChange(date) ? 'plan' : facts.days[i].study ? 'saved' : undefined}>
                {Number(date.slice(-2))}
              </b>
            </button>
          );
        })}
      </div>
      <div className="margin-details" key={day}>
        <p className="margin-day">
          {isToday ? l('Today', 'اليوم') : expanded}
          <span>{formatDay(day, ar)}</span>
        </p>
        {isToday && (
          <div className="margin-clock">
            <bdi dir="ltr">{time(now.minute, ar)}</bdi>
            <i aria-hidden="true" />
            {l('Dubai', 'دبي')}
          </div>
        )}
        <div className="margin-list">
          {events.map((event, j) => {
            const proposed =
              hasChange(day) &&
              offer?.changes.some(
                (g) => !g.removed && g.date === day && g.start === event.start && g.title === event.title,
              );
            return (
              <button
                className="margin-item"
                data-kind={
                  proposed ? 'plan' : event.task ? 'study' : event.source === 'class' ? 'class' : 'fixed'
                }
                key={event.start + '-' + j}
                onClick={() => (proposed ? review() : openDay(day))}
              >
                <i aria-hidden="true" />
                <span>
                  <strong dir="auto">{titleFor(event.title, ar)}</strong>
                  <bdi dir="ltr">{range(event.start, event.end, ar)}</bdi>
                  {proposed && <em>{l('Proposed', 'مقترح')}</em>}
                </span>
                {proposed ? (
                  <ChevronRight size={16} className="next" />
                ) : event.source ? (
                  <LockKeyhole size={15} />
                ) : null}
              </button>
            );
          })}
          {!events.length && (
            <div className="margin-none">
              <ClayIcon name="today" size={48} />
              {l('Nothing on your calendar.', 'لا مواعيد في تقويمك.')}
            </div>
          )}
        </div>
        <button
          className="margin-link"
          aria-label={l('Open calendar for ', 'افتح تقويم ') + dt}
          onClick={() => openDay(day)}
        >
          {l('Open calendar', 'افتح التقويم')}
          <ArrowUpRight size={16} className="next" />
        </button>
      </div>
      <button className="margin-insight" onClick={() => expand(index)}>
        <ClayIcon name="insights" size={42} />
        <span>
          <b>{free ? freeTime(free, ar) + l(' free', ' متاح') : l('Study hours are full', 'لا وقت متاح')}</b>
          <small>
            {hasChange(day) ? l('With this plan', 'مع هذه الخطة') : l('In study hours', 'خلال ساعات الدراسة')}
          </small>
        </span>
        <ChevronRight className="next" size={17} />
      </button>
    </aside>
  );
}
