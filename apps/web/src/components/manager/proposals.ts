import {
  arrange,
  planItems,
  plusDay,
  type Action,
  type Student,
  type View,
  type Slot,
  type PlanAction,
} from '@murshid/core/compass';

export type Proposal =
  Extract<Action, { kind: 'hold' | 'plan' }> | { kind: 'extend'; from: number; end: number };
export type Undo =
  | Extract<Action, { kind: 'undoPlan' }>
  | { kind: 'release'; id: string }
  | { kind: 'restore'; from: number; end: number };

export function schedulePreview(v: Student, p: Proposal) {
  const j = v.journal;
  const before = arrange(j, v.jobs, v.now);
  const next =
    p.kind === 'extend'
      ? { ...j, prefs: { ...j.prefs, end: p.end } }
      : p.kind === 'hold'
        ? { ...j, holds: [...j.holds, { ...p.value, id: 'preview' }] }
        : j;
  const jobs = p.kind === 'plan' ? [...v.jobs, ...planItems(p)] : v.jobs;
  const after = arrange(next, jobs, v.now);
  const key = (b: Slot) => JSON.stringify([b.task.id, b.date, b.at, b.end]);
  const existing = new Set(before.blocks.map(key)),
    upcoming = new Set(after.blocks.map(key));
  const added = after.blocks.filter((b) => !existing.has(key(b)));
  const removed = before.blocks.filter((b) => !upcoming.has(key(b)));
  const firstDay = p.kind === 'hold' ? p.value.date : added[0]?.date;
  return { added, removed, conflicts: after.conflicts, firstDay };
}

// Suggest the smallest later finish that solves all shortfalls without removing a commitment.
export function adjustment(v: Student) {
  const end = v.journal.prefs.end;
  const current = arrange(v.journal, v.jobs, v.now);
  if (!current.conflicts.length) return;
  for (let n = end + 15; n <= Math.min(1260, end + 60); n += 15) {
    const proposal = { kind: 'extend' as const, from: end, end: n };
    if (!schedulePreview(v, proposal).conflicts.length) return proposal;
  }
}

export function canUndo(v: Student, u: Undo) {
  const j = v.journal;
  if (u.kind === 'release') return j.holds.some((h) => h.id === u.id);
  if (u.kind === 'restore') return j.prefs.end === u.from && u.end - j.prefs.start >= 15;
  const tasks = j.personal.filter((t) => t.id.startsWith('plan:' + u.batch + ':'));
  return tasks.length > 0 && tasks.every((t) => !j.progress[t.id] && !j.finishes.some((f) => f.id === t.id));
}

// Only numbers, dates and anonymous counts leave the workspace. Actual task names stay in the preview.
export function planningContext(v: View, course?: string, target?: string, minutes = 30) {
  if (v.role === 'student') {
    const j = v.journal;
    const { open, blocks, conflicts } = arrange(j, v.jobs, v.now);
    return {
      focusMinutes: j.prefs.focus,
      totalMinutes: open.reduce((n, t) => n + t.minutes - (j.progress[t.id] || 0), 0),
      openCount: open.length,
      shortfall: conflicts.reduce((sum, x) => sum + x.minutes, 0),
      deadlines: open.slice(0, 5).map((w) => [w.due, w.by, w.minutes - (j.progress[w.id] || 0)]),
      plannedByDay: Array.from({ length: 3 }, (_, i) =>
        blocks.filter((b) => b.date === plusDay(v.now.day, i)).reduce((s, b) => s + b.end - b.at, 0),
      ),
    };
  }
  const k = v.courses.find((c) => c.id === course) ?? v.courses[0];
  const room = v.rooms.find((r) => r.course === k?.id && r.id === target);
  const group =
    v.role === 'admin'
      ? v.students
      : v.students.filter(
          (p) =>
            k?.members.includes(p.id) && (room ? room.members.includes(p.id) : !target || target === p.id),
        );
  const known = group.filter((p) => p.capacity);
  return {
    groupSize: group.length,
    sharedCount: known.length,
    minutes,
    fitsByDay: Array.from(
      { length: 7 },
      (_, i) => known.filter((p) => (p.capacity?.[i]?.minutes ?? 0) >= minutes).length,
    ),
    riskCount: known.filter((p) => p.risk > 0).length,
  };
}

export function parsePlan(raw: string, day: string): { text: string; plan?: PlanAction } {
  const marker = raw.indexOf('[[PLAN]]');
  if (marker < 0) return { text: raw };
  const text = raw.slice(0, marker).trim();
  try {
    const json = raw
      .slice(marker + 8)
      .trim()
      .replace(/^```(?:json)?\s*|\s*```$/g, '');
    const entries = JSON.parse(json);
    if (!Array.isArray(entries) || !entries.length || entries.length > 4) return { text };
    const tasks = [];
    for (const row of entries) {
      if (!Array.isArray(row) || row.length !== 4) return { text };
      const [title, minutes, days, by] = row;
      if (
        typeof title !== 'string' ||
        !title.trim() ||
        title.length > 100 ||
        /[<>\n\r]|https?:/i.test(title) ||
        !Number.isInteger(minutes) ||
        minutes < 5 ||
        minutes > 600 ||
        !Number.isInteger(days) ||
        days < 0 ||
        days > 30 ||
        !Number.isInteger(by) ||
        by < 0 ||
        by > 1439
      )
        return { text };
      tasks.push({ title: title.trim(), minutes, due: plusDay(day, days), by });
    }
    return { text, plan: { kind: 'plan', batch: crypto.randomUUID(), tasks } };
  } catch {
    return { text };
  }
}
