/** Shared deterministic scheduler. All civil dates and minutes are Gulf Standard Time. */
import {
  updateDiscovery,
  staffEvents,
  studentEvents,
  type Discovery,
  type DiscoveryCommand,
  type Posting,
  type Profile,
} from './opportunities';
export * from './opportunities';
import {
  allHolds,
  validRoutine,
  type DayPart,
  civilDay,
  plusDay,
  priorityOf,
  priorities,
  projectSource,
  protectedForCampus,
  personalItems,
  routineStart,
  removable,
  removePersonal,
  type SourceAction,
  type LessonTime,
  type PersonalAction,
  type PlannerSource,
  type Priority,
  type Repeat,
} from './routines';
export * from './routines';
export type Seat = 'student' | 'teacher' | 'admin';
export type Actor = { role: Seat; id: string; name: string };
export type Person = { id: string; name: string };
export type Course = Person & { teacher: string; members: string[] };
export type Room = Person & { course: string; members: string[] };
export type Directory = { students: Person[]; teachers: Person[]; courses: Course[] };
export type Work = {
  priority?: Priority;
  sourceId?: string;
  /** Earliest start from a linked assignment, independent of the preferred study window. */
  available?: Moment;
  recurring?: boolean;
  series?: Repeat & { id: string };
  id: string;
  title: string;
  due: string;
  by: number;
  minutes: number;
  url: string;
  subject: string;
};
export type Imported = Work & { course: string; recipients: string[] | null };
export type Hold = { id: string; label: string; date: string; start: number; end: number; weekly: boolean };
export type Settings = {
  start: number;
  end: number;
  focus: number;
  place: string;
  share: boolean;
  race: boolean;
};
export type Signal = 'okay' | 'busy' | 'support' | 'off';
export type StudyWindow = { date: string; from: number; only: boolean; afterId?: string };
export const connectorIds = ['teams', 'email', 'calendar'] as const;
export type SchoolConnector = (typeof connectorIds)[number];
export type ConnectorAccess = Record<SchoolConnector, boolean>;
export function accessFor(c: Campus, id: string): ConnectorAccess {
  const set = c.access?.[id];
  return { teams: set?.teams !== false, calendar: set?.calendar !== false, email: set?.email === true };
}

export type Journal = {
  routine?: DayPart[];
  routineVersion?: string;
  shareContext?: boolean;
  /** Current, enrolled lessons only. Derived at read time, never accepted as a student edit. */
  school?: Hold[];
  sources?: PlannerSource[];
  priorities?: Record<string, Priority>;
  timing?: Record<string, StudyWindow>;
  tonight?: { date: string; end: number };
  breakUntil?: { date: string; minute: number; id: string };
  discovery?: Discovery;
  prefs: Settings;
  holds: Hold[];
  personal: Work[];
  finishes: { id: string; date: string; earned: boolean }[];
  signal: Signal;
  signalDate: string;
  effort: Record<string, number>;
  progress: Record<string, number>;
};
export type Compass = {
  access?: Record<string, ConnectorAccess>;
  postings?: Posting[];
  journals: Record<string, Journal>;
  rooms: Room[];
  reviews: { student: string; date: string; admin: string }[];
};
export type Campus = Directory & Compass & { work: Imported[]; lessons?: Record<string, LessonTime[]> };
export const blankCampus = (): Campus => ({
  students: [],
  teachers: [],
  courses: [],
  rooms: [],
  journals: {},
  reviews: [],
  work: [],
});
export const newJournal = (): Journal => ({
  prefs: { start: 960, end: 1200, focus: 30, place: '', share: false, race: false },
  holds: [],
  personal: [],
  finishes: [],
  signal: 'off',
  signalDate: '',
  effort: {},
  progress: {},
});
export const gst = (now: Date) => {
  const t = new Date(+now + 14400000);
  return { day: t.toISOString().slice(0, 10), minute: t.getUTCHours() * 60 + t.getUTCMinutes() };
};
export type Moment = ReturnType<typeof gst>;
export const clock = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const minute = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export type Slot = { date: string; at: number; end: number; task: Work };
export const endOn = (j: Journal, date: string) => (j.tonight?.date === date ? j.tonight.end : j.prefs.end);
export function occurs(h: Omit<Hold, 'id'>, date: string) {
  return (
    h.date === date ||
    (h.weekly && date > h.date && (Date.parse(date) - Date.parse(h.date)) % 604800000 === 0)
  );
}
export function collides(holds: Hold[], candidate: Omit<Hold, 'id'>, except?: string) {
  return holds.some(
    (h) =>
      h.id !== except &&
      h.start < candidate.end &&
      candidate.start < h.end &&
      (occurs(h, candidate.date) || occurs(candidate, h.date)),
  );
}
export const pastDue = (task: Pick<Work, 'due' | 'by'>, now: Moment) =>
  task.due < now.day || (task.due === now.day && task.by <= now.minute);

