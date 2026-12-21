import ICAL from 'ical.js';
import Papa from 'papaparse';
import {
  civilDay,
  gst,
  plusDay,
  priorities,
  weekday,
  type Priority,
  type SourceEvent,
  type SourceMode,
  type SourceTask,
} from '@murshid/core/compass';

export type ImportOptions = {
  day: string;
  mode: SourceMode;
  allDay: boolean;
  showNames: boolean;
};
export type CalendarRows = {
  through: string;
  events: SourceEvent[];
  tasks: SourceTask[];
  skipped: number;
  outside: number;
  defaulted: number;
  allDaySkipped: number;
};
export const fileLimit = 2 * 1024 * 1024;
const M = 60000,
  H = 60 * M,
  DAY = 24 * H;
const midnight = (date: string) => Date.parse(date + 'T00:00:00+04:00');
type Component = InstanceType<typeof ICAL.Component>;
type Time = InstanceType<typeof ICAL.Time>;
const name = (x: unknown) =>
  String(x ?? '')
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ')
    .trim()
    .slice(0, 100);
const field = (c: Component, key: string) => String(c.getFirstPropertyValue(key) ?? '').trim();
const tz = (c: Component, key: string) => String(c.getFirstProperty(key)?.getParameter('tzid') ?? '');
const bad = (message: string): never => {
  throw new Error(message);
};
const aliases: Record<string, string> = {
  'Arabian Standard Time': 'Asia/Dubai',
  'Arab Standard Time': 'Asia/Riyadh',
  'GMT Standard Time': 'Europe/London',
  'India Standard Time': 'Asia/Kolkata',
  'Eastern Standard Time': 'America/New_York',
  'Pacific Standard Time': 'America/Los_Angeles',
  'Central Standard Time': 'America/Chicago',
  'W. Europe Standard Time': 'Europe/Berlin',
};
const formats = new Map<string, Intl.DateTimeFormat>();
function wallTime(wall: number, zone: string) {
  if (!zone || zone === 'Asia/Dubai') return wall - 4 * H;
  if (zone === 'UTC' || zone === 'Z') return wall;
  const key = aliases[zone] ?? zone;
  let format = formats.get(key);
  if (!format) {
    try {
      format = new Intl.DateTimeFormat('en-GB', {
        timeZone: key,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
      formats.set(key, format);
    } catch {
      return bad('timezone');
    }
  }
  let at = wall;
  // Resolve the wall clock on *each date*, including offsets that change with DST.
  for (let i = 0; i < 4; i++) {
    const parts = Object.fromEntries(format.formatToParts(at).map((p) => [p.type, Number(p.value)]));
    const delta =
      wall - Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    if (!delta) return at;
    at += delta;
  }
  return bad('timezone');
}
function millis(t: Time, zone: string) {
  if (!t || !(t instanceof ICAL.Time)) return bad('date');
  if (!t.isDate && t.zone.tzid !== 'floating') return t.toUnixTime() * 1000;
  const wall = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
  return wallTime(wall, t.isDate ? '' : zone);
}
const digest = async (value: string) => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes, 0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
};

function collector(o: ImportOptions) {
  const rows: CalendarRows = {
    through: plusDay(o.day, 62),
    events: [],
    tasks: [],
    skipped: 0,
    outside: 0,
    defaulted: 0,
    allDaySkipped: 0,
  };
  const from = midnight(o.day),
    until = midnight(plusDay(rows.through, 1));
  const keys = new Map<string, string>();
  function unique(row: SourceEvent | SourceTask) {
    const json = JSON.stringify(row);
    if (keys.has(row.key)) {
      if (json !== keys.get(row.key)) bad('duplicate');
      rows.skipped++;
      return false;
    }
    keys.set(row.key, json);
    return true;
  }
  function event(key: string, title: string, start: number, end: number, allDay = false) {
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return bad('time');
    if (start >= until || end <= from) {
      rows.outside++;
      return;
    }
    if (allDay && !o.allDay) {
      rows.allDaySkipped++;
      return;
    }
    for (let at = Math.max(from, start); at < Math.min(end, until);) {
      const date = gst(new Date(at)).day;
      const next = midnight(date) + DAY;
      const row = {
        key: key + '|' + date,
        date,
        start: Math.floor((at - midnight(date)) / M),
        end: Math.ceil((Math.min(end, next) - midnight(date)) / M),
        label: o.showNames ? name(title) : '',
      };
      if (unique(row)) rows.events.push(row);
      if (rows.events.length > 600) bad('limit');
      at = next;
    }
  }
  function task(
    key: string,
    title: string,
    at: number,
    duration: number | undefined,
    priority: Priority,
    recurring = false,
    release?: number,
  ) {
    if (!Number.isFinite(at)) return bad('date');
    if (at >= until || at < from) {
      rows.outside++;
      return;
    }
    if (!name(title)) return bad('title');
    const { day: due, minute: by } = gst(new Date(at));
    if (release !== undefined && (!Number.isFinite(release) || release >= at)) return bad('release');
    const minutes = duration ?? 30;
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 600) return bad('minutes');
    const row = {
      key,
      title: name(title),
      due,
      by,
      minutes,
      priority,
      ...(recurring ? { recurring: true } : {}),
      ...(release !== undefined ? { available: gst(new Date(release)) } : {}),
    };
    if (unique(row)) {
      rows.tasks.push(row);
      if (!duration) rows.defaulted++;
    }
    if (rows.tasks.length > 150) bad('limit');
  }
  return { rows, until, event, task };
}
type Collector = ReturnType<typeof collector>;

