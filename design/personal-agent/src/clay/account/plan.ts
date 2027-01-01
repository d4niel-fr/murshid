import { arrange, gst, minute, newJournal, plusDay, type Moment } from '@murshid/core/compass';
import {
  isDay,
  legalTitle,
  tidyEvents,
  type CalendarData,
  type Entry,
  type Intent,
} from '../../../../../supabase/functions/personal-planner/calendar';
import type { Localise } from '../../Presence';
export type { Entry, Intent, CalendarData };
export type Draft = {
  rows: Entry[];
  next: Entry[];
  prior?: Entry;
  revision: number;
  kind: 'add' | 'move' | 'remove' | 'study';
};
export type Result = { draft: Draft } | { problem: string } | { chart: true };
const toMinute = (s: string) => (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s) ? minute(s) : NaN);

export function prepare(
  plan: CalendarData,
  edit: Intent,
  l: Localise,
  now: Moment = gst(new Date()),
): Result {
  const { events, revision } = plan;
  if (edit.kind === 'overview') return { chart: true };
  const invalid = {
    problem: l(
      'Please give me the event, day and time. Nothing has changed.',
      'حدّد الموعد واليوم والوقت. لم يتغيّر شيء.',
    ),
  };
  if (!legalTitle(edit.title) || !['add', 'move', 'remove', 'study'].includes(edit.kind)) return invalid;
  const title = edit.title.trim();
  let prior: Entry | undefined;
  if (edit.kind === 'move' || edit.kind === 'remove') {
    const match = events.filter(
      (e) =>
        e.title.toLowerCase() === title.toLowerCase() &&
        (e.date > now.day || (e.date === now.day && e.end > now.minute)),
    );
    if (match.length !== 1)
      return {
        problem: match.length
          ? l(
              'Two or more entries have that name. Open Calendar to choose the right one.',
              'توجد عدة مواعيد بهذا الاسم. حدّد الموعد من التقويم.',
            )
          : l(
              'I couldn’t find that name in your upcoming events. Check the title in Calendar.',
              'لم أجد هذا الاسم بين مواعيدك القادمة. تحقّق من العنوان في التقويم.',
            ),
      };
    prior = match[0];
    if (edit.kind === 'remove')
      return {
        draft: {
          kind: 'remove',
          rows: [prior],
          prior,
          next: events.filter((e) => e.id !== prior!.id),
          revision,
        },
      };
  }
  const { date, minutes } = edit;
  if (!isDay(date) || date < now.day || date > plusDay(now.day, 365))
    return {
      problem: l(
        'Pick a day in the next year, starting today. I use Dubai time.',
        'اختر يومًا من اليوم وحتى سنة قادمة بتوقيت دبي.',
      ),
    };
  const start = toMinute(edit.start),
    end = edit.end === '24:00' ? 1440 : toMinute(edit.end);
  let rows: Entry[];
  if (edit.kind === 'study') {
    if (
      !Number.isInteger(minutes) ||
      minutes < 5 ||
      minutes > 480 ||
      (edit.start && !Number.isFinite(start)) ||
      (edit.end && !Number.isFinite(end))
    )
      return {
        problem: l(
          'How many minutes do you want to study? Choose between 5 and 480.',
          'كم دقيقة تريد للدراسة؟ اختر ما بين ٥ و٤٨٠ دقيقة.',
        ),
      };
    const j = newJournal();
    j.prefs.start = edit.start ? start : 540;
    j.prefs.end = edit.end ? end : 1260;
    j.holds = events.map(({ id, title: label, date, start, end }) => ({
      id,
      label,
      date,
      start,
      end,
      weekly: false,
    }));
    // The requested day is a hard limit, including when the planner can fit an earlier day.
    const task = { id: 'study', title, due: date, by: j.prefs.end, minutes, url: '', subject: '' };
    const slots = arrange(j, [task], { day: date, minute: date === now.day ? now.minute : 0 }).blocks;
    if (slots.some((b) => b.date !== date) || slots.reduce((s, b) => s + b.end - b.at, 0) !== minutes) {
      return {
        problem: l(
          'That day doesn’t have enough room for the full session. Try a shorter session or another day.',
          'لا يتسع هذا اليوم للجلسة كاملة. جرّب مدة أقصر أو يومًا آخر.',
        ),
      };
    }
    rows = slots.map((b, i) => ({
      id: crypto.randomUUID(),
      title: slots.length === 1 ? title : title.slice(0, 64) + ' · ' + (i + 1),
      date,
      start: b.at,
      end: b.end,
      study: true,
    }));
  } else {
    const finish = prior
      ? start + prior.end - prior.start
      : edit.end
        ? end
        : Number.isInteger(minutes) && minutes > 0
          ? start + minutes
          : NaN;
    if (!Number.isInteger(start) || !Number.isInteger(finish) || finish <= start || finish > 1440)
      return invalid;
    if (date === now.day && start < now.minute)
      return {
        problem: l(
          'That start time has passed in Dubai. What later time works?',
          'مضى وقت البداية بتوقيت دبي. ما الوقت المناسب لاحقًا؟',
        ),
      };
    rows = [
      {
        id: prior?.id ?? crypto.randomUUID(),
        title: prior?.title ?? title,
        date,
        start,
        end: finish,
        study: prior?.study ?? false,
      },
    ];
  }
  const kept = events.filter((e) => e.id !== prior?.id);
  if (kept.length + rows.length > 150)
    return {
      problem: l(
        'Your calendar holds 150 items. Remove an older event to make space.',
        'يتسع التقويم لـ١٥٠ موعدًا. احذف موعدًا قديمًا لإتاحة مساحة.',
      ),
    };
  const next = tidyEvents([...kept, ...rows]);
  if (!next)
    return {
      problem: l(
        'That overlaps another event. I kept your calendar as it was. Try a different time.',
        'يتعارض هذا مع موعد آخر. لم أغيّر تقويمك. جرّب وقتًا آخر.',
      ),
    };
  return { draft: { rows, prior, next, revision, kind: edit.kind } };
}
export function weekTotals(events: Entry[], day: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = plusDay(day, i);
    const minutes = events.filter((e) => e.date === date).reduce((sum, e) => sum + e.end - e.start, 0);
    return { date, minutes };
  });
}
export function dateText(day: string, ar: boolean, short = false) {
  return new Intl.DateTimeFormat(ar ? 'ar-AE' : 'en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    ...(!short && { day: 'numeric', month: 'short', year: 'numeric' }),
  }).format(new Date(day + 'T12:00:00Z'));
}
