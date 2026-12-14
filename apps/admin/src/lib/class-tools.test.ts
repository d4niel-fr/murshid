import { describe, expect, it } from 'vitest';
import { clock, groupsText, makeGroups, nextPick, shuffle, waiting, type Member } from './class-tools';

/** small deterministic generator so the tests don't depend on Math.random */
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

describe('fair picker', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  it('calls everyone present once before anyone twice, and skips absent students', () => {
    const away = new Set(['c']);
    let called: string[] = []; const seen: string[] = []; const rand = seeded(7);
    for (let i = 0; i < 4; i++) { const r = nextPick(ids, called, away, rand)!; seen.push(r.pick); called = r.called; expect(r.newRound).toBe(false); }
    expect(new Set(seen)).toEqual(new Set(['a', 'b', 'd', 'e']));
    expect(waiting(ids, called, away)).toBe(0);
    const next = nextPick(ids, called, away, rand)!;
    expect(next.newRound).toBe(true);
    expect(next.called).toEqual([next.pick]);
    expect(next.pick).not.toBe('c');
  });
  it('owes an absent student their turn when they are back', () => {
    const r = nextPick(ids, ['a', 'b', 'd', 'e'], new Set(), seeded(3))!;
    expect(r.pick).toBe('c');
    expect(r.newRound).toBe(false);
  });
  it('ignores students who left the class and returns null when nobody is present', () => {
    expect(nextPick(ids, ['gone'], new Set(), seeded(2))!.called).not.toContain('gone');
    expect(nextPick(ids, [], new Set(ids))).toBeNull();
  });
});

describe('group maker', () => {
  const kids: Member[] = Array.from({ length: 11 }, (_, i) => ({ id: `s${i}`, name: `S${i}`, result: i < 9 ? 100 - i * 10 : null }));
  it('never goes over the size and keeps groups within one of each other', () => {
    for (const size of [2, 3, 4, 5, 6]) {
      for (const mode of ['random', 'mixed'] as const) {
        const g = makeGroups(kids, size, mode, seeded(size));
        const sizes = g.map((x) => x.length);
        expect(Math.max(...sizes)).toBeLessThanOrEqual(size);
        expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
        expect(g.flat().map((s) => s.id).sort()).toEqual(kids.map((s) => s.id).sort());
      }
    }
  });
  it('mixed groups get a spread of results (snake draft)', () => {
    const g = makeGroups(kids.slice(0, 9), 3, 'mixed', seeded(5));
    const avg = g.map((x) => x.reduce((t, s) => t + s.result!, 0) / x.length);
    expect(Math.max(...avg) - Math.min(...avg)).toBeLessThanOrEqual(10);
    expect(g.map((x) => x[0]!.result)).toEqual([100, 90, 80]);
  });
  it('copies as plain text and handles an empty class', () => {
    expect(groupsText([[kids[0]!, kids[1]!], [kids[2]!]])).toBe('Group 1: S0, S1\nGroup 2: S2');
    expect(makeGroups([], 4, 'random')).toEqual([]);
  });
});

describe('helpers', () => {
  it('shuffles without losing anyone and formats the timer', () => {
    expect(shuffle([1, 2, 3, 4], seeded(9)).sort()).toEqual([1, 2, 3, 4]);
    expect(clock(90)).toBe('1:30');
    expect(clock(0.2)).toBe('0:01');
    expect(clock(-5)).toBe('0:00');
    expect(clock(3600)).toBe('60:00');
  });
});
