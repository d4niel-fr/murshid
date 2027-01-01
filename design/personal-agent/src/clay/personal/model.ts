import {
  allHolds,
  clock,
  collides,
  occurs,
  routineHolds,
  validRoutine,
  type DayPart,
  type Hold,
  type ScheduleEdit,
  type Work,
} from '@murshid/core/compass';
import { checkEdit } from '@/components/judges/interpret';
import { commitSample, editedWeek, now, student, type Week } from '@/components/judges/week';
import { route } from '@/components/agent/decisions';
import { unsafeResponse } from '@/lib/student-safety';
import { dates, grouped, schedule, titleFor, toOffer, upcoming, type EventRun } from '../../plan';

export const studyMinutes = (run: EventRun) => run.slots.reduce((sum, slot) => sum + slot.end - slot.at, 0);

export function agenda(week: Week, date: string) {
  const { journal } = student(week);
  const holds = allHolds(journal).filter((h) => occurs(h, date));
  return upcoming(week, date, true).map((run) => {
    const hold = !run.task
      ? holds.find((h) => h.start === run.start && h.end === run.end && h.label === run.title)
      : undefined;
    const kind: 'study' | 'class' | 'routine' | 'personal' = run.task
      ? 'study'
      : hold?.lesson
        ? 'class'
        : hold?.id.startsWith('routine:')
          ? 'routine'
          : 'personal';
    const editable = hold && journal.holds.find((h) => h.id === hold.id && !h.weekly);
    return { run, kind, editable, earlier: date === now.day && run.end <= now.minute };
  });
}

export function privateTitle(raw: string) {
  const name = raw.trim();
  if (!name || name.length > 90 || /[<>@\p{C}]|https?:|www\./iu.test(name)) return;
  if (route(name).kind === 'safety' || unsafeResponse(name)) return;
  return name;
}

// Previews use the same validation, revision and undo records as the chat.
function preview(week: Week, edit: ScheduleEdit, label: string) {
  return toOffer(week, checkEdit(week, edit, label));
}

export function eventPreview(week: Week, value: Omit<Hold, 'id'> | null, before?: Hold) {
  if (before?.weekly) return;
  if (value) {
    const label = privateTitle(value.label);
    if (
      !label ||
      !dates.includes(value.date) ||
      value.weekly ||
      (value.date === now.day && value.start < now.minute)
    )
      return;
    const item = { ...value, label };
    return preview(
      week,
      before ? { kind: 'revise', before, value: item } : { kind: 'hold', value: item },
      label,
    );
  }
  if (before) return preview(week, { kind: 'revise', before, value: null }, before.label);
}

export type TaskInput = Pick<Work, 'title' | 'minutes' | 'due' | 'by'>;
export function taskPreview(week: Week, input: TaskInput) {
  const title = privateTitle(input.title);
  if (
    !title ||
    !dates.includes(input.due) ||
    !Number.isInteger(input.by) ||
    input.by < 0 ||
    input.by >= 1440 ||
    (input.due === now.day && input.by <= now.minute) ||
    !Number.isInteger(input.minutes) ||
    input.minutes < 5 ||
    input.minutes > 600
  )
    return;
  return preview(
    week,
    {
      kind: 'plan',
      batch: crypto.randomUUID(),
      tasks: [{ ...input, title }],
    },
    title,
  );
}

export function movePreview(week: Week, id: string, date: string, from: number) {
  const { journal, jobs } = student(week);
  const task = jobs.find((job) => job.id === id);
  if (!task || !dates.includes(date) || (date === now.day && from < now.minute)) return;
  const plan = preview(
    week,
    {
      kind: 'shift',
      id,
      before: journal.timing?.[id] ?? null,
      window: { date, from, only: true },
    },
    task.title,
  );
  const first = plan?.changes.find((run) => run.task === id);
  if (first?.date === date && first.start === from) return plan;
}

// Routine and inbox changes are explicit local saves. Return a disposable
// candidate so the student can first inspect every affected study interval.
export function routineCandidate(week: Week, part: DayPart, remove: boolean, before: string | null) {
  const journal = student(week).journal;
  const current = journal.routine ?? [];
  const parts = current.filter((p) => p.id !== part.id);
  if (remove && parts.length === current.length) return;
  if (!remove) {
    const label = privateTitle(part.label);
    if (!label) return;
    const value = { ...part, label };
    parts.push(value);
    if (!validRoutine(parts)) return;
    const other = allHolds({ ...journal, routine: [] });
    if (routineHolds([value]).some((h) => collides(other, h))) return;
  }
  return commitSample(week, 'student', { kind: 'routine', before, parts });
}

export function noticeCandidate(week: Week, input: TaskInput) {
  const title = privateTitle(input.title);
  if (!title || !dates.includes(input.due)) return;
  return commitSample(week, 'student', {
    kind: 'emailTask',
    value: { ...input, title, subject: 'School email', url: '' },
  });
}

export function affectedSessions(week: Week, candidate: Week) {
  const before = grouped(schedule(week));
  const after = grouped(schedule(candidate));
  const changed = (run: EventRun, others: EventRun[]) =>
    !others.some(
      (other) =>
        other.task === run.task &&
        other.date === run.date &&
        other.start === run.start &&
        other.end === run.end &&
        other.slots.length === run.slots.length,
    );
  return {
    before: before.filter((run) => changed(run, after)),
    after: after.filter((run) => changed(run, before)),
    blocked: editedWeek(candidate).shortfalls.length > 0,
  };
}

// The file contains only approved focus blocks. Fixed UTC timestamps preserve
// the fictional Dubai week even when the viewer opens it in a different zone.
function stamp(date: string, at: number) {
  return new Date(date + 'T' + clock(at) + ':00+04:00').toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
}
function fold(line: string) {
  const encoder = new TextEncoder();
  let bytes = 0,
    out = '';
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (bytes + length > 75) {
      out += '\r\n ';
      bytes = 1;
    }
    out += char;
    bytes += length;
  }
  return out;
}
export function studyCalendar(week: Week, ar: boolean) {
  const blocks = schedule(week).filter((b) => dates.includes(b.date));
  if (!blocks.length) return;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Murshid//Sample study week//EN'];
  for (const { date, at, end, task } of blocks) {
    const start = stamp(date, at);
    const name = titleFor(task.title, ar)
      .replace(/[\r\n]+/g, ' ')
      .replace(/[\\,;]/g, '\\$&');
    lines.push(
      'BEGIN:VEVENT',
      'UID:study-' + start + '@murshid.local',
      'DTSTAMP:' + stamp(now.day, now.minute),
      'DTSTART:' + start,
      'DTEND:' + stamp(date, end),
      'SUMMARY:' + name,
      'CLASS:PRIVATE',
      'END:VEVENT',
    );
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
