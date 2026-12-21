import { describe, expect, it, vi } from 'vitest';
import { calendarPrefix, clearCalendarLinks } from '../../lib/calendar-session';
import {
  arrange,
  blankCampus,
  change,
  projectSource,
  projection,
  type Student,
  type Action,
  type SourceAction,
  type PlannerSource,
  type SourceEvent,
  type SourceTask,
} from '@murshid/core/compass';
import { buildDraft, sourceDiff, previewSource } from './calendar-sources';
import { planningContext } from './proposals';
import { dayFacts, studyWindowDefaults } from './day';

const day = '2026-12-22',
  yesterday = '2026-12-21',
  now = { day, minute: 430 };
const actor = { name: 'Me', id: 's', role: 'student' } as const;
const source = (events: SourceEvent[] = [], tasks: SourceTask[] = []): PlannerSource => ({
  name: 'Private diary',
  showNames: false,
  mode: tasks.length ? 'tasks' : 'busy',
  version: crypto.randomUUID(),
  id: crypto.randomUUID(),
  events,
  tasks,
  linked: true,
  allDay: false,
  through: '2027-01-29',
});
const event = { key: 'a'.repeat(32), label: '', date: day, start: 960, end: 990 };
const rows = {
  events: [event],
  tasks: [],
  through: '2027-01-30',
  defaulted: 0,
  skipped: 0,
  allDaySkipped: 0,
  outside: 0,
};
const task = {
  key: 'f'.repeat(32),
  title: 'Practice French',
  due: yesterday,
  minutes: 30,
  by: 1200,
  priority: 'medium' as const,
};
const action = (v: PlannerSource): SourceAction => ({ kind: 'source', id: v.id, before: null, value: v });
function workspace() {
  const c = blankCampus();
  c.students = [actor];
  c.courses = [{ id: 'x', name: 'Maths', teacher: 'm', members: ['s'] }];
  c.work = [
    {
      id: 'task',
      title: 'Worksheet',
      url: '',
      minutes: 30,
      by: 1200,
      due: day,
      subject: '',
      course: 'x',
      recipients: null,
    },
  ];
  const v = () => projection(c, actor, now) as Student;
  const save = (edit: Action) => change(c, actor, edit, now, crypto.randomUUID());
  return { v, save };
}
describe('calendar review', () => {
  it('ignores expired events and counts actual date changes, removals and additions', () => {
    const old = source([{ ...event, date: yesterday, key: 'c'.repeat(32) }, event]);
    const same = buildDraft(old, rows, old, 'webcal://calendar.example.test/test.ics');
    expect(sourceDiff(old, same.action.value, day).total).toBe(0);
    expect(sourceDiff(old, source([{ ...event, end: 1010 }]), day).changed).toHaveLength(1);
    expect(sourceDiff(old, source([]), day).removed).toEqual([event]);
    expect(sourceDiff(old, null, day).removed).toHaveLength(2);
    expect(sourceDiff(old, source([event, { ...event, key: 'e'.repeat(32) }]), day).added).toHaveLength(1);
  });
  it('keeps overdue imported work visible when a new rolling feed has moved on', () => {
    const { v, save } = workspace();
    const old = source([], [task]);
    expect(save(action(old))).toBe(true);
    const draft = buildDraft(
      old,
      { ...rows, events: [], tasks: [{ ...task, due: day, key: 'c'.repeat(32) }] },
      old,
    );
    expect(save(draft.action)).toBe(true);
    const view = v();
    expect(arrange(view.journal, view.jobs, now).overdue).toMatchObject([{ title: 'Practice French' }]);
    expect(view.journal.personal).toHaveLength(2);
  });
  it('previews the same schedule as saving without applying it or disclosing private fields', () => {
    const { v, save } = workspace();
    const old = source([event]);
    const edit = action(old);
    expect(previewSource(v(), edit)).toMatchObject({
      before: 990,
      after: 1020,
      overlaps: [],
      moved: [{ title: 'Worksheet', before: [{ at: 960 }], after: [{ at: 990 }] }],
    });
    expect(v().journal.sources).toBeUndefined();
    expect(save(edit)).toBe(true);
    const draft = buildDraft(old, rows, old, 'webcal://example.test/hidden-feed-token');
    expect(JSON.stringify(draft.action)).not.toContain('hidden-feed-token');
    expect(previewSource(v(), draft.action)).toMatchObject({ diff: { total: 0 }, newBlocks: [], moved: [] });
    expect(save(draft.action)).toBe(true);
    expect(previewSource(v(), draft.action)).toBeUndefined();
    expect(projectSource(v().journal, draft.action, now)).toBeUndefined();
    const view = v();
    expect(JSON.stringify(planningContext(view))).not.toMatch(/diary|Worksheet|hidden-feed-token/);
    expect(view.journal.sources).toHaveLength(1);
    expect(arrange(view.journal, view.jobs, now).blocks[0]?.end).toBe(1020);
  });
});

