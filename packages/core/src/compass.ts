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
export type Seat = 'student' | 'teacher' | 'admin';
export type Actor = { role: Seat; id: string; name: string };
export type Person = { id: string; name: string };
export type Course = Person & { teacher: string; members: string[] };
export type Room = Person & { course: string; members: string[] };
export type Directory = { students: Person[]; teachers: Person[]; courses: Course[] };
export type Work = {
  id: string;
  title: string;
  due: string;
  by: number;
  minutes: number;
  url: string;
  subject: string;
};
export type Imported = Work & { course: string; recipients: string[] | null };
export type Hold = {
  id: string;
  label: string;
  date: string;
  start: number;
  end: number;
  weekly: boolean;
  /** dates a weekly activity is off ("swimming is cancelled this Saturday") */
  skip?: string[];
};
export type Settings = {
  start: number;
  end: number;
  focus: number;
  place: string;
  share: boolean;
  race: boolean;
};
export type Signal = 'okay' | 'busy' | 'support' | 'off';
export type Journal = {
  discovery?: Discovery;
  prefs: Settings;
  holds: Hold[];
  personal: Work[];
  finishes: { id: string; date: string; earned: boolean }[];
  signal: Signal;
  signalDate: string;
  effort: Record<string, number>;
  progress: Record<string, number>;
  /** Task id → the first day the student wants to work on it ("move the essay to Tuesday"). */
  later?: Record<string, string>;
};
export type Compass = {
  postings?: Posting[];
  journals: Record<string, Journal>;
  rooms: Room[];
  reviews: { student: string; date: string; admin: string; outcome?: string; note?: string }[];
};
export type Campus = Directory & Compass & { work: Imported[] };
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
export const plusDay = (d: string, n: number) =>
  new Date(Date.parse(d + 'T00:00Z') + 86400000 * n).toISOString().slice(0, 10);
export const gst = (now: Date) => {
  const t = new Date(+now + 14400000);
  return { day: t.toISOString().slice(0, 10), minute: t.getUTCHours() * 60 + t.getUTCMinutes() };
};
export type Moment = ReturnType<typeof gst>;
export const clock = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const minute = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export type Slot = { date: string; at: number; end: number; task: Work };
const REST = 15,
  MIN_BLOCK = 20,
  /** minutes of planned study a day before Murshid spreads work to other days */
  DAILY = 150;
