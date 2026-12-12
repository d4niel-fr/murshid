import { describe, expect, it } from 'vitest';
import { nextStep, weekTrail } from './next-step';
import type { Task, UpcomingItem } from './types';

const en = (e: string) => e;
const task = (id: string, done: boolean, minutes?: number): Task => ({ id, title: `Task ${id}`, area: 'academics', done, ...(minutes ? { minutes } : {}) });
const up = (title: string, date: string, type: UpcomingItem['type'] = 'test'): UpcomingItem => ({ id: title, title, date, type });

describe('nextStep', () => {
  const today = '2026-12-14'; // a Monday

  it('leads with the first unfinished task and ties it to the nearest test this week', () => {
    const s = nextStep({ today: [task('a', true), task('b', false, 20), task('c', false)], upcoming: [up('Science quiz', '2026-12-18'), up('Maths test', '2026-12-16')] }, today, 'en', en);
    expect(s.title).toBe('Task b for 20 minutes');
    expect(s.reason).toBe('Your Maths test is in 2 days.');
    expect(s.href).toBe('/app/planner');
    expect(s.clear).toBe(false);
  });

  it('gives no reason when no test is within 7 days', () => {
    const s = nextStep({ today: [task('a', false)], upcoming: [up('Far test', '2026-12-30'), up('Club', '2026-12-15', 'event')] }, today, 'en', en);
    expect(s.reason).toBeNull();
  });

  it('points at the next test when today is done', () => {
    const s = nextStep({ today: [task('a', true)], upcoming: [up('Maths test', '2026-12-15')] }, today, 'en', en);
    expect(s.title).toBe('Get ready for Maths test');
    expect(s.href).toBe('/app/chat');
    expect(s.clear).toBe(true);
  });

  it('suggests asking Murshid when nothing is left', () => {
    const s = nextStep({ today: [], upcoming: [] }, today, 'en', en);
    expect(s.title).toBe('You finished everything for today');
    expect(s.clear).toBe(true);
  });
});

describe('weekTrail', () => {
  it('marks the days walked, today and ahead', () => {
    expect(weekTrail('2026-12-16')).toEqual(['walked', 'walked', 'today', 'ahead', 'ahead']); // Wednesday
  });
  it('shows the whole week walked at the weekend', () => {
    expect(weekTrail('2026-12-19')).toEqual(['walked', 'walked', 'walked', 'walked', 'walked']); // Saturday
  });
});