export function arrange(j: Journal, jobs: Work[], now: Moment) {
  const { start, focus } = j.prefs;
  const days = Array.from({ length: 31 }, (_, i) => plusDay(now.day, i));
  const holds = allHolds(j);
  const byDay = new Map<string, Hold[]>();
  const weekly: Hold[] = [];
  for (const h of holds) {
    if (h.weekly) weekly.push(h);
    else {
      if (!byDay.has(h.date)) byDay.set(h.date, []);
      byDay.get(h.date)!.push(h);
    }
  }
  const free = days.map((date, i) => {
    const end = endOn(j, date);
    const gaps: { at: number; end: number }[] = [];
    let at = Math.max(
      start,
      i ? 0 : Math.ceil(now.minute / 5) * 5,
      j.breakUntil?.date === date ? j.breakUntil.minute : 0,
    );
    for (const h of [...(byDay.get(date) ?? []), ...weekly.filter((h) => occurs(h, date))].sort(
      (a, b) => a.start - b.start,
    )) {
      if (at < end && h.start > at) gaps.push({ at, end: Math.min(end, h.start) });
      at = Math.max(at, h.end);
    }
    if (at < end) gaps.push({ at, end });
    return { date, gaps };
  });
  const finished = new Set(j.finishes.map((f) => f.id));
  const horizon = days[days.length - 1]!;
  // A new series receives its permanent id only when saved. Keep equal
  // deadlines in creation order so the preview and the saved starts agree.
  const tie = (task: Work) => (task.series ? 'repeat:' : task.id);
  const open = jobs
    .filter((w) => !finished.has(w.id) && (!(w.series || w.sourceId) || w.due <= horizon))
    .sort((a, b) => a.due.localeCompare(b.due) || a.by - b.by || tie(a).localeCompare(tie(b)));
  const limit = (w: Work) => {
    const t = j.timing?.[w.id];
    return t?.only && t.date < w.due ? t.date : w.due;
  };
  // A fixed work day restricts placement, never the original submission deadline.
  const queue = [...open].sort(
    (a, b) =>
      limit(a).localeCompare(limit(b)) ||
      (limit(a) === a.due ? a.by : 1440) - (limit(b) === b.due ? b.by : 1440),
  );
  const allocate = (order: Work[]) => {
    const blocks: Slot[] = [],
      conflicts: { task: Work; minutes: number }[] = [];
    const windows = free.map(({ date, gaps }) => ({ date, gaps: gaps.map((g) => ({ ...g })) }));
    for (const task of order) {
      let left = task.minutes - (j.progress[task.id] || 0);
      const timing = j.timing?.[task.id];
      // Prefer the occurrence's own day. If it is already full, use only
      // the preceding study day for the overflow. An explicit window or a
      // provider's release time is always a hard constraint.
      let candidates = windows;
      if (!timing && (task.series || task.recurring)) {
        const preferred = routineStart(j, task);
        const previous = plusDay(preferred, -1);
        candidates = windows.filter((w) => w.date >= preferred && w.date <= task.due);
        const fallback = windows.find((w) => w.date === previous);
        if (fallback) candidates.push(fallback);
      }
      for (const { date, gaps } of candidates) {
        if (date > limit(task) || left <= 0) break;
        if ((timing && date < timing.date) || (task.available && date < task.available.day)) continue;
        const earliest = Math.max(
          timing?.date === date ? timing.from : 0,
          task.available?.day === date ? task.available.minute : 0,
        );
        const unused: typeof gaps = [];
        for (const gap of gaps) {
          const until = Math.min(gap.end, date === task.due ? task.by : 1440);
          if (left <= 0 || until - Math.max(gap.at, earliest) < Math.min(5, left)) continue;
          // A delayed start must leave the earlier part of this gap usable by other tasks.
          if (gap.at < earliest) {
            if (earliest - gap.at > 5) unused.push({ at: gap.at, end: earliest - 5 });
            gap.at = earliest;
          }
          const first = gap.at;
          while (left > 0 && until - gap.at >= Math.min(5, left)) {
            const n = Math.min(focus, until - gap.at, left);
            blocks.push({ date, at: gap.at, end: gap.at + n, task });
            gap.at += n + 5;
            left -= n;
          }
          // A short commitment might separate free intervals by less than a break.
          // Pad both sides so a later task can safely fill an earlier interval.
          for (const other of gaps) {
            if (other === gap) continue;
            if (other.end <= first) other.end = Math.min(other.end, first - 5);
            else if (other.at >= gap.end) other.at = Math.max(other.at, gap.at);
          }
        }
        if (unused.length) {
          gaps.push(...unused);
          gaps.sort((a, b) => a.at - b.at);
        }
      }
      if (left > 0) conflicts.push({ task, minutes: left });
    }
    return { blocks, conflicts, windows };
  };
  // Protect each task's attainable minutes, not just the total for the day.
  // If a promotion steals a deadline, keep the necessary deadline-first prefix
  // and retry with the remaining flexible tasks. Bound work on large calendars.
  const baseline = allocate(queue);
  let selected = baseline;
  let byPriority: typeof baseline.conflicts = [];
  const rank = (w: Work) => priorities.indexOf(priorityOf(j, w));
  if (queue.some((w, i) => i > 0 && rank(w) < rank(queue[i - 1]!))) {
    const allowed = new Map(baseline.conflicts.map((x) => [x.task.id, x.minutes]));
    let pinned = 0;
    for (let retry = 0; retry < 4 && pinned < queue.length; retry++) {
      const order = [...queue.slice(0, pinned), ...queue.slice(pinned).sort((a, b) => rank(a) - rank(b))];
      const trial = allocate(order);
      const misses = trial.conflicts.filter((c) => c.minutes > (allowed.get(c.task.id) ?? 0));
      if (!misses.length) {
        selected = trial;
        break;
      }
      // Retain the first, strictly priority-sorted result for a factual
      // explanation of the trade-off. Later retries protect more deadlines.
      if (retry === 0) byPriority = misses;
      for (const { task } of misses) pinned = Math.max(pinned, queue.indexOf(task) + 1);
    }
  }
  const { blocks, conflicts, windows } = selected;
  if (selected !== baseline) conflicts.sort((a, b) => queue.indexOf(a.task) - queue.indexOf(b.task));
  blocks.sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
  // Keep every unfinished minute in the totals and exports. Past deadlines cannot
  // consume future time or veto a safe change to work that is still due.
  const overdue = open.filter((t) => pastDue(t, now));
  const shortfalls = conflicts.filter((c) => !pastDue(c.task, now));
  const priorityCost = byPriority.map(({ task, minutes }) => ({
    task,
    minutes: minutes - (conflicts.find((c) => c.task.id === task.id)?.minutes ?? 0),
  }));
  return {
    blocks,
    conflicts,
    shortfalls,
    overdue,
    open,
    windows,
    priorityLimited: !!priorityCost.length,
    priorityCost,
  };
}
export function awards(j: Journal, today: string) {
  const wins = j.finishes.filter((f) => f.earned);
  const dates = new Set(j.finishes.map((f) => f.date));
  let day = dates.has(today) ? today : plusDay(today, -1),
    streak = 0;
  while (dates.has(day)) {
    streak++;
    day = plusDay(day, -1);
  }
  const monday = plusDay(today, -((new Date(today).getUTCDay() + 6) % 7));
  return {
    streak,
    xp: (j.finishes.length + wins.length) * 5,
    week: wins.filter((f) => f.date >= monday && f.date <= today).length * 10,
  };
}
function tasks(c: Campus, id: string) {
  const own = c.journals[id] ?? newJournal();
  const courses = new Set(c.courses.filter((k) => k.members.includes(id)).map((k) => k.id));
  return [
    ...(accessFor(c, id).teams ? c.work : [])
      .filter((w) => courses.has(w.course) && (!w.recipients || w.recipients.includes(id)))
      .map(({ course, recipients, ...w }) => ({ ...w, minutes: own.effort[w.id] ?? w.minutes })),
    ...own.personal,
  ];
}
function progress(c: Campus, p: Person, now: Moment) {
  const j = protectedForCampus(c, p.id, now, c.journals[p.id] ?? newJournal());
  const jobs = tasks(c, p.id),
    school = jobs.filter((t) => !j.personal.some((x) => x.id === t.id));
  const done = school.filter((t) => j.finishes.some((f) => f.id === t.id)).length;
  const base = {
    ...p,
    done,
    total: school.length,
    review: c.reviews.find((r) => r.student === p.id)?.date,
    signal: j.signalDate === now.day ? j.signal : ('off' as Signal),
  };
  if (!j.prefs.share) return { ...base, capacity: null, load: [], planned: [] as string[], risk: 0 };
  const plan = arrange(j, jobs, now);
  const load = school
    .filter((w) => plan.open.includes(w))
    .map((w) => ({ subject: w.subject, due: w.due, minutes: w.minutes - (j.progress[w.id] || 0) }));
  const planned = school
    .filter((w) => plan.blocks.some((b) => b.task === w) && !plan.conflicts.some((x) => x.task === w))
    .map((w) => w.id);
  const capacity = dayCapacity(plan, j);
  return {
    ...base,
    capacity,
    load,
    planned,
    risk: plan.conflicts.filter((x) => school.includes(x.task)).length,
  };
}
function dayCapacity(plan: ReturnType<typeof arrange>, j: Journal) {
  // Only a capped estimate for whole days leaves the scheduler. Never expose free intervals.
  let free = 0;
  return plan.windows.slice(0, 7).map(({ gaps, date }) => {
    for (const gap of gaps) {
      let n = gap.end - gap.at;
      while (n >= 5) {
        const use = Math.min(n, j.prefs.focus);
        free += use;
        n -= use + 5;
      }
    }
    const blocked = plan.conflicts.some((x) => x.task.due <= date);
    return { date, minutes: blocked ? 0 : Math.min(180, Math.floor(free / 15) * 15) };
  });
}

