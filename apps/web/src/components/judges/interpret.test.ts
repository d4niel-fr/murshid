import { it, expect } from 'vitest';
import { interpret } from './interpret';
import { openWeek, addReport, editedWeek, student, update } from './week';
const event = {
  kind: 'block',
  title: 'Pottery exhibition',
  day: 0,
  start: '18:15',
  end: '19:30',
  minutes: 0,
  onDay: false,
  exact: false,
};
const task = {
  ...event,
  kind: 'task',
  title: 'Rehearse cello solo',
  minutes: 50,
  day: 4,
  start: '',
  end: '14:00',
};
const shift = {
  ...event,
  kind: 'shift',
  title: 'Physics lab report',
  day: 1,
  start: '18:30',
  end: '',
  exact: true,
};
it('reflows a conflict after a non-preset event without mutating the original week', () => {
  const w = addReport(openWeek(), 90),
    d = interpret(w, event, false)!;
  expect(d.basedOn).toBe(w.revision);
  expect(student(w).journal.holds).toHaveLength(0);
  expect(student(d.week).journal.holds[0].label).toBe(event.title);
  expect(editedWeek(d.week).blocks.some((b) => b.at < 1170 && b.end > 1095 && b.date === '2026-12-28')).toBe(
    false,
  );
  expect(editedWeek(update(d.week, 'undo')).blocks).toEqual(editedWeek(w).blocks);
  const moved = interpret(d.week, { ...event, kind: 'move_event', day: 3, start: '17:00', end: '' }, false)!;
  expect(student(moved.week).journal.holds[0]).toMatchObject({ date: '2026-12-31', start: 1020, end: 1095 });
  expect(
    student(interpret(moved.week, { ...event, kind: 'cancel_event', day: -1 }, false)!.week).journal.holds,
  ).toHaveLength(0);
});
it('understands a new task due by Friday and honours an explicit Friday-only request', () => {
  const w = openWeek(),
    d = interpret(w, task, false)!;
  const plan = editedWeek(d.week);
  expect(plan.open[0]).toMatchObject({ title: task.title, minutes: 50, due: '2027-01-01', by: 840 });
  expect(plan.blocks[0].date).toBe('2026-12-28');
  expect(editedWeek(interpret(w, { ...task, onDay: true, end: '' }, false)!.week).blocks[0].date).toBe(
    '2027-01-01',
  );
  expect(student(update(d.week, 'undo')).jobs).toHaveLength(0);
});
it('moves the fictional assignment before or after import and restores its prior state', () => {
  for (const w of [openWeek(), addReport(openWeek(), 90)]) {
    const d = interpret(w, shift, false)!;
    expect(d.basedOn).toBe(w.revision);
    expect(editedWeek(d.week).blocks[0]).toMatchObject({ date: '2026-12-29', at: 1110 });
    expect(editedWeek(d.week).open[0].due).toBe('2026-12-30');
    const restored = update(d.week, 'undo');
    expect(editedWeek(restored).blocks).toEqual(editedWeek(w).blocks);
    expect(restored.campus.work[0].recipients).toEqual(w.campus.work[0].recipients);
  }
});
it('refuses malformed, ambiguous, conflicting, past or impossible changes and never accepts action ids', () => {
  const w = addReport(openWeek(), 90);
  for (const proposal of [
    null,
    { kind: 'connector', student: 's1' },
    { ...event, day: 7 },
    { ...event, start: '25:00' },
    { ...event, start: '14:30' },
    { ...event, start: '15:45' },
    { ...event, end: '' },
    { ...event, kind: 'cancel_event', title: 'Family time' },
    { ...task, minutes: 601 },
    { ...shift, day: 4 },
    { ...shift, title: 'Missing', id: 'lab' },
    { ...shift, start: '17:00' },
    { ...shift, start: '20:55' },
  ])
    expect(interpret(w, proposal, false)).toBeUndefined();
  expect(w.revision).toEqual(1);
});
