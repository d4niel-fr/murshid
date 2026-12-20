import { describe, expect, it } from 'vitest';
import { arrange, newJournal, type Work } from '../src/compass';

const now = { day: '2027-01-11', minute: 900 }; // a Monday, 15:00 Gulf time
const work = (id: string, due: string, minutes: number): Work => ({ id, title: id, due, by: 480, minutes, url: '', subject: 'Maths' });

describe('arrange', () => {
  it('leaves a short rest after protected time and never plans a scrap under 20 minutes', () => {
    const j = newJournal();
    j.prefs = { ...j.prefs, start: 960, end: 1080, focus: 30 };
    j.holds.push({ id: 'h', label: 'Dinner', date: now.day, start: 990, end: 1050, weekly: false });
    const { blocks } = arrange(j, [work('a', '2027-01-14', 60)], now);
    const today = blocks.filter((b) => b.date === now.day);
    // 16:00–16:30 before dinner, then 17:45 is too late for a 20-minute session before 18:00
    expect(today.map((b) => b.at)).toEqual([960]);
    expect(blocks.every((b) => b.end - b.at >= 20)).toBe(true);
  });

  it('gives the evening back when work is finished early', () => {
    const j = newJournal();
    j.prefs = { ...j.prefs, start: 960, end: 1080, focus: 30 };
    const jobs = [work('a', '2027-01-12', 60), work('b', '2027-01-15', 60)];
    const before = arrange(j, jobs, now).blocks.filter((b) => b.date === now.day && b.task.id === 'b').length;
    j.finishes.push({ id: 'a', date: now.day, earned: true });
    const after = arrange(j, jobs, now).blocks.filter((b) => b.date === now.day && b.task.id === 'b').length;
    expect(after).toBe(before);
  });

  it('starts a task on the day the student moved it to', () => {
    const j = newJournal();
    j.later = { a: '2027-01-13' };
    const { blocks } = arrange(j, [work('a', '2027-01-15', 60)], now);
    expect(blocks[0]?.date).toBe('2027-01-13');
  });

  it('spreads work over the days before it is due instead of filling one evening', () => {
    const j = newJournal();
    j.prefs = { ...j.prefs, start: 900, end: 1320, focus: 45 };
    const { blocks } = arrange(j, [work('a', '2027-01-18', 400)], now);
    const perDay = new Map<string, number>();
    for (const b of blocks) perDay.set(b.date, (perDay.get(b.date) ?? 0) + b.end - b.at);
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(150);
    expect(perDay.size).toBeGreaterThan(2);
  });

  it('skips a weekly activity on a day it is cancelled', () => {
    const j = newJournal();
    j.prefs = { ...j.prefs, start: 960, end: 1080, focus: 30 };
    j.holds.push({ id: 'h', label: 'Swim', date: '2027-01-04', start: 960, end: 1080, weekly: true, skip: [now.day] });
    const { blocks } = arrange(j, [work('a', '2027-01-12', 30)], now);
    expect(blocks[0]?.date).toBe(now.day);
  });
});