export type CheckRequest = { course: string; date: string; minutes: number };
export type Reason = 'activities' | 'commitments' | 'schoolwork' | 'capacity';
export type CheckReply = { id: string; score: 0 | 25 | 50 | 75 | 100 | null; reason?: Reason };
export type ClassResult = {
  course: string;
  date: string;
  minutes: number;
  replies: CheckReply[];
  fits: number;
  unknown: number;
  total: number;
  alternative?: { date: string; fits: number };
};

function studentReply(c: Campus, id: string, now: Moment, request: CheckRequest) {
  const own = c.journals[id];
  if (!own?.prefs.share) return { reply: { id, score: null }, fits: [] } as const;
  const j = protectedForCampus(c, id, now, own);
  const jobs = tasks(c, id);
  const plan = arrange(j, jobs, now);
  const byDay = dayCapacity(plan, j);
  const available = byDay.find((x) => x.date === request.date)?.minutes ?? 0;
  const score =
    ([0, 25, 50, 75, 100] as const)[Math.min(4, Math.floor((4 * available) / request.minutes))] ?? 0;
  const reply: CheckReply = { id, score };
  if (j.shareContext && score < 100) {
    // Compare against the same week with only the chosen category removed.
    // Free text and inferred categories never form part of the response.
    const moreTime = (candidate: Journal) =>
      dayCapacity(arrange(candidate, jobs, now), candidate).some(
        (x) => x.date === request.date && x.minutes > available,
      );
    if (
      j.routine?.some((p) => p.kind === 'activity') &&
      moreTime({ ...j, routine: j.routine.filter((p) => p.kind !== 'activity') })
    )
      reply.reason = 'activities';
    else if (moreTime({ ...j, routine: [], holds: [], sources: [] })) reply.reason = 'commitments';
    else if (plan.blocks.some((b) => b.date <= request.date && !j.personal.some((t) => t.id === b.task.id)))
      reply.reason = 'schoolwork';
    else reply.reason = 'capacity';
  }
  return { reply, fits: byDay.map((d) => d.minutes >= request.minutes) };
}

