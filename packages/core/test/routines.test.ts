import { describe, it, expect } from 'vitest';
import {
  allHolds,
  arrange,
  blankCampus,
  change,
  newJournal,
  personalItems,
  occurs,
  plusDay,
  priorityOf,
  projection,
  repeatDates,
  type Actor,
  type Action,
  type PersonalAction,
  type PlannerSource,
  type Student,
  type Work,
} from '../src/compass';

const day = '2026-12-21',
  now = { day, minute: 435 };
const actor: Actor = { id: 's', name: 'S', role: 'student' };
const task: Work = { id: 'a', title: 'Essay', subject: '', url: '', due: day, by: 1200, minutes: 30 };
const item = (id: string, by: number, minutes = 30) => ({ ...task, id, title: id, by, minutes });
function setup(work: Work[] = []) {
  const c = blankCampus();
  c.students = [actor];
  c.teachers = [{ id: 't', name: 'T' }];
  c.courses = [{ id: 'x', name: 'Maths', members: ['s'], teacher: 't' }];
  c.work = work.map((w) => ({ ...w, course: 'x', recipients: null }));
  c.journals.s = newJournal();
  const view = () => projection(c, actor, now) as Student;
  const plan = () => arrange(view().journal, view().jobs, now);
  const save = (cmd: Action) => change(c, actor, cmd, now, crypto.randomUUID());
  const staff = () => projection(c, { role: 'teacher', id: 't', name: 'T' }, now);
  return { view, plan, save, c, staff };
}

describe('priority without changing deadlines', () => {
  it('respects a tight earlier deadline, promotes before other flexible tasks and rejects stale changes', () => {
    const { save, plan, view } = setup([item('A', 990), item('B', 1100), item('C', 1200)]);
    expect(plan().blocks.map((b) => b.task.id)).toEqual(['A', 'B', 'C']);
    const cmd = { kind: 'priority', id: 'C', before: 'medium', value: 'asap' } as const;
    expect(save(cmd)).toBe(true);
    expect(save(cmd)).toBe(false);
    expect(plan().blocks.map((b) => b.task.id)).toEqual(['A', 'C', 'B']);
    expect(plan().priorityLimited).toBe(true);
    expect(plan().shortfalls).toEqual([]);
    expect(view().jobs.map((t) => t.by)).toEqual([990, 1100, 1200]);
    expect(save({ ...cmd, before: 'asap', value: 'medium' })).toBe(true);
    expect(plan().blocks.map((b) => b.task.id)).toEqual(['A', 'B', 'C']);
  });
  it('orders all four priorities, protects fixed starts and keeps XP tied to assignment origin', () => {
    const { save, plan, view } = setup([item('B', 1200), item('A', 1200), item('C', 1200)]);
    expect(save({ kind: 'priority', id: 'A', before: 'medium', value: 'low' })).toBe(true);
    expect(save({ kind: 'priority', id: 'C', before: 'medium', value: 'high' })).toBe(true);
    expect(save({ kind: 'own', value: { ...task, title: 'D' }, priority: 'asap' })).toBe(true);
    const student = view(),
      id = student.journal.personal[0]!.id;
    expect(plan().blocks.map((b) => priorityOf(student.journal, b.task))).toEqual([
      'asap',
      'high',
      'medium',
      'low',
    ]);
    expect(save({ kind: 'shift', id, before: null, window: { date: day, only: true, from: 1150 } })).toBe(
      true,
    );
    expect(plan().blocks.find((b) => b.task.id === id)?.at).toBe(1150);
    expect(save({ kind: 'complete', id })).toBe(true);
    expect(save({ kind: 'priority', id, before: 'asap', value: 'high' })).toBe(false);
    expect(view().score).toMatchObject({ xp: 5, week: 0 });
  });
  it('never increases per-task shortfall against deadline order under mixed constraints', () => {
    for (let k = 0; k < 110; k++) {
      const j = newJournal();
      j.prefs.focus = 10 + (k % 7) * 5;
      j.holds = [{ id: 'h', label: 'Travel', date: day, start: 1000 + k, end: 1025 + k, weekly: false }];
      const tasks = Array.from({ length: 8 }, (_, i) =>
        item('t' + i, 984 + ((i * 13 + k * 17) % 211), 5 + ((i * k * 7) % 68)),
      );
      j.timing = { t2: { date: day, only: true, from: 1002 + k } };
      const base = arrange(j, tasks, now);
      j.priorities = { t1: 'low', t4: 'high', t6: 'asap', t7: 'high' };
      const current = arrange(j, tasks, now);
      for (const c of current.shortfalls)
        expect(c.minutes).toBeLessThanOrEqual(
          base.shortfalls.find((x) => x.task.id === c.task.id)?.minutes ?? 0,
        );
      current.blocks.forEach((b, i) => {
        expect(b.end).toBeLessThanOrEqual(b.task.by);
        if (i > 0) expect(b.at).toBeGreaterThanOrEqual(current.blocks[i - 1]!.end + 5);
        expect(b.end <= 1000 + k || b.at >= 1025 + k).toBe(true);
      });
    }
  });
});