export function arrange(j: Journal, jobs: Work[], now: Moment) {
  const { start, end, focus } = j.prefs;
  const days = Array.from({ length: 31 }, (_, i) => plusDay(now.day, i));
  const blocks: Slot[] = [],
    conflicts: { task: Work; minutes: number }[] = [];
  const windows = days.map((date, i) => {
    const gaps: { at: number; end: number }[] = [];
    let at = Math.max(start, i ? 0 : Math.ceil(now.minute / 5) * 5);
    for (const h of j.holds
      .filter(
        (h) =>
          !h.skip?.includes(date) &&
          (h.date === date ||
            (h.weekly && date > h.date && (Date.parse(date) - Date.parse(h.date)) % 604800000 === 0)),
      )
      .sort((a, b) => a.start - b.start)) {
      if (h.start > at) gaps.push({ at, end: Math.min(end, h.start) });
      // a short breather after anything protected (dinner, training) before study starts again
      at = Math.max(at, h.end + REST);
    }
    if (at < end) gaps.push({ at, end });
    return { date, gaps, used: 0 };
  });
  const finished = new Set(j.finishes.map((f) => f.id));
  // Work finished today keeps the time it was planned to take today, so finishing early gives the
  // evening back instead of pulling later work forward.
  const doneToday = new Set(j.finishes.filter((f) => f.date === now.day).map((f) => f.id));
  // Teacher-set work goes first: a personal task is placed as if it were due two days later (it is
  // still planned before its real due date when there is room).
  const own = new Set(j.personal.map((w) => w.id));
  const rank = (w: Work) => (own.has(w.id) ? plusDay(w.due, 2) : w.due);
  const queue = jobs
    .filter((w) => !finished.has(w.id) || doneToday.has(w.id))
    .sort((a, b) => rank(a).localeCompare(rank(b)) || a.by - b.by || a.id.localeCompare(b.id));
  const open = queue.filter((w) => !finished.has(w.id));
  const shortest = Math.min(MIN_BLOCK, focus);
  for (const task of queue) {
    const ghost = finished.has(task.id);
    let left = task.minutes - (j.progress[task.id] || 0);
    const from = j.later?.[task.id];
    // First keep each day under a sensible load and spread work toward the due date; only if the work
    // still doesn't fit does a day go over the cap.
    for (const capped of ghost ? [true] : [true, false]) {
      for (const day of ghost ? windows.slice(0, 1) : windows) {
        const { date, gaps } = day;
        if (date > task.due || left <= 0) break;
        if (from && date < from && from <= task.due) continue;
        for (const gap of gaps) {
          const until = Math.min(gap.end, date === task.due ? task.by : 1440);
          // no study scraps: a session is at least 20 minutes unless that is all that is left
          while (left > 0 && until - gap.at >= Math.min(shortest, left)) {
            // spaced practice: the first pass gives a task one session a day, so revision spreads out
            if (capped && !ghost && blocks.some((b) => b.task === task && b.date === date)) break;
            const room = capped ? DAILY - day.used : Infinity;
            const n = Math.min(focus, until - gap.at, left, room);
            if (n < Math.min(shortest, left)) break;
            if (!ghost) blocks.push({ date, at: gap.at, end: gap.at + n, task });
            gap.at += n + 5;
            day.used += n;
            left -= n;
          }
        }
      }
    }
    if (left > 0 && !ghost) conflicts.push({ task, minutes: left });
  }
  return { blocks, conflicts, open, windows };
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
/** A status lasts the day; a request for a check-in stays open until a member of staff follows up. */
export function live(j: Journal, now: Moment, reviewed?: string): Signal {
  if (j.signalDate === now.day) return j.signal;
  if (j.signal === 'support' && j.signalDate && !(reviewed && reviewed >= j.signalDate)) return 'support';
  return 'off';
}
function tasks(c: Campus, id: string) {
  const own = c.journals[id] ?? newJournal();
  const courses = new Set(c.courses.filter((k) => k.members.includes(id)).map((k) => k.id));
  return [
    ...c.work
      .filter((w) => courses.has(w.course) && (!w.recipients || w.recipients.includes(id)))
      .map(({ course, recipients, ...w }) => ({ ...w, minutes: own.effort[w.id] ?? w.minutes })),
    ...own.personal,
  ];
}
function progress(c: Campus, p: Person, now: Moment) {
  const j = c.journals[p.id] ?? newJournal();
  const jobs = tasks(c, p.id),
    school = jobs.filter((t) => !j.personal.some((x) => x.id === t.id));
  const finished = school.filter((t) => j.finishes.some((f) => f.id === t.id)).map((t) => t.id);
  const done = finished.length;
  const base = {
    ...p,
    done,
    finished,
    total: school.length,
    review: c.reviews.find((r) => r.student === p.id)?.date,
    followUp: c.reviews.find((r) => r.student === p.id),
    signal: live(j, now, c.reviews.find((r) => r.student === p.id)?.date),
  };
  if (!j.prefs.share) return { ...base, capacity: null, load: [], planned: [] as string[], risk: 0 };
  const plan = arrange(j, jobs, now);
  const load = school
    .filter((w) => plan.open.includes(w))
    .map((w) => ({ subject: w.subject, due: w.due, minutes: w.minutes - (j.progress[w.id] || 0) }));
  const planned = school
    .filter((w) => plan.blocks.some((b) => b.task === w) && !plan.conflicts.some((x) => x.task === w))
    .map((w) => w.id);
  // Only a capped estimate for whole days leaves the scheduler. Never expose free intervals.
  let free = 0;
  const capacity = plan.windows.slice(0, 7).map(({ gaps, date }) => {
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
  return {
    ...base,
    capacity,
    load,
    planned,
    risk: plan.conflicts.filter((x) => school.includes(x.task)).length,
  };
}
export function projection(c: Campus, a: Actor, now: Moment, profile?: Profile) {
  const student = a.role === 'student',
    admin = a.role === 'admin';
  const courses = c.courses.filter((k) => admin || (student ? k.members.includes(a.id) : k.teacher === a.id));
  const peers = new Set(courses.flatMap((k) => k.members));
  const roomIds = new Set(courses.map((k) => k.id));
  if (student) {
    const journal = c.journals[a.id] ?? newJournal();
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
      journal,
      profile,
      events: studentEvents(c, a),
      jobs: tasks(c, a.id),
      reviewed: c.reviews.find((r) => r.student === a.id)?.date,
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
export type Action =
  | { kind: 'discover'; command: DiscoveryCommand }
  | { kind: 'settings'; prefs: Settings }
  | { kind: 'status'; signal: Signal }
  | { kind: 'hold'; value: Omit<Hold, 'id'> }
  | { kind: 'release' | 'complete' | 'remove' | 'deleteRoom'; id: string }
  | { kind: 'review'; id: string; outcome?: string; note?: string }
  | { kind: 'own'; value: Omit<Work, 'id'> }
  | { kind: 'focus' | 'effort'; id: string; minutes: number }
  | { kind: 'room'; course: string; name: string; members: string[] }
  | { kind: 'assign'; course: string; teacher: string };
export function change(c: Campus, a: Actor, cmd: Action, now: Moment, uid: string) {
  if (cmd.kind === 'discover') return updateDiscovery(c, a, cmd.command, now, uid, newJournal);
  if (a.role === 'admin') {
    if (cmd.kind === 'assign') {
      const k = c.courses.find((k) => k.id === cmd.course);
      if (k && c.teachers.some((p) => p.id === cmd.teacher)) {
        k.teacher = cmd.teacher;
        return true;
      }
    }
    if (cmd.kind === 'review' && c.students.some((p) => p.id === cmd.id)) {
      c.reviews = [
        {
          student: cmd.id,
          date: now.day,
          admin: a.name || a.id,
          ...(cmd.outcome ? { outcome: cmd.outcome.slice(0, 60) } : {}),
          ...(cmd.note ? { note: cmd.note.slice(0, 280) } : {}),
        },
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
    case 'settings':
      if (cmd.prefs.end - cmd.prefs.start < 15) return false;
      j.prefs = cmd.prefs;
      break;
    case 'status':
      j.signal = cmd.signal;
      j.signalDate = now.day;
      // a new request for a check-in reopens it, even if staff followed up earlier today
      if (cmd.signal === 'support') c.reviews = c.reviews.filter((r) => r.student !== a.id);
      break;
    case 'hold':
      if (cmd.value.start >= cmd.value.end || cmd.value.date < now.day || j.holds.length >= 500) return false;
      j.holds.push({ ...cmd.value, id: uid });
      break;
    case 'release':
      j.holds = j.holds.filter((h) => h.id !== cmd.id);
      break;
    case 'own':
      if (cmd.value.due < now.day || j.personal.length >= 300) return false;
      j.personal.push({ ...cmd.value, id: uid });
      break;
    case 'remove':
      j.personal = j.personal.filter((w) => w.id !== cmd.id);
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
