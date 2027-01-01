import { allHolds, endOn, occurs, pastDue } from '@murshid/core/compass';
import { dayLabel, editedWeek, student, type Week } from '@/components/judges/week';
import { unsafeResponse } from '@/lib/student-safety';
import { accept, dates, hasDeadline, time, titleFor, type Offer } from '../../plan';
import type { InsightMetric, InsightSpec } from './spec';

export type InsightPart = { start: number; end: number } & (
  | { kind: 'study'; task: number }
  | { kind: 'busy' | 'break' | 'free' }
);
export type InsightDay = {
  date: string;
  start: number;
  end: number;
  parts: InsightPart[];
  study: number;
  free: number;
};
export type InsightTask = {
  title: string;
  minutes: number[];
  remaining: number;
  missing: number;
  due?: { day: number; by: number; overdue: boolean };
};
export type InsightData = { days: InsightDay[]; tasks: InsightTask[] };

// Only return values needed for the student's own chart. Calendar events are
// occupied intervals without names. No journal, source URL or class records.
export function insightData(week: Week): InsightData {
  const { journal, now } = student(week);
  const { blocks, windows, open, conflicts } = editedWeek(week);
  const holds = allHolds(journal);
  const planned = new Set(blocks.filter((b) => dates.includes(b.date)).map((b) => b.task));
  const visible = open.filter(
    (job) => planned.has(job) || (dates.includes(job.due) && hasDeadline(week, job.id)),
  );
  const tasks = visible.map((job): InsightTask => {
    const day = dates.indexOf(job.due);
    return {
      title: unsafeResponse(job.title) ? '' : job.title,
      minutes: dates.map(() => 0),
      remaining: Math.max(0, job.minutes - (journal.progress[job.id] ?? 0)),
      missing: conflicts.find((c) => c.task === job)?.minutes ?? 0,
      ...(day >= 0 &&
        hasDeadline(week, job.id) && {
          due: { day, by: job.by, overdue: pastDue(job, now) },
        }),
    };
  });
  const positions = new Map(visible.map((job, i) => [job, i]));
  const days = dates.map((date, day): InsightDay => {
    const end = endOn(journal, date);
    const start = Math.min(end, Math.max(journal.prefs.start, day ? 0 : Math.ceil(now.minute / 5) * 5));
    const spans: InsightPart[] = [];
    for (const b of blocks) {
      if (b.date !== date) continue;
      const task = positions.get(b.task)!;
      tasks[task].minutes[day] += b.end - b.at;
      spans.push({ kind: 'study', task, start: b.at, end: b.end });
    }
    // Reuse the scheduler's remaining gaps. They already account for breaks
    // before a delayed session, after each focus block and protected time.
    for (const gap of windows[day].gaps) {
      if (gap.end > gap.at) spans.push({ kind: 'free', start: gap.at, end: gap.end });
    }
    for (const h of holds) {
      if (h.end > start && h.start < end && occurs(h, date))
        spans.push({ kind: 'busy', start: h.start, end: h.end });
    }

    const parts: InsightPart[] = [];
    let cursor = start;
    for (const span of spans.sort((a, b) => a.start - b.start)) {
      // Union overlapping holds and clip them to this day's actual window.
      const from = Math.max(cursor, span.start);
      const until = Math.min(end, span.end);
      if (until <= from) continue;
      if (from > cursor) parts.push({ kind: 'break', start: cursor, end: from });
      const last = parts.at(-1);
      if (last?.kind === 'busy' && span.kind === 'busy') last.end = until;
      else parts.push({ ...span, start: from, end: until });
      cursor = until;
    }
    if (cursor < end) parts.push({ kind: 'break', start: cursor, end });
    const total = (kind: InsightMetric) =>
      parts.reduce((sum, part) => sum + (part.kind === kind ? part.end - part.start : 0), 0);
    return { date, start, end, parts, study: total('study'), free: total('free') };
  });
  return { days, tasks };
}

