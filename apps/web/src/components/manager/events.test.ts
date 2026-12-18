import { it, expect } from 'vitest';
import { readEvent } from './events';
import {
  arrange,
  awards,
  change,
  projection,
  blankCampus,
  newJournal,
  gst,
  type Actor,
  type Work,
} from '@murshid/core/compass';

const now = gst(new Date('2026-12-18T09:00Z'));
const work: Work = {
  id: 'h',
  title: 'History',
  subject: 'History',
  minutes: 90,
  due: '2026-12-19',
  by: 1200,
  url: '',
};
it('recognises UAE times and asks for missing details instead of inventing a slot', () => {
  expect(gst(new Date('2026-12-18T21:00Z'))).toEqual({ day: '2026-12-19', minute: 60 });
  for (const s of [
    'Dinner tomorrow from 4 to 6 pm',
    'عشاء غدا من ٤ إلى ٦ مساء',
    'Party tomorrow 16:00–18:00',
  ]) {
    expect(readEvent(s, now)).toMatchObject({
      draft: { date: '2026-12-19', start: 960, end: 1080 },
      exact: true,
    });
  }
  expect(readEvent('Birthday tomorrow', now)?.exact).toBe(false);
  expect(readEvent('Cancel dinner at 7pm', now)).toBeNull();
  expect(readEvent('Dinner tonight at 7', now)).toMatchObject({
    draft: { start: 1140, end: 1200 },
    exact: true,
  });
});
it('reads ranges that borrow am/pm from the end or run past midnight', () => {
  expect(readEvent('Party tonight 11 to 1am', now)).toMatchObject({
    draft: { date: '2026-12-18', start: 1380, end: 1439 },
    exact: true,
  });
  expect(readEvent('Party tonight 11pm to 1am', now)).toMatchObject({ draft: { start: 1380, end: 1439 }, exact: true });
  expect(readEvent('Football tomorrow 10 to 2pm', now)).toMatchObject({ draft: { start: 600, end: 840 }, exact: true });
  expect(readEvent('Dinner tomorrow from 4 to 6 pm', now)).toMatchObject({ draft: { start: 960, end: 1080 } });
});
it('protects events, reflows across days, obeys due times, and preserves focus breaks', () => {
  const j = newJournal();
  j.prefs.end = 1080;
  expect(arrange(j, [work], now).blocks.map((b) => b.at)).toEqual([960, 995, 1030]);
  j.holds.push({ id: 'e', ...readEvent('Dinner today from 4 to 6pm', now)!.draft });
  const next = arrange(j, [work], now);
  expect(next.blocks.every((b) => b.date === '2026-12-19')).toBe(true);
  expect(next.blocks.map((b) => b.at)).toEqual([960, 995, 1030]);
  expect(arrange(j, [{ ...work, by: 980 }], now).conflicts[0]?.minutes).toBe(70);
  j.holds[0].weekly = true;
  expect(arrange(j, [{ ...work, due: '2026-12-25' }], { ...now, day: '2026-12-25' }).blocks).toHaveLength(0);
});
it('does not leak a targeted task to peers and revokes teacher access after reassignment', () => {
  const c = blankCampus(),
    a: Actor = { role: 'student', id: 'a', name: 'A' },
    teacher: Actor = { role: 'teacher', id: 't', name: 'T' };
  c.students = [a, { id: 'b', name: 'B' }];
  c.teachers = [teacher, { id: 'new', name: 'New' }];
  c.courses = [{ id: 'k', teacher: 't', name: 'Class', members: ['a', 'b'] }];
  c.work = [{ ...work, course: 'k', recipients: ['b'] }];
  expect(projection(c, a, now)).toMatchObject({ jobs: [] });
  expect(change(c, a, { kind: 'complete', id: work.id }, now, '1')).toBe(false);
  expect(change(c, teacher, { kind: 'room', course: 'k', name: 'R', members: ['b'] }, now, '2')).toBe(true);
  expect(
    change(c, { ...teacher, role: 'admin' }, { kind: 'assign', course: 'k', teacher: 'new' }, now, '3'),
  ).toBe(true);
  expect(projection(c, teacher, now)).toMatchObject({ students: [], courses: [], work: [], rooms: [] });
});
it('only counts each local calendar day once in a streak', () => {
  const j = newJournal();
  j.finishes = ['16', '17', '17', '18'].map((d, i) => ({
    id: String(i),
    date: '2026-12-' + d,
    earned: true,
  }));
  expect(awards(j, now.day)).toMatchObject({ streak: 3, xp: 40 });
  expect(awards(j, '2026-12-20').streak).toBe(0);
});
