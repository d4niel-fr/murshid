import {
  arrange,
  endOn,
  projectEdit,
  type ScheduleEdit,
  type Hold,
  plusDay,
  type Action,
  type Student,
  type View,
  type Slot,
  type StudyWindow,
  type PlanAction,
} from '@murshid/core/compass';

export type Proposal = ScheduleEdit;
export type Undo = Exclude<ScheduleEdit, { kind: 'plan' }> | Extract<Action, { kind: 'undoPlan' }>;
export type Receipt = { key: string; owner: string; label: string; undo: Undo; restoreId?: string };

// A restored calendar entry receives a new id. Only reattach older receipts for
// that same original id, leaving their exact expected times and labels intact.
export function afterUndo(items: Receipt[], cancelled: Receipt, result: Student): Receipt[] {
  const id =
    cancelled.restoreId && cancelled.undo.kind === 'hold' ? result.journal.holds.at(-1)?.id : undefined;
  return items
    .filter((r) => r.key !== cancelled.key)
    .map((r) => {
      if (id && cancelled.restoreId && r.owner === cancelled.owner && r.undo.kind === 'shift') {
        const link = (w: StudyWindow | null) =>
          w && w.afterId === cancelled.restoreId ? { ...w, afterId: id } : w;
        return { ...r, undo: { ...r.undo, before: link(r.undo.before), window: link(r.undo.window) } };
      }
      if (
        !id ||
        r.owner !== cancelled.owner ||
        r.undo.kind !== 'revise' ||
        r.undo.before.id !== cancelled.restoreId
      )
        return r;
      return { ...r, undo: { ...r.undo, before: { ...r.undo.before, id } } };
    });
}

export function changedSessions(before: Slot[], after: Slot[]) {
  const key = (b: Slot) => JSON.stringify([b.task.id, b.date, b.at, b.end]);
  const existing = new Set(before.map(key)),
    upcoming = new Set(after.map(key));
  return {
    added: after.filter((b) => !existing.has(key(b))),
    removed: before.filter((b) => !upcoming.has(key(b))),
  };
}

// Show every moved session of existing work, even when a longer block was
// split into two shorter ones or no longer fits after a calendar change.
export function planImpact(before: Slot[], after: Slot[]) {
  const { removed, added } = changedSessions(before, after);
  const impacted = new Set(removed.map((b) => b.task.id));
  const moved = Array.from(impacted, (id) => ({
    id,
    title: removed.find((b) => b.task.id === id)!.task.title,
    before: removed.filter((b) => b.task.id === id),
    after: added.filter((b) => b.task.id === id),
  }));
  return { moved, added: added.filter((b) => !impacted.has(b.task.id)) };
}

export function schedulePreview(v: Student, p: Proposal) {
  const before = arrange(v.journal, v.jobs, v.now);
  const update = projectEdit(v.journal, v.jobs, p, v.now, 'preview');
  const after = update ? arrange(update.journal, update.jobs, v.now) : before;
  const { added, removed } = changedSessions(before.blocks, after.blocks);
  const firstDay =
    p.kind === 'hold'
      ? p.value.date
      : p.kind === 'revise'
        ? (p.value?.date ?? p.before.date)
        : added[0]?.date;
  const blocked =
    !update ||
    ((p.kind === 'plan' || p.kind === 'extend' || (p.kind === 'shift' && p.window !== null)) &&
      after.shortfalls.length > 0);
  return {
    added,
    removed,
    conflicts: after.shortfalls,
    firstDay,
    blocked,
    valid: !!update,
    priorityLimited: after.priorityLimited,
    priorityCost: after.priorityCost,
    newPriorityCost: after.priorityCost.find(
      (c) => !before.priorityCost.some((old) => old.task.id === c.task.id && old.minutes === c.minutes),
    ),
  };
}

// Keep the exception local to this evening. Don't propose a change that leaves a shortfall.
export function adjustment(v: Student) {
  const base = v.journal.prefs.end;
  const from = endOn(v.journal, v.now.day);
  if (!arrange(v.journal, v.jobs, v.now).shortfalls.length) return;
  for (let n = from + 15; n <= Math.min(1260, base + 60); n += 15) {
    const p = { kind: 'extend' as const, date: v.now.day, from, end: n };
    if (!schedulePreview(v, p).blocked) return p;
  }
}
export function eventFields({ label, date, start, end, weekly }: Hold) {
  return { label, date, start, end, weekly };
}

export function inverse(p: Proposal, result: Student, previous?: Student): Undo | undefined {
  switch (p.kind) {
    case 'plan':
      return { kind: 'undoPlan', batch: p.batch };
    case 'priority':
      return { ...p, before: p.value, value: p.before };
    case 'shift':
      return { ...p, before: p.window, window: p.before };
    case 'log':
      return result.journal.finishes.some((f) => f.id === p.id)
        ? undefined
        : { ...p, from: p.to, to: p.from };
    case 'extend':
      return { ...p, from: p.end, end: p.from };
    case 'hold': {
      const before = result.journal.holds.at(-1);
      return before ? { kind: 'revise', before, value: null } : undefined;
    }
    case 'revise': {
      if (p.value)
        return { kind: 'revise', before: { ...p.value, id: p.before.id }, value: eventFields(p.before) };
      const restoreFor = Object.entries(previous?.journal.timing ?? {}).flatMap(([id, w]) =>
        w.afterId === p.before.id ? [{ id, date: w.date, only: w.only }] : [],
      );
      return { kind: 'hold', value: eventFields(p.before), ...(restoreFor.length ? { restoreFor } : {}) };
    }
  }
}
export function canUndo(v: Student, u: Undo) {
  const j = v.journal;
  if (u.kind !== 'undoPlan') {
    const edit = projectEdit(j, v.jobs, u, v.now, 'preview');
    if (!edit) return false;
    return !(u.kind === 'shift' && u.window && arrange(edit.journal, edit.jobs, v.now).shortfalls.length);
  }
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
