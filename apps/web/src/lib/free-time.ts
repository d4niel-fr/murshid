import type { PlannerBlock, UserState } from './merge';
import type { Task } from './types';

export const OPEN = 15 * 60;
export const CLOSE = 21 * 60;
export const clock = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
type Slot = { start: number; end: number };
const parseTime = (time?: string) =>
  time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : null;

// A teacher post has an assignment record and a separately scheduled work session.
// Only the session occupies study time. Keep reminders as short calendar holds.
export function dayPlan(
  tasks: Task[],
  user: Pick<UserState, 'planner' | 'plannerDone' | 'taskDone'>,
  date: string,
  now: number,
  duration: number,
) {
  const occupied: Slot[] = [];
  let minutes = 0,
    unknown = 0,
    untimed = 0;
  const add = (time: string | undefined, length: number | undefined, work: boolean) => {
    const start = parseTime(time);
    if (work && length && length > 0) minutes += length;
    if (!length || length <= 0) unknown++;
    if (start === null) {
      untimed++;
      return;
    }
    occupied.push({ start, end: start + (length && length > 0 ? length : 30) });
  };
  const pending = tasks.filter((t) => !(user.taskDone[t.id] ?? t.done));
  const work: Task[] = [];
  for (const t of pending) {
    if (t.id.startsWith('school-')) continue;
    const reminder = /^auto-.*-reminder$/.test(t.id);
    if (!reminder) work.push(t);
    add(t.due, t.minutes, !reminder);
  }
  let saved: PlannerBlock | undefined;
  for (const b of user.planner) {
    if (b.date !== date || user.plannerDone[b.id]) continue;
    const rest = b.id.startsWith('rest-');
    if (rest && (parseTime(b.start) ?? 0) + b.minutes > now) saved = b;
    else add(b.start, b.minutes, !rest);
  }
  occupied.sort((a, b) => a.start - b.start);
  const round = (time: number) => Math.ceil(time / 5) * 5;
  let cursor = round(Math.max(OPEN, now));
  for (const block of occupied) {
    if (cursor + duration <= block.start) break;
    cursor = round(Math.max(cursor, block.end));
  }
  const slot = saved ? parseTime(saved.start) : cursor + duration <= CLOSE ? cursor : null;
  const end = slot === null ? null : slot + (saved?.minutes ?? duration);
  const conflict = slot !== null && end !== null && occupied.some((b) => b.start < end && b.end > slot);
  return { minutes, unknown, untimed, occupied, saved, slot, end, conflict, work };
}