const series: PersonalAction = {
  kind: 'own',
  value: { title: 'Reading', subject: '', url: '', due: day, by: 1200, minutes: 15 },
  repeat: { days: [1, 3], interval: 1, until: '2027-01-29' },
  priority: 'high',
};
describe('recurring assignments', () => {
  it('keeps reviewed starts stable when two series share deadlines and the saved id sorts earlier', () => {
    const { c, view, plan } = setup();
    const second = { ...series, value: { ...series.value, title: 'Weekly vocabulary' } };
    expect(change(c, actor, series, now, 'feecd000-0000-4000-a000-000000000001')).toBe(true);
    const v = view();
    const items = personalItems(v.journal, second, now, 'preview')!;
    const preview = arrange(v.journal, [...v.jobs, ...items], v.now);
    expect(change(c, actor, second, now, '00000000-0000-4000-a000-000000000002')).toBe(true);
    const starts = (s: ReturnType<typeof arrange>) =>
      s.blocks.map(({ date, at, task }) => [date, at, task.title]);
    expect(starts(plan())).toEqual(starts(preview));
  });
  it('generates alternate weeks by school week including the inclusive end date', () => {
    expect(repeatDates(day, { days: [1, 3], interval: 2, until: '2027-01-06' })).toEqual([
      day,
      '2026-12-23',
      '2027-01-04',
      '2027-01-06',
    ]);
    expect(repeatDates(day, { days: [2], interval: 1, until: '2027-01-06' })).toEqual([]);
    expect(repeatDates(day, { days: [1], interval: 1, until: '2029-01-06' })).toEqual([]);
  });
  it('schedules each evening once and does not create false shortfalls after the planning horizon', () => {
    const { plan, view, save } = setup();
    expect(save(series)).toBe(true);
    expect(save(series)).toBe(false);
    expect(view().jobs.length).toBeGreaterThan(plan().open.length);
    expect(plan().conflicts).toEqual([]);
    expect(plan().blocks.every((b) => b.date === b.task.due)).toBe(true);
    const [a, b, c, d] = view().jobs;
    expect(save({ kind: 'complete', id: a!.id })).toBe(true);
    expect(save({ kind: 'complete', id: a!.id })).toBe(false);
    expect(save({ kind: 'remove', id: b!.id })).toBe(true);
    expect(save({ kind: 'focus', id: d!.id, minutes: 5 })).toBe(true);
    expect(save({ kind: 'remove', id: d!.id })).toBe(false);
    expect(save({ kind: 'stopRepeat', id: c!.id })).toBe(true);
    expect(view().jobs.map((w) => w.id)).toEqual([a!.id, d!.id]);
    expect(view().journal.progress[d!.id]).toBe(5);
    expect(view().score).toMatchObject({ xp: 5, week: 0 });
  });
  it('prepares morning deadlines the evening before and rolls the active window forward', () => {
    const { plan, view, save } = setup();
    expect(save({ ...series, value: { ...series.value, due: '2026-12-23', by: 540 } })).toBe(true);
    expect(plan().blocks[0]!.date).toBe('2026-12-22');
    const s = view();
    const later = arrange(s.journal, s.jobs, { day: '2027-01-26', minute: 435 });
    expect(later.blocks.at(-1)?.date).toBe('2027-01-26');
    expect(later.overdue.length).toBeGreaterThan(0);
  });
});

const feed = (mode: PlannerSource['mode'] = 'busy'): PlannerSource => ({
  id: crypto.randomUUID(),
  version: crypto.randomUUID(),
  name: 'Private diary',
  mode,
  linked: false,
  showNames: false,
  allDay: false,
  through: plusDay(day, 30),
  events: [],
  tasks: [],
});
const entry = { label: '', start: 960, end: 1020, key: 'e'.repeat(32), date: day };
const sourceAction = (s: PlannerSource, before: string | null = null) =>
  ({ kind: 'source', id: s.id, before, value: s }) as const;
