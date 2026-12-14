/**
 * "What do I need?": given the marks so far and how the teacher weights each column, the score a student needs in
 * the columns still to come to reach a target. Same arithmetic as the gradebook (marks.ts on the API): each column
 * counts by its weight, scaled to its maximum; absent (AB) and exempt (EX) columns don't count at all.
 *
 * With `got` = weighted marks so far, `markedW` = their weight and `remW` = weight still to come, an even score of
 * x (0..1) in every remaining column gives (got + x·remW) / (markedW + remW). Solving for the target T:
 *   x = (T/100 · (markedW + remW) − got) / remW
 */
import type { SharedMarks } from './life-api';

type Class = SharedMarks['classes'][number];

export type Need =
  | { kind: 'done'; result: number | null }                       // nothing left to mark
  | { kind: 'secured' }                                           // the target is reached even with 0 in the rest
  | { kind: 'out_of_reach'; best: number }                        // full marks in the rest still falls short
  | { kind: 'need'; pct: number; columns: { id: string; label: string; max: number; marks: number }[] };

export function need(k: Pick<Class, 'columns' | 'values' | 'assignments'>, target: number): Need {
  let got = 0; let markedW = 0; let remW = 0;
  const rest: Class['columns'] = [];
  for (const c of k.columns) {
    if (c.weight <= 0 || c.max <= 0) continue;
    const v = k.values[c.id];
    if (typeof v === 'number') { got += (Math.min(v, c.max) / c.max) * c.weight; markedW += c.weight; }
    else if (v === null || v === undefined) { remW += c.weight; rest.push(c); }
    // AB and EX: left out, as on the teacher's gradebook
  }
  const a = k.assignments;
  if (a?.include && a.weight > 0 && a.pct !== null) { got += (a.pct / 100) * a.weight; markedW += a.weight; }
  if (remW === 0) return { kind: 'done', result: markedW ? Math.round((got / markedW) * 1000) / 10 : null };
  const x = ((target / 100) * (markedW + remW) - got) / remW;
  if (x <= 0) return { kind: 'secured' };
  if (x > 1) return { kind: 'out_of_reach', best: Math.floor(((got + remW) / (markedW + remW)) * 1000) / 10 };
  // the epsilon stops float noise (0.7 · 100 = 70.00000000000001) from asking for a mark more than needed
  const up = (n: number) => Math.ceil(n - 1e-9);
  return {
    kind: 'need',
    pct: up(x * 100),
    // round up to the next half mark: needing 13.2 out of 20 means scoring 13.5
    columns: rest.map((c) => ({ id: c.id, label: c.label, max: c.max, marks: Math.min(c.max, up(x * c.max * 2) / 2) })),
  };
}

/** Targets a student can pick: the grades on their scale, or round percentages. */
export function targets(k: Pick<Class, 'bands' | 'scale'>): { label: string; pct: number }[] {
  if (k.bands.length) return k.bands.filter(([min]) => min > 0).map(([min, g]) => ({ label: g, pct: min }));
  return [95, 90, 85, 80, 75, 70, 60, 50, 40].map((p) => ({ label: `${p}%`, pct: p }));
}

/** A sensible first target: one step above where the student is now, or the top if they are there already. */
export function firstTarget(k: Pick<Class, 'bands' | 'scale' | 'result'>): number {
  const t = targets(k);
  if (k.result === null) return t[Math.min(2, t.length - 1)]!.pct;
  const above = [...t].reverse().find((x) => x.pct > k.result!);
  return (above ?? t[0]!).pct;
}
