export type Role = 'student' | 'teacher' | 'admin';
export type Profile = {
  name: string;
  group: string;
  subjects: string;
  interests: string;
  start: string;
  end: string;
  place: string;
  activity: string;
  from: string;
  to: string;
  days: number[];
};
export type Work = {
  id: string;
  owner: Role;
  title: string;
  group: string;
  date: string;
  minutes: number;
  subject: string;
  resource: string;
  done?: boolean;
  handin?: string;
  feedback?: string;
};
export type Space = { profiles: Partial<Record<Role, Profile>>; tasks: Work[]; classes: string[] };
export type Block = { date: string; at: number; end: number; task: Work };
export type Schedule = {
  blocks: Block[];
  conflicts: { task: Work; minutes: number }[];
  closed: { date: string; at: number; end: number; title: string }[];
};
export const blank = (): Space => ({ profiles: {}, tasks: [], classes: [] });
export const blankProfile = (): Profile => ({
  name: '',
  group: '',
  subjects: '',
  interests: '',
  start: '',
  end: '',
  place: '',
  activity: '',
  from: '',
  to: '',
  days: [],
});
const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) =>
  d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const dayAfter = (day: string, n: number) => {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
export const time = (n: number) => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
export const mins = (str: string) => Number(str.slice(0, 2)) * 60 + Number(str.slice(3));
export const pretty = (d: string, ar = false) =>
  new Date(d + 'T12:00:00').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
export const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const visible = (space: Space, role: Role) =>
  space.tasks
    .filter((w) => {
      if (role === 'admin') return w.owner !== 'student';
      if (role === 'student' && w.owner === 'student') return true;
      return w.owner !== 'student' && same(w.group, space.profiles[role]?.group || '');
    })
    .sort((a, b) => a.date.localeCompare(b.date));
export function schedule(profile: Profile, work: Work[], now = new Date()): Schedule {
  const today = dayKey(now);
  const blocks: Block[] = [],
    closed: Schedule['closed'] = [],
    conflicts: Schedule['conflicts'] = [];
  const slots: { date: string; at: number; end: number }[] = [];
  const open = mins(profile.start),
    end = mins(profile.end);
  const longest = work.reduce(
    (n, w) => Math.max(n, Math.ceil((Date.parse(w.date) - Date.parse(today)) / 86400000)),
    6,
  );
  for (let i = 0; i <= Math.min(longest, 90); i++) {
    const date = dayAfter(today, i);
    const start = i ? open : Math.max(open, 5 * Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5));
    const day = new Date(date + 'T12:00:00').getDay();
    if (profile.activity && profile.days.includes(day)) {
      const a = mins(profile.from),
        b = mins(profile.to);
      closed.push({ date, at: a, end: b, title: profile.activity });
      if (start < Math.min(a, end)) slots.push({ date, at: start, end: Math.min(a, end) });
      if (Math.max(b, start) < end) slots.push({ date, at: Math.max(b, start), end });
    } else if (start < end) slots.push({ date, at: start, end });
  }
  // Earlier deadlines first. School dates are morning exams, homework is due by the end of the day.
  const cutoff = (w: Work) => (w.owner === 'admin' ? dayAfter(w.date, -1) : w.date);
  for (const task of work
    .filter((t) => !t.done && !t.handin)
    .sort((a, b) => cutoff(a).localeCompare(cutoff(b)))) {
    let left = task.minutes;
    for (const slot of slots) {
      if (slot.date > cutoff(task) || !left) break;
      while (slot.end > slot.at && left) {
        const count = Math.min(left, slot.end - slot.at, 45);
        if (count < Math.min(10, left)) break;
        blocks.push({ task, date: slot.date, at: slot.at, end: slot.at + count });
        left -= count;
        slot.at += count + 5;
      }
    }
    if (left) conflicts.push({ task, minutes: left });
  }
  blocks.sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
  return { blocks, closed, conflicts };
}
export function fit(space: Space, group: string, minutes: number, date: string, now: Date) {
  const student = space.profiles.student;
  if (!student || !same(group, student.group)) return null;
  const test: Work = {
    title: '',
    id: 'draft',
    group,
    date,
    minutes,
    subject: '',
    resource: '',
    owner: 'teacher',
  };
  const list = visible(space, 'student');
  const before = schedule(student, list, now),
    after = schedule(student, [...list, test], now);
  const lost = (p: Schedule) => p.conflicts.reduce((sum, x) => sum + x.minutes, 0);
  return lost(after) <= lost(before) && !after.conflicts.some((c) => c.task.id === 'draft');
}
export const KEY = 'murshid:desk:v1';
export function readSpace(): Space {
  const source = localStorage.getItem(KEY);
  if (!source) return blank();
  const data = JSON.parse(source);
  if (!data.profiles || !Array.isArray(data.classes) || !Array.isArray(data.tasks))
    throw Error('Invalid saved space');
  return data;
}
export function resourceLink(v: string) {
  try {
    const u = new URL(v);
    if (['http:', 'https:'].includes(u.protocol) && !u.username && !u.password) return u.href;
  } catch {}
  return '';
}
export type Topic =
  'name' | 'class' | 'subjects' | 'interests' | 'hours' | 'place' | 'commitment' | 'school' | 'teacher';
export type Draft = { title?: string; date?: string; minutes?: number };
export type Answer = {
  source: 'rules' | 'model';
  reason?: string;
  text?: string;
  action?: 'add' | 'pdf' | 'calendar' | 'setup' | 'plan' | 'none';
  draft?: Draft;
};
export async function ask(
  role: Role,
  ar: boolean,
  params: {
    topic?: Topic;
    message?: string;
    schedule?: string[];
    history?: { who: 'me' | 'bot'; text: string }[];
  },
  signal?: AbortSignal,
): Promise<Answer> {
  try {
    const response = await fetch('/api/manager', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, language: ar ? 'ar' : 'en', today: dayKey(), ...params }),
      signal: signal ?? AbortSignal.timeout(14000),
    });
    if (response.ok) return await response.json();
  } catch {}
  return { source: 'rules', reason: 'unavailable' };
}