function readICS(raw: string, o: ImportOptions, out: Collector) {
  if (!/END:VCALENDAR\s*$/i.test(raw) || raw.includes('\0')) return bad('format');
  for (const m of raw.matchAll(
    /^(?:DTSTART|DTEND|DUE|RECURRENCE-ID)(?:;[^:\r\n]*)?:(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)Z?)?\s*$/gim,
  )) {
    if (
      !civilDay(m[1] + '-' + m[2] + '-' + m[3]) ||
      Number(m[4]) > 23 ||
      Number(m[5]) > 59 ||
      Number(m[6]) > 59
    )
      return bad('date');
  }
  const calendar = new ICAL.Component(ICAL.parse(raw));
  if (calendar.name !== 'vcalendar') return bad('format');
  const rows = calendar.getAllSubcomponents().filter((c) => c.name === 'vevent' || c.name === 'vtodo');
  if (rows.length > 12000) return bad('limit');
  const cancelled = (c: Component) =>
    ['CANCELLED', 'COMPLETED'].includes(field(c, 'status').toUpperCase()) || c.hasProperty('completed');
  const byUid = new Map<string, Map<string, Component>>();
  for (const c of rows) {
    if (o.mode !== 'tasks' && c.name === 'vtodo') {
      out.rows.skipped++;
      continue;
    }
    const uid = field(c, 'uid');
    if (!uid || uid.length > 2048) return bad('uid');
    const group = byUid.get(uid) ?? new Map<string, Component>();
    const exception = field(c, 'recurrence-id');
    const before = group.get(exception);
    if (!before || Number(field(before, 'sequence')) <= Number(field(c, 'sequence'))) group.set(exception, c);
    byUid.set(uid, group);
  }
  if (field(calendar, 'method').toUpperCase() === 'CANCEL') return bad('partial');
  let iteration = 0;
  for (const [uid, group] of byUid) {
    const master = group.get('');
    if (!master) return bad('partial');
    if (cancelled(master)) {
      out.rows.skipped++;
      continue;
    }
    const startName = master.hasProperty('dtstart') ? 'dtstart' : 'due';
    const first = master.getFirstPropertyValue(startName) as Time;
    if (!first && master.name === 'vtodo') {
      out.rows.skipped++;
      continue;
    }
    if (!first) return bad('date');
    const zone = tz(master, startName) || field(calendar, 'x-wr-timezone');
    const isRecurring = master.hasProperty('rrule') || master.hasProperty('rdate');
    if (
      master
        .getAllProperties('rrule')
        .some((r) => /FREQ=(SECONDLY|MINUTELY|HOURLY)/i.test(String(r.getFirstValue())))
    )
      return bad('frequency');
    const excluded = new Set<number>();
    const override = (c: Component, time: Time, key: string) => {
      if (cancelled(c)) {
        out.rows.skipped++;
        return;
      }
      const startProp = c.hasProperty('dtstart') ? 'dtstart' : 'due';
      const z = tz(c, startProp) || zone;
      const at = millis(time, z);
      const base = c.getFirstPropertyValue(startProp) as Time;
      const title = field(c, 'summary') || field(master, 'summary');
      const duration = c.getFirstPropertyValue('duration');
      if (o.mode === 'tasks') {
        const due = c.getFirstPropertyValue('due') as Time | null;
        const todo = c.name === 'vtodo';
        const start = todo && c.hasProperty('dtstart');
        if (todo && !due && !(duration instanceof ICAL.Duration && start)) {
          out.rows.skipped++;
          return;
        }
        const offset = due
          ? millis(due, tz(c, 'due') || z) - millis(base, z)
          : todo && duration instanceof ICAL.Duration
            ? duration.toSeconds() * 1000
            : 0;
        const dateOnly = due ? due.isDate : !todo && time.isDate;
        const deadline = at + offset + (dateOnly ? 20 * H : 0);
        const level = Number(field(c, 'priority'));
        const p: Priority =
          level === 1 ? 'asap' : level > 1 && level <= 4 ? 'high' : level >= 6 ? 'low' : 'medium';
        const length = duration instanceof ICAL.Duration ? Math.ceil(duration.toSeconds() / 60) : undefined;
        out.task(key, title, deadline, length, p, isRecurring, start ? at : undefined);
        return;
      }
      if (
        field(c, 'transp').toUpperCase() === 'TRANSPARENT' ||
        field(c, 'x-microsoft-cdo-busystatus').toUpperCase() === 'FREE'
      ) {
        out.rows.skipped++;
        return;
      }
      const end = c.getFirstPropertyValue('dtend') as Time | null;
      if (!end && !duration && !time.isDate) {
        out.rows.skipped++;
        return;
      }
      let span = time.isDate ? DAY : 0;
      if (end) span = millis(end, tz(c, 'dtend') || z) - millis(base, z);
      else if (duration instanceof ICAL.Duration) span = duration.toSeconds() * 1000;
      out.event(key, title, at, at + span, time.isDate);
    };
    // Overrides replace the original recurrence even if the new start falls on a different day.
    for (const [exception, c] of group) {
      if (!exception) continue;
      const stamp = c.getFirstPropertyValue('recurrence-id') as Time;
      const original = millis(stamp, tz(c, 'recurrence-id') || zone);
      if (c.getFirstProperty('recurrence-id')?.getParameter('range')) return bad('frequency');
      excluded.add(original);
      if (!cancelled(c))
        override(
          c,
          (c.getFirstPropertyValue('dtstart') ?? c.getFirstPropertyValue('due')) as Time,
          uid + '|' + original,
        );
      else out.rows.skipped++;
    }
    if (!isRecurring) {
      override(master, first, uid);
      continue;
    }
    // A file may add specific dates without a recurrence rule. In that case
    // RecurExpansion enumerates RDATE alone, so include DTSTART unless excluded.
    if (!master.hasProperty('rrule')) {
      const firstAt = millis(first, zone);
      for (const prop of master.getAllProperties('exdate')) {
        for (const t of prop.getValues())
          if (t instanceof ICAL.Time) excluded.add(millis(t, String(prop.getParameter('tzid') || zone)));
      }
      if (!excluded.has(firstAt)) override(master, first, uid + '|' + firstAt);
      excluded.add(firstAt);
    }
    const iter = new ICAL.RecurExpansion({ component: master, dtstart: first });
    for (let t = iter.next(); t; t = iter.next()) {
      if (++iteration > 60000) return bad('limit');
      const unix = millis(t, zone);
      if (unix >= out.until) break;
      if (!excluded.has(unix)) override(master, t, uid + '|' + unix);
    }
  }
}

