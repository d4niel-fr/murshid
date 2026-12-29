import type { Campus, Hold, Journal, Moment, Work } from './compass';

export const plusDay = (d: string, n: number) =>
  new Date(Date.parse(d + 'T00:00Z') + 86400000 * n).toISOString().slice(0, 10);
export function civilDay(d: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && plusDay(d, 0) === d;
}

export const priorities = ['asap', 'high', 'medium', 'low'] as const;
export type Priority = (typeof priorities)[number];
export const priorityOf = (j: Journal, w: Work): Priority => j.priorities?.[w.id] ?? w.priority ?? 'medium';

export type Repeat = { days: number[]; interval: 1 | 2; until: string };
export type PersonalAction = {
  kind: 'own';
  value: Pick<Work, 'title' | 'due' | 'by' | 'minutes' | 'subject' | 'url'>;
  priority?: Priority;
  repeat?: Repeat;
};
export const weekday = (day: string) => new Date(day + 'T00:00Z').getUTCDay() || 7;
export function repeatDates(first: string, repeat: Repeat) {
  const { days, interval, until } = repeat;
  if (
    !civilDay(first) ||
    !civilDay(until) ||
    until < first ||
    until > plusDay(first, 366) ||
    ![1, 2].includes(interval) ||
    !days.length ||
    days.length > 7 ||
    days.some((d) => !Number.isInteger(d) || d < 1 || d > 7) ||
    !days.includes(weekday(first))
  )
    return [];
  const dates: string[] = [];
  // Week A is the week containing the first deadline. Never drift over month boundaries.
  const offset = weekday(first) - 1;
  for (let i = 0; i <= 366; i++) {
    const date = plusDay(first, i);
    if (date > until) break;
    if (Math.floor((offset + i) / 7) % interval === 0 && days.includes(weekday(date))) dates.push(date);
  }
  return dates;
}

function validWork(t: Pick<Work, 'title' | 'due' | 'by' | 'minutes'>) {
  return (
    t.title.trim().length > 0 &&
    t.title.length <= 100 &&
    civilDay(t.due) &&
    Number.isInteger(t.by) &&
    t.by >= 0 &&
    t.by < 1440 &&
    Number.isInteger(t.minutes) &&
    t.minutes >= 5 &&
    t.minutes <= 600
  );
}