describe('read-only sources and enrolled classes', () => {
  it('unions overlaps, skips stale updates and disconnects one source at a time', () => {
    const { plan, view, save, staff } = setup([task]);
    const a = { ...feed(), events: [entry] };
    const b = {
      ...feed('classes'),
      name: 'Timetable',
      showNames: true,
      events: [{ ...entry, label: 'Private class', start: 975, end: 1060 }],
    };
    expect(save(sourceAction(a))).toBe(true);
    expect(save(sourceAction(b))).toBe(true);
    expect(plan().blocks[0]!.at).toBe(1060);
    expect(
      save({ kind: 'hold', value: { label: 'Travel', date: day, start: 970, end: 1050, weekly: false } }),
    ).toBe(false);
    expect(save({ kind: 'release', id: allHolds(view().journal)[0]!.id })).toBe(false);
    expect(save(sourceAction({ ...a, version: crypto.randomUUID(), events: [] }))).toBe(false);
    expect(save({ kind: 'source', id: b.id, before: b.version, value: null })).toBe(true);
    expect(plan().blocks[0]!.at).toBe(1020);
    expect(allHolds(view().journal)).toHaveLength(1);
    expect(JSON.stringify(staff())).not.toMatch(/Private diary|Timetable|Private class/);
  });
  it('preserves progress, estimates and completion on due date revisions and removal', () => {
    const { save, view, plan, staff } = setup();
    const source = {
      ...feed('tasks'),
      tasks: [
        {
          key: 'f'.repeat(32),
          title: 'Private journal',
          due: day,
          by: 1200,
          priority: 'low' as const,
          minutes: 30,
        },
      ],
    };
    expect(save(sourceAction(source))).toBe(true);
    const id = view().jobs[0]!.id;
    save({ kind: 'focus', id, minutes: 10 });
    save({ kind: 'effort', id, minutes: 35 });
    const updated = {
      ...source,
      version: crypto.randomUUID(),
      tasks: [{ ...source.tasks[0]!, due: plusDay(day, 1) }],
    };
    expect(save(sourceAction(updated, source.version))).toBe(true);
    expect(plan().blocks[0]!.end).toBe(985);
    expect(view().jobs).toMatchObject([{ minutes: 35, due: plusDay(day, 1) }]);
    expect(save({ kind: 'complete', id })).toBe(true);
    expect(save(sourceAction({ ...updated, version: crypto.randomUUID() }, updated.version))).toBe(true);
    expect(plan().open).toHaveLength(0);
    expect(view().score).toMatchObject({ week: 0, xp: 5 });
    expect(JSON.stringify(staff())).not.toMatch(/Private/);
    expect(
      save({ kind: 'source', id: source.id, before: view().journal.sources![0]!.version, value: null }),
    ).toBe(true);
    expect(view().jobs).toHaveLength(1);
    expect(view().jobs[0]!.sourceId).toBeUndefined();
  });
  it('refuses malformed values, duplicate keys, hidden labels and unexpected source types', () => {
    const { save, view } = setup();
    const a = feed();
    for (const events of [
      [entry, entry],
      [{ ...entry, label: 'not masked' }],
      [{ ...entry, end: 1441 }],
      [{ ...entry, date: '2026-02-31' }],
    ]) {
      expect(save(sourceAction({ ...a, events }))).toBe(false);
    }
    expect(save(sourceAction({ ...a, mode: 'tasks', events: [entry] }))).toBe(false);
    expect(allHolds(view().journal)).toHaveLength(0);
  });
  it('uses only live class times and never copies them into stored holds', () => {
    const { c, plan, view, save } = setup([task]);
    c.lessons = { x: [{ day: 1, start: 960, end: 1020 }] };
    expect(plan().blocks[0]!.at).toBe(1020);
    expect(occurs(allHolds(view().journal)[0]!, plusDay(day, 7))).toBe(true);
    expect(save({ kind: 'priority', id: 'a', before: 'medium', value: 'high' })).toBe(true);
    expect(c.journals.s?.school).toBeUndefined();
    c.lessons.x![0]!.end = 1080;
    expect(plan().blocks[0]!.at).toBe(1080);
    c.courses[0]!.members = [];
    expect(allHolds(view().journal)).toEqual([]);
  });
});
it('never places work before its imported release time, even with an ASAP override or requested shift', () => {
  const { plan, save, view } = setup([task]);
  const source = {
    ...feed('tasks'),
    tasks: [
      {
        key: 'a'.repeat(32),
        title: 'Unlocks after class',
        available: { day: plusDay(day, 1), minute: 1020 },
        due: plusDay(day, 1),
        by: 1110,
        minutes: 30,
        priority: 'asap' as const,
      },
    ],
  };
  expect(
    save(
      sourceAction({
        ...source,
        tasks: [{ ...source.tasks[0]!, available: { day: plusDay(day, 1), minute: 1111 } }],
      }),
    ),
  ).toBe(false);
  expect(save(sourceAction(source))).toBe(true);
  expect(plan().blocks).toMatchObject([
    { at: 960, task: { id: 'a' } },
    { date: plusDay(day, 1), at: 1020, task: { title: 'Unlocks after class' } },
  ]);
  const id = view().journal.personal[0]!.id;
  expect(save({ kind: 'shift', id, before: null, window: { date: day, from: 960, only: true } })).toBe(false);
  expect(
    save({ kind: 'shift', id, before: null, window: { date: plusDay(day, 1), from: 1035, only: true } }),
  ).toBe(true);
  expect(plan().blocks.at(-1)?.at).toBe(1035);
});