// The teacher supplies one course and a duration, never an arbitrary roster,
// identity, calendar interval or prompt. Each delegate runs in the trusted
// scheduler. Only its quantised answer and optional reason leave that boundary.
export async function checkClass(
  c: Campus,
  a: Actor,
  now: Moment,
  q: CheckRequest,
  hooks?: {
    dispatch?: (run: () => void) => void;
    onReply?: (reply: CheckReply) => void;
    signal?: AbortSignal;
  },
): Promise<ClassResult> {
  const course = c.courses.find((k) => k.id === q.course && k.teacher === a.id);
  if (
    a.role !== 'teacher' ||
    !course ||
    !c.teachers.some((t) => t.id === a.id) ||
    !civilDay(q.date) ||
    q.date < now.day ||
    q.date > plusDay(now.day, 6) ||
    ![30, 60, 90, 120, 150, 180].includes(q.minutes)
  )
    throw new Error('Unavailable class check.');
  const people = new Set(c.students.map((p) => p.id));
  const ids = [...new Set(course.members)].filter((id) => people.has(id));
  const dates = Array.from({ length: 7 }, (_, i) => ({ date: plusDay(now.day, i), fits: 0 }));
  const replies = await Promise.all(
    ids.map(
      (id) =>
        new Promise<CheckReply>((resolve, reject) => {
          const run = () => {
            try {
              if (hooks?.signal?.aborted) throw Error('Cancelled');
              const { reply, fits } = studentReply(c, id, now, q);
              fits.forEach((yes, i) => {
                const bucket = dates[i];
                if (yes && bucket) bucket.fits++;
              });
              hooks?.onReply?.(reply);
              resolve(reply);
            } catch (e) {
              reject(e);
            }
          };
          if (hooks?.dispatch) hooks.dispatch(run);
          else queueMicrotask(run);
        }),
    ),
  );
  const fits = replies.filter((r) => r.score === 100).length;
  const unknown = replies.filter((r) => r.score === null).length;
  const alternative = dates
    .filter((day) => day.date > q.date && day.fits > fits)
    .sort((x, y) => y.fits - x.fits)[0];
  return {
    course: course.id,
    date: q.date,
    minutes: q.minutes,
    replies,
    fits,
    unknown,
    total: replies.length,
    ...(alternative ? { alternative } : {}),
  };
}