export function personalItems(j: Journal, cmd: PersonalAction, now: Moment, uid: string): Work[] | undefined {
  const { value: v, priority, repeat } = cmd;
  if (
    !validWork(v) ||
    v.due < now.day ||
    (v.due === now.day && v.by <= now.minute) ||
    (priority && !priorities.includes(priority)) ||
    v.subject.length > 60 ||
    (v.url && (!/^https:\/\//i.test(v.url) || v.url.length > 1200))
  )
    return;
  const dates = repeat ? repeatDates(v.due, repeat) : [v.due];
  if ((repeat && dates.length < 2) || dates.length + j.personal.length > 300) return;
  const key = (title: string) => title.trim().toLowerCase().replace(/\s+/g, ' ');
  if (j.personal.some((t) => dates.includes(t.due) && key(t.title) === key(v.title) && t.by === v.by)) return;
  return dates.map((due) => ({
    ...v,
    due,
    title: v.title.trim(),
    id: repeat ? 'repeat:' + uid + ':' + due : uid,
    ...(priority && priority !== 'medium' ? { priority } : {}),
    ...(repeat ? { series: { id: uid, ...repeat } } : {}),
  }));
}

// Each occurrence has a separate study window. Prepare morning work the previous evening.
// An explicit move chosen by the student takes precedence over this default.
export function routineStart(j: Journal, task: Work) {
  const length = task.minutes + 5 * (Math.ceil(task.minutes / j.prefs.focus) - 1);
  return task.by < j.prefs.start + length ? plusDay(task.due, -1) : task.due;
}

export function removable(j: Journal, item: Work, today: string) {
  return (
    !!item.series && item.due >= today && !j.progress[item.id] && !j.finishes.some((f) => f.id === item.id)
  );
}
export function removePersonal(j: Journal, ids: Set<string>) {
  j.personal = j.personal.filter((t) => !ids.has(t.id));
  for (const id of ids) {
    delete j.timing?.[id];
    delete j.priorities?.[id];
    delete j.effort[id];
    delete j.progress[id];
  }
}

export type LessonTime = { day: number; start: number; end: number };
// Recurring personal commitments are independent of imported events.
// No labels, weekdays or time ranges are included in a class check.
export const dayKinds = [
  'breakfast',
  'lunch',
  'dinner',
  'family',
  'commute',
  'activity',
  'rest',
  'personal',
] as const;
export type DayPart = {
  id: string;
  kind: (typeof dayKinds)[number];
  label: string;
  days: number[];
  start: number;
  end: number;
};
export function validRoutine(parts: DayPart[]) {
  if (parts.length > 32 || new Set(parts.map((x) => x.id)).size !== parts.length) return false;
  return parts.every(
    (p, i) =>
      /^[A-Za-z0-9_-]{1,64}$/.test(p.id) &&
      dayKinds.includes(p.kind) &&
      p.label.trim().length > 0 &&
      p.label.length <= 80 &&
      p.days.length > 0 &&
      p.days.length <= 7 &&
      new Set(p.days).size === p.days.length &&
      p.days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7) &&
      Number.isInteger(p.start) &&
      Number.isInteger(p.end) &&
      p.start >= 0 &&
      p.start < p.end &&
      p.end <= 1440 &&
      !parts
        .slice(0, i)
        .some((o) => o.start < p.end && p.start < o.end && p.days.some((d) => o.days.includes(d))),
  );
}
export function routineHolds(parts: DayPart[]): Hold[] {
  return parts.flatMap((part) =>
    part.days.map((d) => ({
      id: 'routine:' + part.id + ':' + d,
      date: plusDay('2000-01-03', d - 1),
      weekly: true,
      label: part.label,
      start: part.start,
      end: part.end,
    })),
  );
}
export type ProtectedTime = Hold & { sourceId?: string; lesson?: boolean };
export function schoolTimes(c: Campus, id: string, day: string): Hold[] {
  if (!c.lessons || c.access?.[id]?.calendar === false) return [];
  const monday = plusDay(day, 1 - weekday(day));
  return c.courses
    .filter((k) => k.members.includes(id))
    .flatMap((k) =>
      (c.lessons?.[k.id] ?? []).flatMap(({ day, start, end }, i) =>
        day < 1 || day > 7 || start < 0 || end > 1440 || end <= start
          ? []
          : [
              {
                id: 'lesson:' + k.id + ':' + i,
                date: plusDay(monday, day - 1),
                start,
                end,
                weekly: true,
                label: k.name,
              },
            ],
      ),
    );
}

export type SourceMode = 'busy' | 'classes' | 'tasks';
export type SourceEvent = { key: string; date: string; start: number; end: number; label: string };
export type SourceTask = Pick<Work, 'title' | 'due' | 'by' | 'minutes' | 'available'> & {
  key: string;
  priority: Priority;
  recurring?: boolean;
};
export type PlannerSource = {
  id: string;
  version: string;
  name: string;
  mode: SourceMode;
  linked: boolean;
  showNames: boolean;
  allDay: boolean;
  through: string;
  events: SourceEvent[];
  tasks: SourceTask[];
};
export type SourceAction = { kind: 'source'; id: string; before: string | null; value: PlannerSource | null };
export const sourceTaskId = (id: string, key: string) => 'feed:' + id + ':' + key;

// School lessons are attached at read time. Neither their schedule nor a provider URL
// is copied to the private journal. Only reviewed, normalized calendar rows are stored.
export function allHolds(j: Journal): ProtectedTime[] {
  if (!j.school?.length && !j.sources?.length && !j.routine?.length) return j.holds;
  return [
    ...j.holds,
    ...routineHolds(j.routine ?? []),
    ...(j.school ?? []).map((h) => ({ ...h, lesson: true, sourceId: 'school' })),
    ...(j.sources ?? []).flatMap((s) =>
      s.events.map(({ key, date, start, end, label }) => ({
        id: 'feed:' + s.id + ':' + key,
        start,
        end,
        date,
        label: label || s.name,
        weekly: false,
        sourceId: s.id,
        lesson: s.mode === 'classes',
      })),
    ),
  ];
}
export function protectedForCampus(c: Campus, id: string, now: Moment, j: Journal): Journal {
  const school = schoolTimes(c, id, now.day);
  return school.length ? { ...j, school } : j;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const entryKey = /^[0-9a-f]{24,64}$/;
function validSource(s: PlannerSource, now: Moment) {
  if (
    !uuid.test(s.id) ||
    !uuid.test(s.version) ||
    !s.name.trim() ||
    s.name.length > 60 ||
    !['busy', 'classes', 'tasks'].includes(s.mode) ||
    !civilDay(s.through) ||
    s.through < now.day ||
    s.through > plusDay(now.day, 366) ||
    s.events.length > 600 ||
    s.tasks.length > 150 ||
    (s.mode === 'tasks' ? s.events.length : s.tasks.length)
  )
    return false;
  const keys = new Set<string>();
  for (const e of [...s.events, ...s.tasks]) {
    if (!entryKey.test(e.key) || keys.has(e.key)) return false;
    keys.add(e.key);
    if ('title' in e) {
      if (!validWork(e) || !priorities.includes(e.priority) || e.due > s.through) return false;
      const a = e.available;
      if (
        a &&
        (!civilDay(a.day) ||
          !Number.isInteger(a.minute) ||
          a.minute < 0 ||
          a.minute >= 1440 ||
          a.day > e.due ||
          (a.day === e.due && a.minute >= e.by))
      )
        return false;
    } else if (
      e.label.length > 100 ||
      (!s.showNames && e.label) ||
      !civilDay(e.date) ||
      e.date > s.through ||
      !Number.isInteger(e.start) ||
      !Number.isInteger(e.end) ||
      e.start < 0 ||
      e.start >= e.end ||
      e.end > 1440
    )
      return false;
  }
  return true;
}

export function projectSource(j: Journal, cmd: SourceAction, now: Moment): Journal | undefined {
  const { id, before, value } = cmd;
  const entries = j.sources ?? [];
  const prev = entries.find((s) => s.id === id);
  if ((prev?.version ?? null) !== before || (!prev && !value)) return;
  const sources = entries.filter((s) => s.id !== id);
  if (value) {
    if (
      value.id !== id ||
      value.version === before ||
      !validSource(value, now) ||
      (prev && prev.mode !== value.mode) ||
      sources.length >= 8 ||
      (!prev && !value.events.length && !value.tasks.length) ||
      sources.some((s) => s.name.trim().toLowerCase() === value.name.trim().toLowerCase())
    )
      return;
    // The same assignment link in two feeds should never double a student's work.
    // Project exports sometimes number unrelated rows from 1. Match the
    // title too when comparing independent sources so those lists can coexist.
    const identity = (t: SourceTask) => t.key + ':' + t.title.trim().toLowerCase();
    const ids = new Set(sources.flatMap((s) => s.tasks.map(identity)));
    if (value.tasks.some((t) => ids.has(identity(t)))) return;
    sources.push(value);
  }
  // Reconnecting a source generates a new subscription id. Keep the
  // original work id so its log, completion, priority and XP still refer
  // to one item. Active rows are matched within the source by key alone.
  const current = new Map<string, Work>();
  const detached = new Map<string, Work>();
  for (const w of j.personal) {
    if (!w.id.startsWith('feed:')) continue;
    const key = w.id.split(':').at(-1)!;
    if (w.sourceId === id) current.set(key, w);
    else if (!w.sourceId) detached.set(key + ':' + w.title.trim().toLowerCase(), w);
  }
  const complete = new Set(j.finishes.map((f) => f.id));
  const tasks = (value?.tasks ?? []).map(({ key, ...t }) => {
    const old = current.get(key) ?? detached.get(key + ':' + t.title.trim().toLowerCase());
    const taskId = old?.id ?? sourceTaskId(id, key);
    if (old && complete.has(taskId)) return { ...old, sourceId: id };
    return {
      ...t,
      id: taskId,
      sourceId: id,
      subject: '',
      url: '',
      minutes: Math.max(j.effort[taskId] ?? t.minutes, (j.progress[taskId] ?? 0) + 1),
    };
  });
  const incoming = new Set(tasks.map((t) => t.id));
  // A removed task with recorded work stays on this student's list. Stable ids let
  // a later refresh reconcile it without applying progress or awarding XP twice.
  const personal = j.personal.flatMap((w) => {
    if (incoming.has(w.id)) return [];
    if (w.sourceId !== id) return [w];
    // Past deadlines fall out of a rolling export automatically. Do not
    // mistake that for a cancellation or an external completion.
    const rolledOff = value && w.due < now.day;
    if (!complete.has(w.id) && !j.progress[w.id] && !rolledOff) return [];
    const { sourceId, ...kept } = w;
    return [kept];
  });
  if (tasks.length + personal.length > 300) return;
  const result = { ...j, sources, personal: [...personal, ...tasks] };
  const kept = new Set(result.personal.map((w) => w.id));
  const discarded = j.personal.filter((w) => w.sourceId === id && !kept.has(w.id));
  if (discarded.length) {
    result.priorities = { ...j.priorities };
    result.timing = { ...j.timing };
    result.effort = { ...j.effort };
    result.progress = { ...j.progress };
    removePersonal(result, new Set(discarded.map((w) => w.id)));
  }
  return result;
}