describe('external changes after a student has picked a study time', () => {
  it('keeps a chosen window, flags an earlier due date and offers another time without erasing progress', () => {
    const { v, save } = workspace();
    const tomorrow = '2026-12-23';
    const sourceTask = { ...task, due: tomorrow };
    const original = source([], [sourceTask]);
    expect(save(action(original))).toBe(true);
    const id = v().journal.personal[0]!.id;
    const slot = { date: tomorrow, from: 1030, only: true };
    expect(save({ kind: 'shift', id, before: null, window: slot })).toBe(true);
    expect(save({ kind: 'focus', id, minutes: 10 })).toBe(true);
    const revision = { ...sourceTask, due: day, available: { day, minute: 1050 } };
    const changed = buildDraft(original, { ...rows, events: [], tasks: [revision] }, original);
    const preview = previewSource(v(), changed.action);
    expect(preview?.shortfalls).toMatchObject([{ task: { id }, minutes: 20 }]);
    expect(preview?.restricted).toEqual([id]);
    expect(v().journal.personal[0]!.due).toBe(tomorrow);
    expect(save(changed.action)).toBe(true);
    expect(v().journal.timing?.[id]).toEqual(slot);
    expect(studyWindowDefaults(v(), v().journal.personal[0]!)).toMatchObject({
      first: day,
      date: day,
      from: 1050,
    });
    const alternative = dayFacts(v()).release;
    expect(alternative).toMatchObject({ kind: 'shift', id, window: null });
    expect(save(alternative!)).toBe(true);
    const final = dayFacts(v());
    expect(final.conflicts).toEqual([]);
    expect(final.sessions.find((b) => b.task.id === id)).toMatchObject({ at: 1050, end: 1070 });
    expect(v().journal.progress[id]).toBe(10);
    expect(v().journal.personal[0]!.due).toBe(day);
  });
  it('identifies a newly overdue deadline separately from recoverable shortfalls', () => {
    const { v, save } = workspace();
    const original = source([], [{ ...task, due: day }]);
    expect(save(action(original))).toBe(true);
    const changed = buildDraft(
      original,
      { ...rows, events: [], tasks: [{ ...task, due: day, by: 420 }] },
      original,
    );
    expect(previewSource(v(), changed.action)).toMatchObject({
      shortfalls: [],
      newOverdue: [{ title: task.title }],
    });
    expect(save(changed.action)).toBe(true);
    const identical = buildDraft(
      changed.action.value!,
      { ...rows, events: [], tasks: changed.action.value!.tasks },
      changed.action.value!,
    );
    expect(previewSource(v(), identical.action)?.newOverdue).toEqual([]);
  });
});

it('forgets private calendar links on demo reset and school sign-out without clearing other session data', () => {
  const demoKey = calendarPrefix(true) + 'student:name';
  const schoolKey = calendarPrefix(false) + 'signed:name';
  const keys = [demoKey, schoolKey, 'unrelated', demoKey + '2'];
  vi.stubGlobal('sessionStorage', {
    get length() {
      return keys.length;
    },
    key: (n: number) => keys[n],
    removeItem: (key: string) => keys.splice(keys.indexOf(key), 1),
  });
  try {
    clearCalendarLinks(true);
    expect(keys).toEqual([schoolKey, 'unrelated']);
    clearCalendarLinks(false);
    expect(keys).toEqual(['unrelated']);
    vi.stubGlobal('sessionStorage', undefined);
    expect(() => clearCalendarLinks(true)).not.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});