export function projection(c: Campus, a: Actor, now: Moment, profile?: Profile) {
  const student = a.role === 'student',
    admin = a.role === 'admin';
  const courses = c.courses.filter((k) => admin || (student ? k.members.includes(a.id) : k.teacher === a.id));
  const peers = new Set(courses.flatMap((k) => k.members));
  const roomIds = new Set(courses.map((k) => k.id));
  if (student) {
    const journal = protectedForCampus(c, a.id, now, c.journals[a.id] ?? newJournal());
    const score = awards(journal, now.day);
    const others = [...peers]
      .filter((id) => id !== a.id && c.journals[id]?.prefs.race)
      .map((id) => awards(c.journals[id]!, now.day).week);
    const race = journal.prefs.race
      ? { rank: 1 + others.filter((n) => n > score.week).length, count: 1 + others.length }
      : null;
    return {
      role: 'student' as const,
      actor: a,
      access: accessFor(c, a.id),
      journal,
      profile,
      events: studentEvents(c, a),
      jobs: tasks(c, a.id),
      score,
      race,
      now,
      classes: courses.map((k) => k.name),
    };
  }
  return {
    role: a.role as 'teacher' | 'admin',
    actor: a,
    now,
    courses,
    grants: admin ? Object.fromEntries(c.students.map((p) => [p.id, accessFor(c, p.id)])) : undefined,
    events: staffEvents(c, a),
    teachers: c.teachers.filter((t) => admin || t.id === a.id),
    rooms: c.rooms
      .filter((r) => roomIds.has(r.course))
      .map((r) => ({
        ...r,
        members: r.members.filter((id) => courses.find((k) => k.id === r.course)?.members.includes(id)),
      })),
    students: c.students.filter((p) => admin || peers.has(p.id)).map((p) => progress(c, p, now)),
    work: c.work
      .filter((w) => roomIds.has(w.course))
      .map((w) => ({ ...w, recipients: w.recipients?.filter((id) => peers.has(id)) ?? null })),
  };
}
export type View = ReturnType<typeof projection>;
export type Staff = Extract<View, { role: 'admin' | 'teacher' }>;
export type Student = Extract<View, { role: 'student' }>;
export type ProposedTask = Pick<Work, 'title' | 'due' | 'by' | 'minutes'> & { window?: StudyWindow };
export type PlanAction = { kind: 'plan'; batch: string; tasks: ProposedTask[] };
export function planItems(cmd: PlanAction): Work[] {
  return cmd.tasks.map((t, i) => ({
    title: t.title.trim(),
    due: t.due,
    by: t.by,
    minutes: t.minutes,
    id: 'plan:' + cmd.batch + ':' + i,
    subject: '',
    url: '',
  }));
}
export type ScheduleEdit =
  | PlanAction
  | { kind: 'priority'; id: string; before: Priority; value: Priority }
  | { kind: 'hold'; value: Omit<Hold, 'id'>; restoreFor?: { id: string; date: string; only: boolean }[] }
  | { kind: 'revise'; before: Hold; value: Omit<Hold, 'id'> | null }
  | { kind: 'shift'; id: string; before: StudyWindow | null; window: StudyWindow | null }
  | { kind: 'log'; id: string; from: number; to: number; breakAfter?: boolean }
  | { kind: 'extend'; date: string; from: number; end: number };
export type Action =
  | { kind: 'connector'; student: string; connector: SchoolConnector; enabled: boolean; before: boolean }
  | { kind: 'routine'; before: string | null; parts: DayPart[] }
  | { kind: 'context'; enabled: boolean }
  | { kind: 'emailTask'; value: PersonalAction['value'] }
  | ScheduleEdit
  | { kind: 'undoPlan'; batch: string }
  | { kind: 'discover'; command: DiscoveryCommand }
  | { kind: 'settings'; prefs: Settings }
  | { kind: 'status'; signal: Signal }
  | { kind: 'release' | 'complete' | 'remove' | 'review' | 'deleteRoom'; id: string }
  | PersonalAction
  | SourceAction
  | { kind: 'stopRepeat'; id: string }
  | { kind: 'focus' | 'effort'; id: string; minutes: number }
  | { kind: 'room'; course: string; name: string; members: string[] }
  | { kind: 'assign'; course: string; teacher: string };
