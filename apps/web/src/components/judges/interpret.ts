import { clock, minute, plusDay, type ScheduleEdit } from '@murshid/core/compass';
import { changedSessions } from '../manager/proposals';
import { addReport, dayLabel, editedWeek, now, student, tryChange, type Week } from './week';

const validTime = (value: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
function unique<T>(items: T[], title: string, name: (item: T) => string) {
  const wanted = normalize(title);
  const matches = items.filter((item) => !wanted || normalize(name(item)).includes(wanted));
  return matches.length === 1 ? matches[0] : undefined;
}

export type Draft = { week: Week; basedOn: number; label: string; date?: string };
export function checkEdit(week: Week, edit: ScheduleEdit, label: string): Draft | undefined {
  const next = tryChange(week, edit);
  if (!next) return;
  const plan = editedWeek(next);
  if (plan.shortfalls.length) return;
  const changes = changedSessions(editedWeek(week).blocks, plan.blocks);
  const date =
    edit.kind === 'hold'
      ? edit.value.date
      : edit.kind === 'revise'
        ? (edit.value?.date ?? edit.before.date)
        : changes.added[0]?.date;
  return { week: next, basedOn: week.revision, label, date };
}

// A model cannot supply an action, a task id, a student id or an undo record.
// Only these whitelisted fields are translated into a checked, disposable week.
export function interpret(week: Week, proposal: unknown, ar: boolean, reportMinutes = 90): Draft | undefined {
  if (!proposal || typeof proposal !== 'object') return;
  const { kind, title, day, start, end, minutes, onDay, exact } = proposal as Record<string, unknown>;
  if (
    typeof title !== 'string' ||
    title.length > 100 ||
    /[\x00-\x1f<>]/.test(title) ||
    typeof start !== 'string' ||
    typeof end !== 'string' ||
    (start && !validTime(start)) ||
    (end && !validTime(end)) ||
    typeof day !== 'number' ||
    !Number.isInteger(day) ||
    day < -1 ||
    day > 6 ||
    typeof minutes !== 'number' ||
    !Number.isInteger(minutes) ||
    typeof onDay !== 'boolean' ||
    typeof exact !== 'boolean'
  )
    return;
  const v = student(week);
  const name = title.trim();
  if (kind === 'cancel_event') {
    const before = name && unique(v.journal.holds, name, (h) => h.label);
    if (!before || before.weekly) return;
    return checkEdit(
      week,
      { kind: 'revise', before, value: null },
      (ar ? 'إلغاء ' : 'Remove ') +
        before.label +
        ' · ' +
        dayLabel(before.date, ar) +
        ' · ' +
        clock(before.start) +
        '–' +
        clock(before.end),
    );
  }
  if (day < 0 || (day === 0 && start && minute(start) < now.minute)) return;
  const date = plusDay(now.day, day);
  const from = start ? minute(start) : v.journal.prefs.start;
  const label = dayLabel(date, ar);
  if (kind === 'block' || kind === 'move_event') {
    if (!name || !start) return;
    const before = kind === 'move_event' ? unique(v.journal.holds, name, (h) => h.label) : undefined;
    if (kind === 'move_event' && (!before || before.weekly)) return;
    const until = end ? minute(end) : before ? from + before.end - before.start : 0;
    if (until <= from || until > 1439) return;
    const value = { label: before?.label ?? name, date, start: from, end: until, weekly: false };
    return checkEdit(
      week,
      before ? { kind: 'revise', before, value } : { kind: 'hold', value },
      value.label + ' · ' + label + ' · ' + start + '–' + clock(until),
    );
  }
  const window = { date, from, only: true };
  let draft: Draft | undefined;
  let target: string;
  if (exact && !start) return;
  if (kind === 'task') {
    if (!name || minutes < 5 || minutes > 600) return;
    const by = end ? minute(end) : v.journal.prefs.end;
    const batch = crypto.randomUUID();
    const task = { title: name, due: date, by, minutes, ...((onDay || start) && { window }) };
    draft = checkEdit(
      week,
      { kind: 'plan', batch, tasks: [task] },
      name + ' · ' + minutes + (ar ? ' دقيقة · التسليم ' : ' min · due ') + label + ' ' + clock(by),
    );
    target = 'plan:' + batch + ':0';
  } else if (kind === 'shift') {
    const lab =
      /^(?:the |my )?(?:physics(?: lab)?(?: report)?|lab report|report|تقرير(?: مختبر)? الفيزياء)$/i.test(
        name,
      );
    const base = lab || (!name && !v.jobs.length) ? addReport(week, reportMinutes) : week;
    const work = editedWeek(base).open;
    const task = lab ? work.find((t) => t.id === 'lab') : unique(work, name, (t) => t.title);
    if (!task) return;
    target = task.id;
    draft = checkEdit(
      base,
      { kind: 'shift', id: target, before: v.journal.timing?.[target] ?? null, window },
      task.title + ' · ' + label + ' · ' + (ar ? 'ابتداءً من ' : 'from ') + clock(from),
    );
    if (draft && base !== week) {
      draft.basedOn = week.revision;
      draft.week.undo = [
        ...week.undo.slice(-5),
        { kind: 'undoImport', recipients: week.campus.work[0].recipients! },
      ];
    }
  } else return;
  if (!draft) return;
  const slots = editedWeek(draft.week).blocks.filter((b) => b.task.id === target);
  if (
    !slots.length ||
    (exact && slots[0].at !== from) ||
    (kind === 'shift' && end && slots.some((b) => b.end > minute(end)))
  )
    return;
  if (kind === 'shift' && !changedSessions(editedWeek(week).blocks, slots).added.length) return;
  return draft;
}
