// Shared by the personal planner and the save boundary. No sample dates or roles.
export type Entry = { id: string; title: string; date: string; start: number; end: number; study: boolean };
export type CalendarData = { handle: string; revision: number; events: Entry[] };
export type Intent = {
  kind: 'add' | 'move' | 'remove' | 'study' | 'overview';
  title: string;
  date: string;
  start: string;
  end: string;
  minutes: number;
};
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const d = new Date(value + 'T12:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === value;
}
export function legalTitle(t: unknown): t is string {
  return (
    typeof t === 'string' &&
    t.trim() !== '' &&
    t.length <= 72 &&
    !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(t)
  );
}
export function validHandle(s: unknown): s is string {
  return typeof s === 'string' && /^[a-z][a-z0-9_]{3,23}$/.test(s);
}
export function tidyEvents(events: unknown): Entry[] | undefined {
  if (!Array.isArray(events) || events.length > 150) return;
  const rows: Entry[] = [];
  const used = new Set<string>();
  for (const e of events) {
    if (!e || typeof e !== 'object' || Object.keys(e).length !== 6) return;
    const { id, title, date, start, end, study } = e;
    if (
      typeof id !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(id) ||
      used.has(id) ||
      !legalTitle(title) ||
      !isDay(date) ||
      typeof study !== 'boolean' ||
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end > 1440 ||
      end <= start
    )
      return;
    used.add(id);
    rows.push({ id, title: title.trim(), date, start, end, study });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  if (rows.some((r, i) => i > 0 && rows[i - 1].date === r.date && rows[i - 1].end > r.start)) return;
  return rows;
}
