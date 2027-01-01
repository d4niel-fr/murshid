import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openWeek } from '@/components/judges/week';
import { reportOffer, accept, undo } from '../../plan';
import { calendarMinutes, countIntervals } from './minutes';

test('Whole-day clay stacks include protected time and only change when a draft is compared or saved', () => {
  const w = openWeek(),
    o = reportOffer(w)!,
    initial = calendarMinutes(w);
  assert.deepEqual(initial.totals, { routine: 950, travel: 225, classes: 225, focus: 0, other: 0 });
  assert.equal(initial.total, 1400);
  const a = accept(w, o);
  const after = calendarMinutes(a);
  assert.deepEqual(
    after.days.map((x) => x.total),
    [300, 230, 230, 230, 230, 140, 140],
  );
  assert.equal(after.total, 1500);
  assert.deepEqual(initial, calendarMinutes(w));
  assert.deepEqual(initial, calendarMinutes(undo(a)));
  assert.equal(after.max, 300);
  assert.ok(!JSON.stringify(after).includes('Physics'));
});
test('Two imported events cannot count the same minute twice', () => {
  const spans = [
    { kind: 'routine', start: 0, end: 120 },
    { kind: 'classes', start: 30, end: 90 },
    { kind: 'classes', start: 40, end: 100 },
    { kind: 'other', start: 85, end: 105 },
  ] as const;
  assert.deepEqual(countIntervals([...spans]), { routine: 45, classes: 55, other: 20, travel: 0, focus: 0 });
  assert.deepEqual(countIntervals([...spans].reverse()), countIntervals([...spans]));
});