function validWindow(t: StudyWindow, due: string, now: Moment, holds: Hold[]) {
  return (
    civilDay(t.date) &&
    t.date >= now.day &&
    t.date <= due &&
    t.date <= plusDay(now.day, 30) &&
    Number.isInteger(t.from) &&
    t.from >= 0 &&
    t.from < 1440 &&
    typeof t.only === 'boolean' &&
    (t.afterId === undefined ||
      holds.some((h) => h.id === t.afterId && occurs(h, t.date) && h.end === t.from))
  );
}
export function sameHold(a: Hold, b: Hold) {
  return (
    a.id === b.id &&
    a.label === b.label &&
    a.start === b.start &&
    a.end === b.end &&
    a.date === b.date &&
    a.weekly === b.weekly
  );
}
export function sameWindow(a?: StudyWindow | null, b?: StudyWindow | null) {
  return a?.date === b?.date && a?.from === b?.from && a?.only === b?.only && a?.afterId === b?.afterId;
}

// Shared by the on-device preview and the server write. Never mutate a journal during validation.
// Expected prior values protect against late clicks on obsolete edits or repeated requests.
export function projectEdit(j: Journal, jobs: Work[], cmd: ScheduleEdit, now: Moment, uid: string) {
  const next = { ...j };
  let updated = jobs;
  switch (cmd.kind) {
    case 'hold':
    case 'revise': {
      const before = cmd.kind === 'revise' ? cmd.before : undefined;
      if (before && !j.holds.some((h) => sameHold(h, before))) return;
      const h = cmd.value;
      if (!before && (!h || j.holds.length >= 500)) return;
      if (
        h &&
        (!h.label.trim() ||
          h.label.length > 100 ||
          !civilDay(h.date) ||
          (h.date < now.day && !(h.weekly && before?.date === h.date)) ||
          !Number.isInteger(h.start) ||
          !Number.isInteger(h.end) ||
          h.start < 0 ||
          h.end > 1439 ||
          h.start >= h.end ||
          collides(allHolds(j), h, before?.id))
      )
        return;
      next.holds = j.holds.filter((x) => x.id !== before?.id);
      if (h) next.holds.push({ ...h, id: before?.id ?? uid });
      // Undoing a cancellation assigns a new event id. Only reconnect tasks
      // that still have exactly the detached window from the cancellation.
      if (cmd.kind === 'hold' && h && cmd.restoreFor?.length) {
        const timing = { ...j.timing };
        for (const { id, date, only } of cmd.restoreFor) {
          const current = timing[id];
          if (
            current &&
            sameWindow(current, { date, from: h.end, only }) &&
            occurs(h, date) &&
            jobs.some((t) => t.id === id) &&
            !j.finishes.some((f) => f.id === id)
          )
            timing[id] = { ...current, afterId: uid };
        }
        next.timing = timing;
      }
      // "After practice" follows that entry, including a weekly occurrence.
      // Removing it leaves the reviewed earliest time in place.
      if (before && j.timing) {
        for (const [id, w] of Object.entries(j.timing)) {
          if (w.afterId !== before.id) continue;
          const date = h
            ? h.weekly && before.weekly
              ? plusDay(h.date, (Date.parse(w.date) - Date.parse(before.date)) / 86400000)
              : h.date
            : w.date;
          if (h && date !== w.date && w.only) return;
          next.timing = {
            ...next.timing,
            [id]: h ? { ...w, date, from: h.end } : { date: w.date, from: w.from, only: w.only },
          };
        }
      }
      break;
    }
    case 'priority': {
      const task = jobs.find((w) => w.id === cmd.id);
      if (
        !task ||
        j.finishes.some((f) => f.id === cmd.id) ||
        priorityOf(j, task) !== cmd.before ||
        cmd.before === cmd.value ||
        !priorities.includes(cmd.value)
      )
        return;
      next.priorities = { ...j.priorities };
      if (cmd.value === (task.priority ?? 'medium')) delete next.priorities[cmd.id];
      else next.priorities[cmd.id] = cmd.value;
      break;
    }
    case 'extend': {
      if (
        cmd.date !== now.day ||
        cmd.from !== endOn(j, now.day) ||
        cmd.end === cmd.from ||
        !Number.isInteger(cmd.end) ||
        cmd.end < j.prefs.end ||
        cmd.end > Math.min(1260, j.prefs.end + 60)
      )
        return;
      if (cmd.end === j.prefs.end) delete next.tonight;
      else next.tonight = { date: now.day, end: cmd.end };
      break;
    }
    case 'shift':
    case 'log': {
      const task = jobs.find((w) => w.id === cmd.id);
      if (!task || j.finishes.some((f) => f.id === cmd.id)) return;
      if (cmd.kind === 'shift') {
        if (
          !sameWindow(j.timing?.[cmd.id], cmd.before) ||
          sameWindow(cmd.window, cmd.before) ||
          (cmd.window && (pastDue(task, now) || !validWindow(cmd.window, task.due, now, j.holds)))
        )
          return;
        next.timing = { ...j.timing };
        if (cmd.window) next.timing[cmd.id] = cmd.window;
        else delete next.timing[cmd.id];
      } else {
        if (
          (j.progress[cmd.id] || 0) !== cmd.from ||
          !Number.isInteger(cmd.to) ||
          cmd.to < 0 ||
          cmd.to === cmd.from ||
          cmd.to > task.minutes
        )
          return;
        next.progress = { ...j.progress, [cmd.id]: cmd.to };
        if (cmd.breakAfter && cmd.to > cmd.from)
          next.breakUntil = { date: now.day, minute: now.minute + 5, id: cmd.id };
        else if (cmd.to < cmd.from && j.breakUntil?.id === cmd.id) delete next.breakUntil;
        if (cmd.to === task.minutes) {
          next.finishes = [
            ...j.finishes,
            { id: cmd.id, date: now.day, earned: !j.personal.some((w) => w.id === cmd.id) },
          ];
        }
      }
      break;
    }
    case 'plan': {
      if (
        !/^[0-9a-f-]{36}$/.test(cmd.batch) ||
        !cmd.tasks.length ||
        cmd.tasks.length > 4 ||
        j.personal.length + cmd.tasks.length > 300
      )
        return;
      const items = planItems(cmd);
      const prefix = 'plan:' + cmd.batch + ':';
      if (jobs.some((w) => w.id.startsWith(prefix)) || j.finishes.some((f) => f.id.startsWith(prefix)))
        return;
      const finished = new Set(j.finishes.map((f) => f.id));
      const name = (title: string) => title.trim().toLowerCase().replace(/\s+/g, ' ');
      const titles = new Set(jobs.filter((w) => !finished.has(w.id)).map((w) => name(w.title)));
      for (const [i, t] of items.entries()) {
        if (titles.has(name(t.title))) return;
        titles.add(name(t.title));
        if (
          !t.title ||
          t.title.length > 100 ||
          !Number.isInteger(t.minutes) ||
          t.minutes < 5 ||
          t.minutes > 600 ||
          !Number.isInteger(t.by) ||
          t.by < 0 ||
          t.by > 1439 ||
          !civilDay(t.due) ||
          pastDue(t, now) ||
          t.due > plusDay(now.day, 30)
        )
          return;
        const timing = cmd.tasks[i]?.window;
        if (timing) {
          if (!validWindow(timing, t.due, now, j.holds)) return;
          next.timing = { ...next.timing, [t.id]: timing };
        }
      }
      next.personal = [...j.personal, ...items];
      updated = [...jobs, ...items];
      break;
    }
  }
  return { journal: next, jobs: updated };
}

