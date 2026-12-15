import { it, expect } from 'vitest';
import { dayPlan, clock } from './free-time';
import { EMPTY_USER } from './merge';
import type { Task } from './types';

const date = '2026-10-12';
const task = (id: string, due: string, minutes?: number): Task => ({
  id,
  title: id,
  due,
  minutes,
  area: 'academics',
  done: false,
});
const rest = {
  id: 'rest-today',
  date,
  title: 'Free time',
  area: 'wellbeing' as const,
  start: '16:00',
  minutes: 30,
};

it('skips overlapping tasks, rounds up and does not duplicate an assignment session', () => {
  const plan = dayPlan(
    [
      task('school-item', '16:30', 45),
      task('auto-item-session', '17:00', 45),
      task('auto-item-reminder', '19:00', 5),
    ],
    EMPTY_USER,
    date,
    16 * 60 + 33,
    30,
  );
  expect(clock(plan.slot!)).toBe('17:45');
  expect(plan.minutes).toBe(45);
  expect(dayPlan([], EMPTY_USER, date, 20 * 60 + 31, 30).slot).toBeNull();
});
it('includes planner blocks, local ticks and untimed tasks without pretending to know the duration', () => {
  const plan = dayPlan(
    [task('a', '15:00'), task('b', '', 60), task('done', '15:30', 120)],
    { ...EMPTY_USER, taskDone: { done: true }, planner: [{ ...rest, id: 'practice' }] },
    date,
    0,
    45,
  );
  expect(plan).toMatchObject({ minutes: 90, unknown: 1, untimed: 1, slot: 990 });
});
it('detects a new conflict with a saved break and ignores tomorrow’s holds', () => {
  const state = { ...EMPTY_USER, planner: [rest] };
  expect(dayPlan([task('a', '15:45', 30)], state, date, 0, 60)).toMatchObject({
    saved: rest,
    slot: 960,
    end: 990,
    conflict: true,
  });
  expect(dayPlan([], state, '2026-10-13', 0, 45).saved).toBeUndefined();
  expect(dayPlan([], state, date, 990, 45).saved).toBeUndefined();
});