function csvDate(value: string, time: string, zone: string, defaultTime = '20:00') {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}:\d\d)(?::\d\d)?(Z|[+-]\d\d:\d\d)?)?$/);
  if (!match || !civilDay(match[1])) return bad('date');
  const hhmm = (time || match[2] || defaultTime).padStart(5, '0');
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hhmm)) return bad('time');
  const date = match[1] + 'T' + hhmm + ':00';
  return match[3] ? Date.parse(date + match[3]) : wallTime(Date.parse(date + 'Z'), zone);
}
function readCSV(raw: string, o: ImportOptions, out: Collector) {
  const parsed = Papa.parse<Record<string, string>>(raw, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.toLowerCase().trim().replaceAll(' ', '_'),
    transform: (v) => v.trim(),
  });
  if (parsed.errors.length || parsed.data.length > 5000 || !parsed.meta.fields?.length) return bad('csv');
  const fields = parsed.meta.fields;
  const work = o.mode === 'tasks';
  const todoist = fields.includes('content') && fields.includes('type');
  if (
    work
      ? !fields.some((h) => ['task', 'title', 'content'].includes(h)) ||
        !fields.some((h) => ['date', 'due', 'deadline'].includes(h))
      : !['date', 'start', 'end'].every((h) => fields.includes(h))
  )
    return bad('columns');
  for (const r of parsed.data) {
    if (work) {
      if (todoist && r.type.toLowerCase() !== 'task') {
        out.rows.skipped++;
        continue;
      }
      if (/^(true|yes|done|1|completed|cancelled)$/i.test(r.completed || r.status)) {
        out.rows.skipped++;
        continue;
      }
      const due = r.deadline || r.due || r.date;
      if (!due) {
        out.rows.skipped++;
        continue;
      }
      const title = r.task || r.title || r.content;
      const key = r.id || title?.toLowerCase();
      const at = csvDate(due, r.time, r.timezone);
      const number = r.minutes || r.duration;
      const length = number && !/^none$/i.test(number) ? Number(number) : undefined;
      if (r.duration_unit && !/^(?:minutes?|none)$/i.test(r.duration_unit)) return bad('minutes');
      const rawPriority = (r.priority || 'medium').toLowerCase().replace(/^p([1-4])$/, '$1');
      const rank = priorities[Number(rawPriority) - 1] ?? priorities.find((p) => p === rawPriority);
      if (!rank || !key) return bad('csv');
      const start = r.start || (r.deadline && r.date);
      const release = start ? csvDate(start, '', r.timezone, '00:00') : undefined;
      out.task(key, title, at, length, rank, false, release);
    } else {
      const title = r.class || r.title || r.event || '';
      if (!civilDay(r.date) || !r.start || !r.end) return bad('date');
      const rule = (r.repeat || 'once').toLowerCase();
      if (!['once', 'weekly', 'daily', 'weekdays', 'fortnightly', 'biweekly'].includes(rule))
        return bad('frequency');
      if (r.until && (!civilDay(r.until) || r.until < r.date)) return bad('date');
      const every = rule === 'weekly' ? 7 : ['biweekly', 'fortnightly'].includes(rule) ? 14 : 1;
      const diff = Math.floor((midnight(o.day) - midnight(r.date)) / DAY);
      const first = rule === 'once' ? r.date : plusDay(r.date, Math.max(0, Math.floor(diff / every)) * every);
      const last =
        rule === 'once' ? r.date : r.until && r.until < out.rows.through ? r.until : out.rows.through;
      for (let date = first; date <= last; date = plusDay(date, every)) {
        if (rule === 'weekdays' && weekday(date) > 5) continue;
        out.event(
          r.id || [title, r.date, r.start].join('|'),
          title,
          csvDate(date, r.start, ''),
          csvDate(date, r.end, ''),
        );
        if (rule === 'once') break;
      }
    }
  }
}

export async function parseCalendar(text: string, o: ImportOptions): Promise<CalendarRows> {
  if (!text || text.length > fileLimit || !civilDay(o.day)) return bad('limit');
  const raw = text.trim();
  const out = collector(o);
  if (/^BEGIN:VCALENDAR/i.test(raw)) readICS(raw, o, out);
  else readCSV(raw, o, out);
  // A calendar UID may contain a student's email. Never store it or the full export.
  await Promise.all(
    [...out.rows.tasks, ...out.rows.events].map(async (row) => {
      row.key = await digest(row.key);
    }),
  );
  out.rows.events.sort(
    (a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.key.localeCompare(b.key),
  );
  out.rows.tasks.sort((a, b) => a.due.localeCompare(b.due) || a.by - b.by || a.key.localeCompare(b.key));
  return out.rows;
}
