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
};
export type Compass = {
  postings?: Posting[];
  journals: Record<string, Journal>;
  rooms: Room[];
  reviews: { student: string; date: string; admin: string }[];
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
          h.date === date ||
          (h.weekly && date > h.date && (Date.parse(date) - Date.parse(h.date)) % 604800000 === 0),
      )
      .sort((a, b) => a.start - b.start)) {
      if (h.start > at) gaps.push({ at, end: Math.min(end, h.start) });
      at = Math.max(at, h.end);
    }
    if (at < end) gaps.push({ at, end });
    return { date, gaps };
  });
  const finished = new Set(j.finishes.map((f) => f.id));
  const open = jobs
    .filter((w) => !finished.has(w.id))
    .sort((a, b) => a.due.localeCompare(b.due) || a.by - b.by || a.id.localeCompare(b.id));
  for (const task of open) {
    let left = task.minutes - (j.progress[task.id] || 0);
    for (const { date, gaps } of windows) {
      if (date > task.due || left <= 0) break;
      for (const gap of gaps) {
        const until = Math.min(gap.end, date === task.due ? task.by : 1440);
        while (left > 0 && until - gap.at >= Math.min(5, left)) {
          const n = Math.min(focus, until - gap.at, left);
          blocks.push({ date, at: gap.at, end: gap.at + n, task });
          gap.at += n + 5;
          left -= n;
        }
      }
    }
    if (left > 0) conflicts.push({ task, minutes: left });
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
export type ProposedTask = Pick<Work, 'title' | 'due' | 'by' | 'minutes'>;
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
export type Action =
  | PlanAction
  | { kind: 'undoPlan'; batch: string }
  | { kind: 'discover'; command: DiscoveryCommand }
  | { kind: 'settings'; prefs: Settings }
  | { kind: 'status'; signal: Signal }
  | { kind: 'hold'; value: Omit<Hold, 'id'> }
  | { kind: 'release' | 'complete' | 'remove' | 'review' | 'deleteRoom'; id: string }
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
    case 'settings':
      if (cmd.prefs.end - cmd.prefs.start < 15) return false;
      j.prefs = cmd.prefs;
      break;
    case 'status':
      j.signal = cmd.signal;
      j.signalDate = now.day;
      break;
    case 'hold':
      if (cmd.value.start >= cmd.value.end || cmd.value.date < now.day || j.holds.length >= 500) return false;
      j.holds.push({ ...cmd.value, id: uid });
      break;
    case 'release':
      j.holds = j.holds.filter((h) => h.id !== cmd.id);
      break;
    case 'plan': {
      // All or nothing, including retries. A suggested plan may only create private work.
      if (
        !/^[0-9a-f-]{36}$/.test(cmd.batch) ||
        !cmd.tasks.length ||
        cmd.tasks.length > 4 ||
        j.personal.length + cmd.tasks.length > 300
      )
        return false;
      const items = planItems(cmd);
      const current = tasks(c, a.id);
      if (
        items.some(
          (t) =>
            !t.title ||
            t.title.length > 100 ||
            !Number.isInteger(t.minutes) ||
            t.minutes < 5 ||
            t.minutes > 600 ||
            !Number.isInteger(t.by) ||
            t.by < 0 ||
            t.by > 1439 ||
            !/^\d{4}-\d{2}-\d{2}$/.test(t.due) ||
            !Number.isFinite(Date.parse(t.due)) ||
            plusDay(t.due, 0) !== t.due ||
            t.due < now.day ||
            t.due > plusDay(now.day, 30) ||
            current.some((w) => w.id === t.id) ||
            j.finishes.some((f) => f.id === t.id),
        )
      )
        return false;
      if (arrange(j, [...current, ...items], now).conflicts.length) return false;
      j.personal.push(...items);
      break;
    }
    case 'undoPlan': {
      if (!/^[0-9a-f-]{36}$/.test(cmd.batch)) return false;
      const items = j.personal.filter((t) => t.id.startsWith('plan:' + cmd.batch + ':'));
      if (!items.length || items.some((t) => j.progress[t.id] || j.finishes.some((f) => f.id === t.id)))
        return false;
      j.personal = j.personal.filter((t) => !items.includes(t));
      break;
    }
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