export function insightViews(week: Week, offer?: Offer) {
  // accept is the existing pure revision/fit check. It returns a candidate
  // value only. No state setter or calendar write is involved in this view.
  const next = offer ? accept(week, offer) : week;
  return { saved: insightData(week), proposed: next === week ? undefined : insightData(next) };
}

export const insightDay = (spec: InsightSpec) =>
  spec.kind === 'timeline' ? Math.max(0, spec.day) : spec.day;
export const minutesFor = (task: InsightTask, day: number) =>
  day < 0 ? task.minutes.reduce((sum, n) => sum + n, 0) : task.minutes[day];
export const taskRows = (data: InsightData, spec: InsightSpec) => {
  if (spec.kind === 'deadlines')
    return data.tasks.filter((task) => task.due && (spec.day < 0 || task.due.day === spec.day));
  return data.tasks
    .filter((task) => minutesFor(task, spec.day) > 0)
    .sort((a, b) => minutesFor(b, spec.day) - minutesFor(a, spec.day));
};
export function insightValue(data: InsightData, spec: InsightSpec): number {
  if (spec.kind === 'deadlines') return taskRows(data, spec).length;
  const idx = insightDay(spec);
  if (idx >= 0) return data.days[idx][spec.metric];
  return data.days.reduce((total, day) => total + day[spec.metric], 0);
}

// An unapproved report may be the only work in a new week. Open its
// explicitly labelled preview only if it contributes to the requested view.
export function previewFirst(saved: InsightData, proposed: InsightData | undefined, spec: InsightSpec) {
  return !saved.tasks.length && !!proposed && insightValue(proposed, { ...spec, metric: 'study' }) > 0;
}

export const localNumber = (n: number, ar: boolean) =>
  ar ? String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]) : String(n);
export function duration(minutes: number, ar: boolean) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [
    hours ? localNumber(hours, ar) + (ar ? ' س' : ' h') : '',
    rest || !hours ? localNumber(rest, ar) + (ar ? ' د' : ' min') : '',
  ]
    .filter(Boolean)
    .join(' ');
}

// Use full units in conversation, including the Arabic dual and plurals.
function spokenDuration(minutes: number, ar: boolean) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const unit = (n: number, unit: 'hour' | 'minute') =>
    new Intl.NumberFormat(ar ? 'ar-u-nu-arab' : 'en', {
      style: 'unit',
      unit,
      unitDisplay: 'long',
    }).format(n);
  return [hours ? unit(hours, 'hour') : '', rest || !hours ? unit(rest, 'minute') : '']
    .filter(Boolean)
    .join(ar ? ' و' : ' ');
}
export const atTime = (minute: number, ar: boolean) =>
  time(minute, ar).replace(/\d/g, (d) => localNumber(Number(d), ar));
export const taskName = (task: InsightTask, ar: boolean) => {
  const title = titleFor(task.title, ar);
  return typeof title === 'string' && title.trim() ? title : ar ? 'مهمة دراسية' : 'Study task';
};

function dateText(day: number, ar: boolean) {
  return day < 0 ? (ar ? 'هذا الأسبوع' : 'this week') : (ar ? 'يوم ' : 'on ') + dayLabel(dates[day], ar);
}

