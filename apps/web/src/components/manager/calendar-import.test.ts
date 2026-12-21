import { describe, it, expect } from 'vitest';
import { parseCalendar, type ImportOptions } from './calendar-import';
const settings: ImportOptions = { mode: 'busy', day: '2026-12-21', allDay: false, showNames: false };
const calendar = (...entries: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', ...entries, 'END:VCALENDAR'].join('\r\n');
const event = (uid: string, ...fields: string[]) =>
  ['BEGIN:VEVENT', 'UID:' + uid, ...fields, 'END:VEVENT'].join('\r\n');
const start = 'DTSTART:20261221T120000Z',
  end = 'DTEND:20261221T124500Z';
const read = (raw: string, opts: Partial<ImportOptions> = {}) => parseCalendar(raw, { ...settings, ...opts });
describe('private calendar normalization', () => {
  it('keeps opaque stable keys, no description, attendees, meeting link or title by default', async () => {
    const raw = calendar(
      event(
        'sam@example.test',
        start,
        end,
        'SUMMARY:Private appointment',
        'DESCRIPTION:Visiting clinic',
        'ATTENDEE:mailto:someone@example.test',
        'URL:https://example.test/token',
      ),
    );
    const rows = await read(raw);
    expect(rows.events).toMatchObject([{ date: settings.day, start: 960, end: 1005, label: '' }]);
    expect(JSON.stringify(rows)).not.toMatch(/@|Private|clinic|token/);
    expect((await read(raw, { showNames: true })).events).toEqual([
      { ...rows.events[0], label: 'Private appointment' },
    ]);
  });
  it('expands a fortnightly rotation with one exclusion, a cancellation and a moved exception', async () => {
    const key = 'Friday class';
    const raw = calendar(
      event(key, start, end, 'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=5', 'EXDATE:20270104T120000Z'),
      event(key, 'RECURRENCE-ID:20270118T120000Z', 'STATUS:CANCELLED'),
      event(key, 'RECURRENCE-ID:20270201T120000Z', 'DTSTART:20270202T123000Z', 'DURATION:PT40M'),
    );
    const { events } = await read(raw);
    expect(events.map((r) => [r.date, r.start, r.end])).toEqual([
      ['2026-12-21', 960, 1005],
      ['2027-02-02', 990, 1030],
      ['2027-02-15', 960, 1005],
    ]);
  });
  it('uses a native timezone on both sides of a daylight-saving transition', async () => {
    const raw = calendar(
      event(
        'p',
        'DTSTART;TZID=America/New_York:20260306T080000',
        'DTEND;TZID=America/New_York:20260306T090000',
        'RRULE:FREQ=WEEKLY;COUNT=2',
      ),
    );
    expect((await read(raw, { day: '2026-03-01' })).events.map((x) => x.start)).toEqual([1020, 960]);
  });
  it('ignores free and cancelled events and treats all-day events as opt-in', async () => {
    const raw = calendar(
      event('a', start, end, 'TRANSP:TRANSPARENT'),
      event('b', start, end, 'STATUS:CANCELLED'),
      event('c', 'DTSTART;VALUE=DATE:20261222', 'DTEND;VALUE=DATE:20261224'),
    );
    expect(await read(raw)).toMatchObject({ events: [], skipped: 2, allDaySkipped: 1 });
    expect((await read(raw, { allDay: true })).events).toMatchObject([
      { date: '2026-12-22', start: 0, end: 1440 },
      { date: '2026-12-23', start: 0, end: 1440 },
    ]);
  });
  it('splits overnight commitments and does not duplicate reissued UIDs', async () => {
    const row = event('night', 'DTSTART:20261221T233000', 'DURATION:PT1H');
    const { events } = await read(calendar(row, row));
    expect(events).toMatchObject([
      { date: settings.day, start: 1410, end: 1440 },
      { date: '2026-12-22', start: 0, end: 30 },
    ]);
  });
  it('supports a finite VTIMEZONE definition, RDATE and exceptions', async () => {
    const tz = [
      'BEGIN:VTIMEZONE',
      'TZID:My Clock',
      'BEGIN:STANDARD',
      'DTSTART:19700101T000000',
      'TZOFFSETFROM:+0530',
      'TZOFFSETTO:+0530',
      'END:STANDARD',
      'END:VTIMEZONE',
    ].join('\r\n');
    const rows = await read(
      calendar(
        tz,
        event(
          'lab',
          'DTSTART;TZID=My Clock:20261222T090000',
          'DURATION:PT50M',
          'RDATE;TZID=My Clock:20261224T090000',
        ),
      ),
    );
    expect(rows.events.map((r) => [r.date, r.start])).toEqual([
      ['2026-12-22', 450],
      ['2026-12-24', 450],
    ]);
  });
  it('refuses dangerous expansion, unknown zones and partial updates', async () => {
    for (const raw of [
      '<html>sign in</html>',
      calendar(event('a', end, 'DTEND:20261221T100000Z')),
      calendar(event('a', start, end, 'RRULE:FREQ=SECONDLY')),
      calendar(event('b', 'DTSTART;TZID=Unknown/Nowhere:20261221T100000', end)),
      calendar('METHOD:CANCEL', event('c', start, end)),
      calendar(event('test', start, end)).slice(0, -8),
    ]) {
      await expect(read(raw)).rejects.toThrow();
    }
  });
  it('imports repeating lessons in alternating weeks and rejects invalid end times', async () => {
    const input =
      'Class,Date,Start,End,Repeat,Until\nPhysics,2026-12-21,08:00,08:50,biweekly,2027-01-18\nArt,2026-12-28,08:00,08:50,biweekly,2027-01-18';
    const { events } = await read(input, { mode: 'classes', showNames: true });
    expect(events.map((x) => x.label)).toEqual(['Physics', 'Art', 'Physics', 'Art', 'Physics']);
    await expect(read(input.replace('08:50', '07:40'))).rejects.toThrow('time');
  });
});
describe('task imports', () => {
  const tasks = { mode: 'tasks' } as const;
  it('uses a VTODO due time, transparent VEVENT assignment, defaults and completed-state filtering', async () => {
    const raw = calendar(
      'BEGIN:VTODO\nUID:b\nSUMMARY:Lab\nDUE:20261222T050000Z\nPRIORITY:1\nEND:VTODO',
      event('a', start, end, 'SUMMARY:Essay', 'TRANSP:TRANSPARENT'),
      'BEGIN:VTODO\nUID:c\nSUMMARY:Closed\nSTATUS:COMPLETED\nDUE:20261222T080000Z\nEND:VTODO',
    );
    const rows = await read(raw, tasks);
    expect(rows.tasks).toMatchObject([
      { title: 'Essay', by: 960 },
      { title: 'Lab', by: 540, priority: 'asap', minutes: 30 },
    ]);
    expect(rows.defaulted).toBe(2);
  });
  it('reads an assignment calendar with recurring all-day dates at 20:00 GST', async () => {
    const raw = calendar(
      event('due', 'DTSTART;VALUE=DATE:20261222', 'RRULE:FREQ=DAILY;COUNT=3', 'SUMMARY:Practice'),
    );
    const rows = await read(raw, tasks);
    expect(rows.tasks.map((t) => t.by)).toEqual([1200, 1200, 1200]);
    expect(new Set(rows.tasks.map((t) => t.key)).size).toBe(3);
  });
  it('keeps a stable task imprinted by ID over edits and imports project CSV including quoted names', async () => {
    const raw = 'ID,Task,Due,Time,Minutes,Priority\n9,"History, notes",2026-12-25,19:00,25,high';
    const first = await read(raw, tasks);
    expect(first.tasks).toMatchObject([
      { title: 'History, notes', due: '2026-12-25', by: 1140, minutes: 25, priority: 'high' },
    ]);
    const other = await read(raw.replace('notes', 'maps').replace('25,19', '27,19'), tasks);
    expect(other.tasks[0].key).toBe(first.tasks[0].key);
    const project =
      'TYPE,CONTENT,PRIORITY,DATE,DURATION,DURATION_UNIT,DEADLINE\nsection,School,,,,,\ntask,Biology,1,2026-12-22,45,minute,2026-12-23\ntask,Art,4,2026-12-24 15:30,,,';
    expect((await read(project, tasks)).tasks).toMatchObject([
      { title: 'Biology', priority: 'asap', minutes: 45, due: '2026-12-23' },
      { title: 'Art', priority: 'low', by: 930, minutes: 30 },
    ]);
  });
  it('rejects ambiguous dates and duplicate identities with conflicting values', async () => {
    const raw = 'Task,Due,Minutes\nA,2026-12-24,30';
    for (const bad of [
      raw.replace('2026-12-24', 'each Tuesday'),
      raw.replace('30', '999'),
      raw + '\nA,2026-12-25,30',
      raw.replace('12-24', '02-31'),
    ])
      await expect(read(bad, tasks)).rejects.toThrow();
  });
});
describe('release times and deadlines', () => {
  it('keeps a distinct earliest study time with an imported deadline', async () => {
    const rows = await read(
      'TYPE,CONTENT,PRIORITY,DATE,DEADLINE\ntask,Report,1,2026-12-22 17:30,2026-12-23',
      { mode: 'tasks' },
    );
    expect(rows.tasks).toMatchObject([
      { title: 'Report', available: { day: '2026-12-22', minute: 1050 }, due: '2026-12-23', by: 1200 },
    ]);
    const sameDay = await read('Task,Start,Due,Time\nSketch,2026-12-22,2026-12-22,18:00', { mode: 'tasks' });
    expect(sameDay.tasks).toMatchObject([
      { title: 'Sketch', available: { day: '2026-12-22', minute: 0 }, due: '2026-12-22', by: 1080 },
    ]);
    await expect(read('Task,Start,Due\nMissing,2026-12-23,2026-12-22', { mode: 'tasks' })).rejects.toThrow(
      'release',
    );
  });
  it('follows VTODO release dates, including recurrences, without turning an undated start into a deadline', async () => {
    const raw = calendar(
      'BEGIN:VTODO\nUID:a\nSUMMARY:Spanish\nDTSTART:20261221T150000Z\nDUE:20261222T050000Z\nRRULE:FREQ=WEEKLY;COUNT=2\nEND:VTODO',
      'BEGIN:VTODO\nUID:b\nSUMMARY:Undated\nDTSTART:20261221T090000Z\nEND:VTODO',
      'BEGIN:VTODO\nUID:c\nSUMMARY:Reading\nDTSTART:20261221T120000Z\nDURATION:PT30M\nEND:VTODO',
    );
    const rows = await read(raw, { mode: 'tasks' });
    expect(rows.tasks).toMatchObject([
      { title: 'Reading', available: { day: '2026-12-21', minute: 960 }, by: 990, minutes: 30 },
      { title: 'Spanish', available: { day: '2026-12-21', minute: 1140 }, due: '2026-12-22', by: 540 },
      { title: 'Spanish', available: { day: '2026-12-28', minute: 1140 }, due: '2026-12-29', by: 540 },
    ]);
    expect(rows.skipped).toBe(1);
  });
});