export function change(c: Campus, a: Actor, cmd: Action, now: Moment, uid: string) {
  if (cmd.kind === 'discover') return updateDiscovery(c, a, cmd.command, now, uid, newJournal);
  if (a.role === 'admin') {
    if (cmd.kind === 'connector') {
      if (!connectorIds.includes(cmd.connector) || !c.students.some((p) => p.id === cmd.student))
        return false;
      const previous = accessFor(c, cmd.student);
      if (previous[cmd.connector] !== cmd.before || typeof cmd.enabled !== 'boolean') return false;
      c.access = { ...c.access, [cmd.student]: { ...previous, [cmd.connector]: cmd.enabled } };
      return true;
    }
    if (cmd.kind === 'assign') {
      const k = c.courses.find((k) => k.id === cmd.course);
      if (k && c.teachers.some((p) => p.id === cmd.teacher)) {
        k.teacher = cmd.teacher;
        return true;
      }
    }
    if (cmd.kind === 'review' && c.students.some((p) => p.id === cmd.id)) {
      c.reviews = [
        { student: cmd.id, date: now.day, admin: a.id },
        ...c.reviews.filter((r) => r.student !== cmd.id),
      ];
      return true;
    }
    return false;
  }
  if (a.role === 'teacher') {
    if (cmd.kind === 'deleteRoom') {
      const r = c.rooms.find((r) => r.id === cmd.id);
      if (!r || !c.courses.some((k) => k.id === r.course && k.teacher === a.id)) return false;
      c.rooms = c.rooms.filter((x) => x !== r);
      return true;
    }
    if (cmd.kind !== 'room') return false;
    const k = c.courses.find((k) => k.id === cmd.course && k.teacher === a.id);
    if (
      !k ||
      !cmd.members.length ||
      cmd.members.some((id) => !k.members.includes(id)) ||
      c.rooms.filter((r) => r.course === k.id).length >= 60
    )
      return false;
    c.rooms.push({ id: uid, course: k.id, name: cmd.name, members: [...new Set(cmd.members)] });
    return true;
  }
  if (!c.students.some((p) => p.id === a.id)) return false;
  const j = c.journals[a.id] ?? newJournal();
  const task = 'id' in cmd ? tasks(c, a.id).find((w) => w.id === cmd.id) : undefined;
  switch (cmd.kind) {
    case 'routine':
      if ((j.routineVersion ?? null) !== cmd.before || !validRoutine(cmd.parts)) return false;
      j.routine = structuredClone(cmd.parts);
      j.routineVersion = uid;
      break;
    case 'context':
      if (cmd.enabled && !j.prefs.share) return false;
      j.shareContext = cmd.enabled;
      break;
    case 'emailTask': {
      if (!accessFor(c, a.id).email || cmd.value.url !== '' || cmd.value.subject !== 'School email')
        return false;
      const items = personalItems(j, { kind: 'own', value: cmd.value }, now, uid);
      if (!items) return false;
      j.personal.push(...items);
      break;
    }
    case 'settings':
      if (!cmd.prefs.share) delete j.shareContext;
      if (cmd.prefs.end - cmd.prefs.start < 15) return false;
      if (j.prefs.end !== cmd.prefs.end || j.prefs.start !== cmd.prefs.start) delete j.tonight;
      j.prefs = cmd.prefs;
      break;
    case 'status':
      j.signal = cmd.signal;
      j.signalDate = now.day;
      break;
    case 'release': {
      const before = j.holds.find((h) => h.id === cmd.id);
      if (!before) return false;
      return change(c, a, { kind: 'revise', before, value: null }, now, uid);
    }
    case 'hold':
    case 'revise':
    case 'shift':
    case 'log':
    case 'extend':
    case 'priority':
    case 'plan': {
      const current = tasks(c, a.id);
      const edit = projectEdit(protectedForCampus(c, a.id, now, j), current, cmd, now, uid);
      if (!edit) return false;
      if (
        (cmd.kind === 'plan' ||
          (cmd.kind === 'shift' && cmd.window) ||
          (cmd.kind === 'extend' && cmd.end > cmd.from)) &&
        arrange(edit.journal, edit.jobs, now).shortfalls.length
      )
        return false;
      delete edit.journal.school;
      c.journals[a.id] = edit.journal;
      return true;
    }
    case 'undoPlan': {
      if (!/^[0-9a-f-]{36}$/.test(cmd.batch)) return false;
      const items = j.personal.filter((t) => t.id.startsWith('plan:' + cmd.batch + ':'));
      if (!items.length || items.some((t) => j.progress[t.id] || j.finishes.some((f) => f.id === t.id)))
        return false;
      removePersonal(j, new Set(items.map((t) => t.id)));
      break;
    }
    case 'source': {
      const update = projectSource(j, cmd, now);
      if (!update) return false;
      c.journals[a.id] = update;
      return true;
    }
    case 'own': {
      const items = personalItems(j, cmd, now, uid);
      if (!items) return false;
      j.personal.push(...items);
      break;
    }
    case 'stopRepeat': {
      if (!task?.series || !j.personal.includes(task)) return false;
      const untouched = j.personal.filter(
        (w) => w.series?.id === task.series!.id && w.due >= task.due && removable(j, w, now.day),
      );
      if (!untouched.length) return false;
      removePersonal(j, new Set(untouched.map((w) => w.id)));
      break;
    }
    case 'remove':
      if (
        !task ||
        !j.personal.includes(task) ||
        task.sourceId ||
        j.finishes.some((f) => f.id === task.id) ||
        (task.series && j.progress[task.id])
      )
        return false;
      removePersonal(j, new Set([cmd.id]));
      break;
    case 'effort':
      if (!task || cmd.minutes <= (j.progress[task.id] || 0)) return false;
      j.effort[task.id] = cmd.minutes;
      if (j.personal.includes(task)) task.minutes = cmd.minutes;
      break;
    case 'focus':
    case 'complete': {
      if (!task || j.finishes.some((f) => f.id === task.id)) return false;
      const n = (j.progress[task.id] || 0) + (cmd.kind === 'focus' ? cmd.minutes : task.minutes);
      if (n < task.minutes) {
        j.progress[task.id] = n;
        break;
      }
      // Only source-backed assignments count towards the competition. Personal tasks cannot farm XP.
      j.finishes.push({ id: task.id, date: now.day, earned: !j.personal.includes(task) });
      break;
    }
    default:
      return false;
  }
  c.journals[a.id] = j;
  return true;
}