export function insightAnswer(week: Week, spec: InsightSpec, ar: boolean, offer?: Offer) {
  const { saved, proposed } = insightViews(week, offer);
  const day = insightDay(spec);
  const when = dateText(day, ar);
  const value = insightValue(saved, spec);
  const next = proposed && insightValue(proposed, spec);
  if (spec.kind === 'deadlines') {
    const due = taskRows(saved, spec)[0]?.due;
    const draft = proposed && taskRows(proposed, spec)[0]?.due;
    const date = (d: NonNullable<InsightTask['due']>) =>
      dayLabel(dates[d.day], ar) + (ar ? ' الساعة ' : ' at ') + atTime(d.by, ar);
    const first = due
      ? due.overdue
        ? ar
          ? 'فات موعد تسليم في خطتك يوم ' + date(due) + '.'
          : 'A task on your plan was due ' + date(due) + '.'
        : ar
          ? 'أقرب موعد تسليم في خطتك يوم ' + date(due) + '.'
          : 'Your first saved deadline is ' + date(due) + '.'
      : ar
        ? 'لا توجد مواعيد تسليم محفوظة ' + when + '.'
        : 'You have no saved deadlines ' + when + '.';
    if (draft && (!due || draft.day !== due.day || draft.by !== due.by))
      return (
        first +
        (ar ? ' مع المقترح، سيكون أول تسليم يوم ' : ' With the proposal, the first would be ') +
        date(draft) +
        '.'
      );
    return first;
  }

  const amount = spokenDuration(value, ar);
  const open = spec.metric === 'free';
  let answer = open
    ? value
      ? ar
        ? 'لديك ' + amount + ' ضمن ساعات الدراسة ' + when + ' دون حجوزات.'
        : 'You have ' + amount + ' open during study hours ' + when + '.'
      : ar
        ? 'لا يوجد وقت متاح ضمن ساعات الدراسة ' + when + '.'
        : 'There’s no open time during study hours ' + when + '.'
    : value
      ? ar
        ? 'خصصت في خطتك ' + amount + ' للدراسة ' + when + '.'
        : 'You have ' + amount + ' of study scheduled ' + when + '.'
      : ar
        ? 'لا توجد جلسات دراسة محفوظة ' + when + '.'
        : 'You have no study scheduled ' + when + '.';
  if (open && spec.kind === 'week' && day < 0 && value) {
    const max = Math.max(...saved.days.map((d) => d.free));
    const names = saved.days.filter((d) => d.free === max).map((d) => dayLabel(d.date, ar));
    const each = spokenDuration(max, ar);
    if (names.length === saved.days.length) {
      answer = ar
        ? 'لديك ' + each + ' متاحة كل يوم ضمن ساعات الدراسة، بمجموع ' + amount + ' هذا الأسبوع.'
        : 'Every day has ' + each + ' open during study hours. That’s ' + amount + ' this week.';
    } else {
      const first = saved.days.findIndex((d) => d.free === max);
      const last = saved.days.map((d) => d.free).lastIndexOf(max);
      const list =
        names.length > 2 && last - first + 1 === names.length
          ? ar
            ? 'من ' + names[0] + ' إلى ' + names.at(-1)
            : names[0] + ' through ' + names.at(-1)
          : new Intl.ListFormat(ar ? 'ar' : 'en').format(names);
      answer = ar
        ? 'أكبر وقت متاح ضمن ساعات الدراسة ' +
          each +
          ' ' +
          (names.length === 1 ? 'يوم ' : 'في كل يوم ') +
          list +
          '. المجموع هذا الأسبوع ' +
          amount +
          '.'
        : list +
          (names.length === 1 ? ' has' : ' have') +
          ' the most free time, with ' +
          each +
          (names.length === 1 ? '' : ' each') +
          ' during study hours. That’s ' +
          amount +
          ' open across the week.';
    }
  }
  if (next !== undefined && next !== value)
    return (
      answer +
      (ar ? ' إذا وافقت على المقترح، ستصبح المدة ' : ' If you approve the proposal, that becomes ') +
      spokenDuration(next, ar) +
      '.'
    );
  if (!open && spec.kind === 'week' && day < 0 && value) {
    const peak = Math.max(...saved.days.map((d) => d[spec.metric]));
    const leaders = saved.days.filter((d) => d[spec.metric] === peak);
    if (leaders.length === 1) {
      const label = dayLabel(leaders[0].date, ar);
      return answer + ' ' + label + (ar ? ' هو أكثر أيامك دراسة.' : ' has the most study time.');
    }
  }
  return answer;
}
