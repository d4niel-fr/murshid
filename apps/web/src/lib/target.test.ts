import { describe, expect, it } from 'vitest';
import { firstTarget, need, targets } from './target';

const col = (id: string, max: number, weight: number) => ({ id, label: id.toUpperCase(), max, weight, group: '' });
const none = { include: false, weight: 0, pct: null };

describe('what do I need', () => {
  // two tests out of 20 worth 25 each, an exam out of 100 worth 50
  const k = { columns: [col('t1', 20, 25), col('t2', 20, 25), col('exam', 100, 50)], assignments: none };

  it('works out the even score needed in the marks still to come', () => {
    // 16/20 and 12/20 so far: 20 + 15 = 35 of 50 weight; to reach 80 overall: (80 - 35) / 50 = 0.9
    const r = need({ ...k, values: { t1: 16, t2: 12, exam: null } }, 80);
    expect(r).toEqual({ kind: 'need', pct: 90, columns: [{ id: 'exam', label: 'EXAM', max: 100, marks: 90 }] });
  });

  it('rounds marks up to the next half mark', () => {
    const r = need({ ...k, values: { t1: 15, t2: null, exam: null } }, 66);
    // 18.75 so far; (66 - 18.75) / 75 = 0.63 -> 12.6 of 20 rounds up to 13, 63 of 100
    expect(r.kind).toBe('need');
    if (r.kind === 'need') expect(r.columns.map((c) => c.marks)).toEqual([13, 63]);
  });

  it('says when the target is already secured or out of reach', () => {
    expect(need({ ...k, values: { t1: 20, t2: 20, exam: null } }, 50)).toEqual({ kind: 'secured' });
    expect(need({ ...k, values: { t1: 2, t2: 2, exam: null } }, 90)).toEqual({ kind: 'out_of_reach', best: 55 });
    expect(need({ ...k, values: { t1: 10, t2: 10, exam: 50 } }, 90)).toEqual({ kind: 'done', result: 50 });
  });

  it('leaves out absent and exempt columns, and counts assignments when the teacher does', () => {
    // t2 exempt: 20 of 25 so far, exam is the only thing left
    const r = need({ ...k, values: { t1: 20, t2: 'EX', exam: null } }, 80);
    if (r.kind !== 'need') throw new Error(r.kind);
    expect(r.pct).toBe(70); // (80·75/100 − 25) / 50 = 0.7
    const withWork = need({ ...k, assignments: { include: true, weight: 25, pct: 100 }, values: { t1: 20, t2: 'AB', exam: null } }, 80);
    if (withWork.kind !== 'need') throw new Error(withWork.kind);
    expect(withWork.pct).toBe(60); // (80 − 50) / 50
  });
});

describe('targets', () => {
  it('offers the grades on the scale, starting one step above the current result', () => {
    const cbse = { scale: 'cbse', bands: [[91, 'A1'], [81, 'A2'], [71, 'B1'], [61, 'B2'], [51, 'C1'], [41, 'C2'], [33, 'D'], [0, 'E']] as [number, string][] };
    expect(targets(cbse).map((t) => t.label)).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'D']);
    expect(firstTarget({ ...cbse, result: 76.8 })).toBe(81);
    expect(firstTarget({ ...cbse, result: 95 })).toBe(91);
    expect(firstTarget({ scale: 'percent', bands: [], result: 72 })).toBe(75);
  });
});
