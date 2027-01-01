import { allHolds, occurs } from '@murshid/core/compass';
import { duration } from '../insights/data';
import { dayLabel, student, type Week } from '@/components/judges/week';
import { dates, grouped, schedule } from '../../plan';
export const kinds = ['routine', 'travel', 'classes', 'other', 'focus'] as const;
export type Kind = (typeof kinds)[number];
export type MinuteTotals = Record<Kind, number>;
type Interval = { kind: Kind; start: number; end: number };
const zero = (): MinuteTotals => ({ routine: 0, classes: 0, travel: 0, focus: 0, other: 0 });
// Only one colour per minute. An overlap between imported calendars cannot
// give the impression that a student has more than 24 hours in a day.
export function countIntervals(spans: Interval[]) {
  const minutes = zero();
  const edges = Array.from(new Set(spans.flatMap((s) => [Math.max(0, s.start), Math.min(1440, s.end)]))).sort(
    (a, b) => a - b,
  );
  for (let j = 1; j < edges.length; j++) {
    const start = edges[j - 1],
      end = edges[j];
    if (end <= start || start < 0 || end > 1440) continue;
    let top: Kind | undefined;
    for (const s of spans) {
      if (s.start <= start && s.end >= end && (!top || kinds.indexOf(s.kind) > kinds.indexOf(top)))
        top = s.kind;
    }
    if (top) minutes[top] += end - start;
  }
  return minutes;
}
const sum = (m: MinuteTotals) => kinds.reduce((a, k) => a + m[k], 0);
export function calendarMinutes(week: Week) {
  const { journal } = student(week);
  const holds = allHolds(journal);
  const blocks = grouped(schedule(week));
  const days = dates.map((date) => {
    const spans: Interval[] = holds
      .filter((h) => occurs(h, date))
      .map((h) => {
        const routine = journal.routine?.find((r) => h.id.startsWith('routine:' + r.id + ':'));
        const kind: Kind =
          h.lesson || h.id.startsWith('lesson:')
            ? 'classes'
            : routine?.kind === 'commute'
              ? 'travel'
              : routine && routine.kind !== 'activity'
                ? 'routine'
                : 'other';
        return { kind, start: h.start, end: h.end };
      });
    for (const b of blocks) {
      if (b.date === date) spans.push({ kind: 'focus', start: b.start, end: b.end });
    }
    const minutes = countIntervals(spans);
    return { date, minutes, total: sum(minutes) };
  });
  const totals = zero();
  for (const d of days) for (const k of kinds) totals[k] += d.minutes[k];
  const peak = Math.max(0, ...days.map((d) => d.total));
  const step = [15, 30, 45, 60, 90, 120, 180, 240, 360].find((n) => peak <= n * 5) ?? 360;
  const lines = Math.max(1, Math.ceil(peak / step));
  return {
    days,
    totals,
    total: sum(totals),
    max: lines * step,
    ticks: Array.from({ length: lines + 1 }, (_, i) => i * step),
    peak,
  };
}

export function calendarAnswer(week: Week, ar: boolean, day = -1) {
  const data = calendarMinutes(week),
    selected = data.days[day];
  const value = duration(selected?.total ?? data.total, ar);
  if (selected)
    return ar
      ? 'لديك ' + value + ' في تقويمك يوم ' + dayLabel(selected.date, true) + '.'
      : 'You have ' + value + ' booked on ' + dayLabel(selected.date, false) + '.';
  const opening = ar
    ? 'في تقويمك ' + value + ' هذا الأسبوع.'
    : 'Your calendar has ' + value + ' booked this week.';
  const peak = data.days.filter((row) => row.total === data.peak);
  if (peak.length !== 1) return opening;
  const dayName = dayLabel(peak[0].date, ar);
  return (
    opening + (ar ? ' أكثر الأيام ازدحامًا هو ' + dayName + '.' : ' ' + dayName + ' is your busiest day.')
  );
}