it('uses the previous study day only if a calendar blocks recurring work, and respects an explicit release', () => {
  const { save, plan, c, view } = setup();
  const tue = plusDay(day, 1);
  expect(
    save({
      ...series,
      value: { ...series.value, due: tue },
      repeat: { days: [2], interval: 1, until: plusDay(tue, 7) },
    }),
  ).toBe(true);
  expect(plan().blocks.map((b) => b.date)).toEqual([tue, plusDay(tue, 7)]);
  const event = { ...entry, date: tue, start: 950, end: 1210 };
  const closed = { ...feed(), events: [event] };
  expect(save(sourceAction(closed))).toBe(true);
  expect(plan().blocks.map((b) => b.date)).toEqual([day, plusDay(tue, 7)]);
  expect(plan().shortfalls).toHaveLength(0);
  const task = view().jobs[0]!;
  c.journals.s!.timing = { [task.id]: { date: tue, from: 960, only: true } };
  expect(plan().shortfalls).toMatchObject([{ minutes: 15 }]);
  expect(save({ kind: 'source', id: closed.id, before: closed.version, value: null })).toBe(true);
  expect(plan().blocks[0]?.date).toBe(tue);
});
it('undoing a priority override goes back to following the imported priority', () => {
  const { view, save } = setup();
  const source = {
    ...feed('tasks'),
    tasks: [
      {
        key: 'a'.repeat(32),
        title: 'Prepare slides',
        due: plusDay(day, 1),
        by: 1100,
        minutes: 15,
        priority: 'high' as const,
      },
    ],
  };
  expect(save(sourceAction(source))).toBe(true);
  const id = view().journal.personal[0]!.id;
  expect(save({ kind: 'priority', id, before: 'high', value: 'low' })).toBe(true);
  expect(save({ kind: 'priority', id, before: 'low', value: 'high' })).toBe(true);
  expect(
    save(
      sourceAction(
        { ...source, version: crypto.randomUUID(), tasks: [{ ...source.tasks[0]!, priority: 'asap' }] },
        source.version,
      ),
    ),
  ).toBe(true);
  expect(priorityOf(view().journal, view().jobs[0]!)).toBe('asap');
});

it('reconnects completed and partially logged external work under a new source without new copies or XP', () => {
  const { save, view, plan } = setup();
  const source = {
    ...feed('tasks'),
    tasks: ['a', 'b'].map((k) => ({
      key: k.repeat(32),
      title: 'Notes ' + k,
      due: plusDay(day, 1),
      by: 1200,
      priority: 'medium' as const,
      minutes: 25,
    })),
  };
  expect(save(sourceAction(source))).toBe(true);
  const [finished, partial] = view().jobs.map((t) => t.id);
  expect(save({ kind: 'complete', id: finished! })).toBe(true);
  expect(save({ kind: 'focus', id: partial!, minutes: 10 })).toBe(true);
  expect(save({ kind: 'source', id: source.id, before: source.version, value: null })).toBe(true);
  const second = { ...source, id: crypto.randomUUID(), version: crypto.randomUUID() };
  expect(save(sourceAction(second))).toBe(true);
  expect(view().jobs.map((w) => w.id)).toEqual([finished, partial]);
  expect(save(sourceAction({ ...second, version: crypto.randomUUID() }, second.version))).toBe(true);
  expect(plan().open.map((w) => w.id)).toEqual([partial]);
  expect(plan().blocks.map((b) => b.end - b.at)).toEqual([15]);
  expect(save({ kind: 'complete', id: finished! })).toBe(false);
  expect(view().score.xp).toBe(5);
});
