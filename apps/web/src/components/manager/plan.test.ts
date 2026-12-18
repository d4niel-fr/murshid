import { it, expect } from 'vitest';
import { blank, blankProfile, schedule, fit, visible, resourceLink, type Work } from './plan';

const now = new Date('2026-12-16T14:08:00');
const profile = {
  ...blankProfile(),
  group: '10A',
  start: '15:00',
  end: '19:00',
  days: [3],
  from: '16:00',
  to: '17:00',
  activity: 'Sport',
};
const task: Work = {
  title: 'Portfolio',
  owner: 'teacher',
  group: '10A',
  subject: 'Art',
  minutes: 120,
  date: '2026-12-16',
  resource: '',
  id: 'a',
};
it('opens empty and does not invent tasks', () => {
  expect(blank()).toEqual({ profiles: {}, tasks: [], classes: [] });
  expect(schedule(profile, [], now).blocks).toEqual([]);
});
it('protects the recurring activity, splits work and leaves breathing room', () => {
  const { blocks, conflicts } = schedule(profile, [task], now);
  expect(conflicts).toEqual([]);
  expect(blocks.reduce((t, b) => t + b.end - b.at, 0)).toBe(120);
  expect(blocks.every((b) => b.end - b.at <= 45 && (b.end <= 960 || b.at >= 1020))).toBe(true);
});
it('keeps exam preparation before the day and reports remaining minutes', () => {
  const plan = schedule(profile, [{ ...task, owner: 'admin', date: '2026-12-17', minutes: 240 }], now);
  expect(plan.blocks.every((b) => b.date === '2026-12-16')).toBe(true);
  expect(plan.conflicts[0]?.minutes).toBeGreaterThan(0);
});
it('skips submitted work and respects the current time', () => {
  const plan = schedule(profile, [{ ...task, handin: 'Sent' }, task], new Date('2026-12-16T18:42:00'));
  expect(plan.blocks.map((b) => b.at)).toEqual([1125]);
  expect(plan.conflicts[0]?.minutes).toBe(105);
});
it('matches classes and keeps private tasks out of both staff views', () => {
  const s = {
    ...blank(),
    profiles: { student: profile, teacher: { ...profile, group: '10a' } },
    tasks: [task, { ...task, owner: 'student' as const }, { ...task, group: '9C' }],
  };
  expect(visible(s, 'teacher')).toEqual([task]);
  expect(visible(s, 'admin').every((w) => w.owner !== 'student')).toBe(true);
  expect(visible(s, 'student')).toHaveLength(2);
  expect(fit(s, '9C', 30, '2026-12-17', now)).toBeNull();
  expect(fit(s, '10A', 30, '2026-12-16', now)).toBe(false);
  expect(fit(s, '10A', 30, '2026-12-18', now)).toBe(true);
});
it('rejects unsafe links', () => {
  expect(resourceLink('javascript:alert(1)')).toBe('');
  expect(resourceLink('https://example.org/book')).toBe('https://example.org/book');
});
