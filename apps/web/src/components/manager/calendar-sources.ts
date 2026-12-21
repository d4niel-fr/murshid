import {
  allHolds,
  arrange,
  occurs,
  projectSource,
  type PlannerSource,
  type SourceAction,
  type Student,
  type SourceEvent,
  type SourceTask,
} from '@murshid/core/compass';
import type { CalendarRows, ImportOptions } from './calendar-import';
import { planImpact } from './proposals';

export const fileLimit = 2 * 1024 * 1024;
export const refreshInterval = 15 * 60000;

export function readFile(text: string, options: ImportOptions): Promise<CalendarRows> {
  if (!text.trim() || text.length > fileLimit) return Promise.reject(new Error('limit'));
  // A dedicated worker keeps even pathological recurrence rules off the UI thread.
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./calendar.worker.ts', import.meta.url));
    const close = () => {
      window.clearTimeout(id);
      worker.terminate();
    };
    const id = window.setTimeout(() => {
      close();
      reject(new Error('limit'));
    }, 8000);
    worker.onmessage = ({ data }) => {
      close();
      if (data.rows) resolve(data.rows);
      else reject(new Error(data.error || 'format'));
    };
    worker.onerror = (e) => {
      e.preventDefault();
      close();
      reject(new Error('format'));
    };
    worker.postMessage({ text, options });
  });
}

export async function fetchLink(link: string) {
  if (!/^((https|webcals?):\/\/)/i.test(link)) throw new Error('link');
  try {
    const response = await fetch('/local-calendar', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      body: JSON.stringify({ link }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('link');
    return await response.text();
  } catch {
    throw new Error('link');
  }
}
export type DraftSource = { action: SourceAction; rows?: CalendarRows; link?: string; automatic?: boolean };
export function buildDraft(
  source: Pick<PlannerSource, 'name' | 'mode' | 'showNames' | 'allDay'>,
  rows: CalendarRows,
  previous?: PlannerSource,
  link?: string,
  automatic = false,
): DraftSource {
  const id = previous?.id ?? crypto.randomUUID();
  const { name, mode, showNames, allDay } = source;
  const value: PlannerSource = {
    id,
    name,
    mode,
    showNames,
    allDay,
    linked: !!link,
    version: crypto.randomUUID(),
    through: rows.through,
    events: rows.events,
    tasks: rows.tasks,
  };
  return { rows, link, automatic, action: { kind: 'source', id, before: previous?.version ?? null, value } };
}

type Entry = SourceTask | SourceEvent;
export const sourceRows = (source?: PlannerSource | null): Entry[] =>
  source ? [...source.events, ...source.tasks] : [];
function signature(row: Entry) {
  return 'date' in row
    ? [row.label, row.date, row.start, row.end]
    : [
        row.title,
        row.due,
        row.by,
        row.minutes,
        row.priority,
        row.recurring,
        row.available?.day,
        row.available?.minute,
      ];
}
// A rolling feed drops yesterday's rows every midnight. Only compare
// dates the new snapshot covers. An explicit disconnect removes the source.
export function sourceDiff(prev?: PlannerSource, next?: PlannerSource | null, today?: string) {
  const before = new Map(sourceRows(prev).map((r) => [r.key, r]));
  const after = new Map(sourceRows(next).map((r) => [r.key, r]));
  const added = Array.from(after.values()).filter((r) => !before.has(r.key));
  const removed = Array.from(before.values()).filter(
    (r) => !after.has(r.key) && (!today || !next || ('date' in r ? r.date : r.due) >= today),
  );
  const changed = Array.from(after.values()).filter(
    (r) =>
      before.has(r.key) && JSON.stringify(signature(r)) !== JSON.stringify(signature(before.get(r.key)!)),
  );
  return { added, removed, changed, total: added.length + removed.length + changed.length };
}

export function previewSource(v: Student, action: SourceAction) {
  const old = v.journal.sources?.find((s) => s.id === action.id);
  const update = projectSource(v.journal, action, v.now);
  if (!update) return;
  const diff = sourceDiff(old, action.value, v.now.day);
  const existingIds = new Set(v.journal.personal.map((t) => t.id));
  const jobs = [...v.jobs.filter((w) => !existingIds.has(w.id)), ...update.personal];
  const before = arrange(v.journal, v.jobs, v.now);
  const after = arrange(update, jobs, v.now);
  const previouslyLate = new Set(before.overdue.map((t) => t.id));
  const newOverdue = after.overdue.filter((t) => !previouslyLate.has(t.id));
  const restricted = after.shortfalls
    .filter(({ task }) => update.timing?.[task.id])
    .map(({ task }) => task.id);
  const { moved, added: newBlocks } = planImpact(before.blocks, after.blocks);
  const all = allHolds(update);
  const overlaps = all.filter(
    (h) =>
      h.sourceId === action.id &&
      all.some((k) => k.id !== h.id && occurs(k, h.date) && h.start < k.end && k.start < h.end),
  );
  const today = (s: typeof before) => s.blocks.filter((b) => b.date === v.now.day).at(-1)?.end;
  return {
    old,
    diff,
    overlaps,
    before: today(before),
    after: today(after),
    newBlocks,
    moved,
    shortfalls: after.shortfalls,
    newOverdue,
    restricted,
  };
}
