/**
 * The logic behind the class tools page, kept free of React so it can be tested.
 *
 * Fair picker: nobody is picked twice until everyone present has been picked once. Students marked absent (or on
 * approved leave) in today's register are left out of the draw without losing their turn.
 *
 * Group maker: groups never exceed the chosen size and differ by at most one person. "Mixed" spreads the gradebook
 * results across groups with a snake draft (1 2 3 3 2 1 ...), so each group gets a similar spread of strengths.
 */

export type Rand = () => number;

export function shuffle<T>(xs: readonly T[], rand: Rand = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

/**
 * The next student to call on. `called` is who has had a turn in this round; when everyone present has had one,
 * a new round starts. Returns null when nobody is present.
 */
export function nextPick(ids: readonly string[], called: readonly string[], away: ReadonlySet<string>, rand: Rand = Math.random): { pick: string; called: string[]; newRound: boolean } | null {
  const present = ids.filter((id) => !away.has(id));
  if (!present.length) return null;
  const done = new Set(called.filter((id) => ids.includes(id)));
  let pool = present.filter((id) => !done.has(id));
  let newRound = false;
  if (!pool.length) { pool = present; done.clear(); newRound = true; }
  const pick = pool[Math.floor(rand() * pool.length)]!;
  // an absent student who has not had a turn is simply not in `called`, so they are still owed one when back
  return { pick, called: [...done, pick], newRound };
}

/** How many of the present students are still waiting for a turn in this round. */
export function waiting(ids: readonly string[], called: readonly string[], away: ReadonlySet<string>): number {
  const done = new Set(called);
  return ids.filter((id) => !away.has(id) && !done.has(id)).length;
}

export interface Member { id: string; name: string; result: number | null }

/** Split students into groups of at most `size`, as even as possible. */
export function makeGroups(students: readonly Member[], size: number, mode: 'random' | 'mixed', rand: Rand = Math.random): Member[][] {
  if (!students.length) return [];
  const n = Math.ceil(students.length / Math.max(1, size));
  const groups: Member[][] = Array.from({ length: n }, () => []);
  // mixed: strongest first, students without a mark shuffled in at the end so they spread out too
  const order = mode === 'random'
    ? shuffle(students, rand)
    : [...shuffle(students.filter((s) => s.result !== null), rand).sort((a, b) => b.result! - a.result!), ...shuffle(students.filter((s) => s.result === null), rand)];
  order.forEach((s, i) => {
    const row = Math.floor(i / n); const col = i % n;
    groups[mode === 'mixed' && row % 2 === 1 ? n - 1 - col : col]!.push(s);
  });
  return groups;
}

/** Plain text for pasting into a chat or a slide. */
export const groupsText = (groups: readonly Member[][]) => groups.map((g, i) => `Group ${i + 1}: ${g.map((s) => s.name).join(', ')}`).join('\n');

/** 90 -> "1:30", 3600 -> "60:00" */
export const clock = (seconds: number) => { const s = Math.max(0, Math.ceil(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
