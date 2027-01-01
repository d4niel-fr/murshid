import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gst } from '@murshid/core/compass';
import { prepare, weekTotals, type CalendarData, type Entry, type Intent } from './plan';
const now = gst(new Date('2027-01-01T21:30:00Z'));
const l = (en: string) => en;
const blank: CalendarData = { handle: 'reader', revision: 0, events: [] };
const lesson: Intent = {
  kind: 'add',
  date: '2027-01-03',
  title: 'Cello rehearsal',
  start: '16:30',
  end: '17:25',
  minutes: 0,
};
const event: Entry = {
  title: lesson.title,
  date: lesson.date,
  start: 990,
  end: 1045,
  id: crypto.randomUUID(),
  study: false,
};
const saved: CalendarData = { handle: blank.handle, revision: 1, events: [event] };
test('A personal visit uses the real Dubai date. A proposed change leaves both calendars untouched', () => {
  assert.deepEqual(now, { day: '2027-01-02', minute: 90 });
  const proposal = prepare(blank, lesson, l, now);
  assert.ok('draft' in proposal);
  assert.equal(proposal.draft.next.length, 1);
  assert.equal(proposal.draft.next[0].end, 1045);
  assert.equal(proposal.draft.next[0].start, 990);
  assert.equal(proposal.draft.revision, 0);
  assert.deepEqual(blank.events, []);
  assert.deepEqual(
    weekTotals(proposal.draft.next, now.day).map((d) => d.minutes),
    [0, 55, 0, 0, 0, 0, 0],
  );
});
test('The account scheduler uses only that account’s events and respects a specific date and study window', () => {
  const query: Intent = {
    ...lesson,
    kind: 'study',
    minutes: 90,
    title: 'Chemistry',
    start: '16:00',
    end: '20:30',
  };
  const result = prepare(saved, query, l, now);
  assert.ok('draft' in result);
  const { rows, next } = result.draft;
  assert.equal(next.length, rows.length + 1);
  assert.equal(
    rows.reduce((sum, row) => sum + row.end - row.start, 0),
    90,
  );
  assert.ok(
    rows.every(
      (e) =>
        e.study &&
        e.date === query.date &&
        e.start >= 960 &&
        e.end <= 1230 &&
        (e.end <= event.start || e.start >= event.end),
    ),
  );
  assert.ok(rows.every((e) => e.title.includes('Chemistry')));
  assert.ok(next.some((e) => e.id === event.id));
  assert.ok('problem' in prepare(saved, { ...query, end: '17:10' }, l, now));
  assert.ok('problem' in prepare(saved, { ...query, minutes: 720 }, l, now));
});
test('Conflicts, malformed times and dates, and changes in the past produce no proposals', () => {
  for (const patch of [
    { start: '17:24', end: '18:00' },
    { start: '20:00', end: '19:45' },
    { start: 'bad' },
    { start: '24:25' },
    { date: '2027-02-29' },
    { date: '2026-12-28' },
    { date: '2027-01-02', start: '01:15' },
    { start: '22:30', end: '', minutes: 130 },
    { title: '' },
  ]) {
    assert.ok('problem' in prepare(saved, { ...lesson, ...patch }, l, now), JSON.stringify(patch));
  }
  assert.ok('draft' in prepare(saved, { ...lesson, start: '17:25', end: '18:00' }, l, now));
});
test('Move preserves duration and identity. Removing requires one exact title and leaves the original untouched', () => {
  const move = prepare(
    saved,
    { ...lesson, title: 'cello rehearsal', kind: 'move', start: '18:00', end: '' },
    l,
    now,
  );
  assert.ok('draft' in move);
  assert.deepEqual(move.draft.next[0], { ...event, start: 1080, end: 1135 });
  const removal = { ...lesson, kind: 'remove' as const };
  const remove = prepare(saved, removal, l, now);
  assert.ok('draft' in remove);
  assert.deepEqual(remove.draft.next, []);
  assert.deepEqual(saved.events, [event]);
  const two = { ...saved, events: [event, { ...event, id: crypto.randomUUID(), date: '2027-01-04' }] };
  assert.ok('problem' in prepare(two, removal, l, now));
  assert.ok('problem' in prepare(saved, { ...removal, title: 'cello' }, l, now));
  assert.deepEqual(prepare(saved, { ...lesson, kind: 'overview' }, l, now), { chart: true });
});
