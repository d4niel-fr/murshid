import { expect, it } from 'vitest';
import {
  arrange,
  occurs,
  endOn,
  blankCampus,
  change,
  newJournal,
  projection,
  plusDay,
  type Student,
  type Action,
  type Work,
  type Actor,
  type Hold,
} from '../src/compass';

const day = '2026-12-21',
  tomorrow = plusDay(day, 1),
  now = { day, minute: 435 };
const actor: Actor = { role: 'student', id: 's', name: 'A' };
const work: Work = { id: 'a', title: 'Algebra', subject: '10B', minutes: 45, due: day, by: 1080, url: '' };
const bio = { ...work, id: 'b', title: 'Biology', minutes: 60, due: tomorrow, by: 540 };
const english = { ...work, id: 'e', title: 'English', minutes: 35, by: 1200 };
const practice = { date: day, label: 'Practice', start: 1020, end: 1080, weekly: false };
const batch = '899d89ab-7836-4fa6-a934-96c32b4c0692';
function setup(jobs = [work, bio, english]) {
  const c = blankCampus();
  c.courses = [{ id: 'class', name: '10B', teacher: 'T', members: ['s'] }];
  c.students = [actor];
  c.work = jobs.map((w) => ({ ...w, course: 'class', recipients: null }));
  c.journals.s = newJournal();
  const view = (minute = 435) => projection(c, actor, { day, minute }) as Student;
  const plan = (minute = 435) => arrange(view().journal, view().jobs, { day, minute });
  const send = (cmd: Action, minute = 435) => change(c, actor, cmd, { day, minute }, crypto.randomUUID());
  return { c, view, plan, send };
}
it('reschedules the whole day, edits a commitment in place and refuses stale moves and overlaps', () => {
  const { view, plan, send } = setup();
  expect(plan().blocks.at(-1)?.end).toBe(1125);
  expect(send({ kind: 'hold', value: practice })).toBe(true);
  const before = view().journal.holds[0]!;
  const move = { kind: 'revise' as const, before, value: { ...practice, start: 1050, end: 1110 } };
  expect(send(move)).toBe(true);
  expect(send(move)).toBe(false);
  expect(send({ kind: 'hold', value: practice })).toBe(false);
  expect(view().journal.holds).toEqual([{ ...move.value, id: before.id }]);
  expect(plan().blocks.at(-1)?.end).toBe(1185);
  expect(plan().conflicts).toEqual([]);
  expect(send({ kind: 'revise', before: view().journal.holds[0]!, value: null })).toBe(true);
  expect(plan().blocks.at(-1)?.end).toBe(1125);
});
it('keeps a requested Tuesday even with space on Monday, without moving a Wednesday deadline', () => {
  const { view, plan, send } = setup();
  const task = {
    title: 'History',
    due: plusDay(day, 2),
    by: 540,
    minutes: 40,
    window: { date: tomorrow, from: 0, only: true },
  };
  expect(send({ kind: 'plan', batch, tasks: [task] })).toBe(true);
  const history = plan().blocks.filter((b) => b.task.title === 'History');
  expect(history.map((b) => [b.date, b.at, b.end])).toEqual([
    [tomorrow, 960, 990],
    [tomorrow, 995, 1005],
  ]);
  expect(history[0]?.task.due).toBe(plusDay(day, 2));
  expect(send({ kind: 'undoPlan', batch })).toBe(true);
  expect(Object.keys(view().journal.timing ?? {})).toHaveLength(0);
  expect(
    send({ kind: 'plan', batch, tasks: [{ ...task, window: { date: tomorrow, from: 1190, only: true } }] }),
  ).toBe(false);
});
it('keeps earlier time available to other work and rejects a postponement beyond a real deadline', () => {
  const { send, plan } = setup();
  const after = { date: day, from: 1020, only: false };
  expect(send({ kind: 'shift', id: 'a', before: null, window: after })).toBe(true);
  expect(plan().blocks[0]?.task.id).toBe('e');
  expect(
    plan()
      .blocks.filter((x) => x.task.id === 'a')
      .map((b) => b.at),
  ).toEqual([1020, 1055]);
  expect(send({ kind: 'shift', id: 'b', before: null, window: { ...after, date: tomorrow } })).toBe(false);
  expect(plan().blocks.some((x) => x.task.id === 'b' && x.date === day)).toBe(true);
});
it('logs partial progress once and keeps the original estimate and XP intact', () => {
  const { send, view, plan } = setup();
  const cmd = { kind: 'log' as const, id: 'a', from: 0, to: 20 };
  expect(send(cmd)).toBe(true);
  expect(send(cmd)).toBe(false);
  expect(view().jobs[0]?.minutes).toBe(45);
  expect(plan().blocks[0]?.end).toBe(985);
  expect(view().score.xp).toBe(0);
  expect(send({ kind: 'log', id: 'a', from: 20, to: 45 })).toBe(true);
  expect(send({ kind: 'log', id: 'a', from: 20, to: 45 })).toBe(false);
  expect(view().score.xp).toBe(10);
  expect(send({ kind: 'complete', id: 'a' })).toBe(false);
});
it('an exception buys time only for the requested day and cannot be replayed', () => {
  const { view, plan, send } = setup([bio]);
  expect(plan(1185).conflicts[0]?.minutes).toBe(45);
  const cmd = { kind: 'extend' as const, date: day, from: 1200, end: 1260 };
  expect(send(cmd, 1185)).toBe(true);
  expect(send(cmd, 1185)).toBe(false);
  expect(plan(1185).conflicts).toHaveLength(0);
  expect(plan(1185).windows[1]?.gaps[0]?.end).toBe(1200);
  expect(view().journal.prefs.end).toBe(1200);
  expect(send({ ...cmd, from: 1260, end: 1200 }, 1185)).toBe(true);
  expect(plan(1185).conflicts[0]?.minutes).toBe(45);
});
it('weekly holds collide on the recurrence day and cannot create overlapping student bookings', () => {
  const { send } = setup([]);
  expect(send({ kind: 'hold', value: { ...practice, weekly: true } })).toBe(true);
  expect(send({ kind: 'hold', value: { ...practice, date: plusDay(day, 7) } })).toBe(false);
  expect(send({ kind: 'hold', value: { ...practice, date: plusDay(day, 2) } })).toBe(true);
});
it('refuses an outdated draft whose work has since been added, including duplicate rows', () => {
  const { view, send } = setup([work]);
  const task = { title: '  ALGEBRA  ', minutes: 15, due: tomorrow, by: 1200 };
  expect(send({ kind: 'plan', batch, tasks: [task] })).toBe(false);
  const a = { ...task, title: 'Poster' };
  expect(send({ kind: 'plan', batch, tasks: [a, a] })).toBe(false);
  expect(view().journal.personal).toHaveLength(0);
  expect(send({ kind: 'plan', batch, tasks: [a] })).toBe(true);
});
it('accounts for every minute across 240 mixed school days without crossing a deadline, break or hold', () => {
  // Repeatable mixtures of strict dates, partial work, odd durations and weekly events.
  let seed = 912;
  const pick = (n: number) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  for (let i = 0; i < 240; i++) {
    const j = newJournal();
    const time = { day, minute: 800 + pick(440) };
    j.prefs.focus = 10 + pick(80);
    if (i % 2) j.tonight = { date: day, end: 1200 + pick(60) };
    j.holds = Array.from({ length: 4 }, (_, k) => {
      const start = 900 + pick(330);
      return {
        ...practice,
        id: 'h' + k,
        start,
        end: start + 1 + pick(80),
        date: plusDay(day, pick(3)),
        weekly: !!pick(2),
      };
    });
    const tasks = Array.from({ length: 7 }, (_, k) => {
      const id = 't' + k,
        n = pick(3);
      const minutes = 5 + pick(81);
      if (pick(2))
        (j.timing ??= {})[id] = { date: plusDay(day, pick(n + 1)), only: !!pick(2), from: 900 + pick(360) };
      j.progress[id] = pick(minutes);
      return { ...work, id, due: plusDay(day, n), by: 900 + pick(380), minutes };
    });
    const { blocks, conflicts } = arrange(j, tasks, time);
    const accounted = new Map<string, number>();
    for (const { task, minutes } of conflicts) accounted.set(task.id, minutes);
    for (const [k, b] of blocks.entries()) {
      const prev = blocks[k - 1],
        limit = j.timing?.[b.task.id];
      if (prev?.date === b.date && prev.end + 5 > b.at)
        throw new Error('Insufficient break in case ' + i + JSON.stringify([prev, b, j.holds]));
      if (
        b.at < j.prefs.start ||
        (b.date === day && b.at < time.minute) ||
        b.end > endOn(j, b.date) ||
        b.end - b.at > j.prefs.focus ||
        b.at >= b.end
      )
        throw new Error('Outside hours in case ' + i);
      if (b.date > b.task.due || (b.date === b.task.due && b.end > b.task.by))
        throw new Error('Late in case ' + i);
      if (
        limit &&
        (b.date < limit.date ||
          (limit.only && b.date !== limit.date) ||
          (b.date === limit.date && b.at < limit.from))
      )
        throw new Error('Outside study window in case ' + i);
      if (j.holds.some((h) => occurs(h, b.date) && b.at < h.end && b.end > h.start))
        throw new Error('Protected time in case ' + i);
      accounted.set(b.task.id, (accounted.get(b.task.id) || 0) + b.end - b.at);
    }
    expect(tasks.map((t) => accounted.get(t.id))).toEqual(
      tasks.map((t) => t.minutes - (j.progress[t.id] ?? 0)),
    );
  }
});

it('distinguishes missed work from upcoming time that can still be recovered', () => {
  const { send, view, plan } = setup([work, bio]);
  expect(send({ kind: 'log', id: 'b', from: 0, to: 30 }, 1170)).toBe(true);
  const before = plan(1215);
  expect(before.overdue.map((t) => t.id)).toEqual(['a']);
  expect(before.shortfalls.map((t) => t.task.id)).toEqual(['b']);
  expect(send({ kind: 'extend', date: day, from: 1200, end: 1245 }, 1215)).toBe(true);
  expect(plan(1215).conflicts.map((c) => c.task.id)).toEqual(['a']);
  expect(plan(1215).shortfalls).toHaveLength(0);
  expect(view(1215).score.xp).toBe(0);
  expect(
    send({ kind: 'plan', batch, tasks: [{ title: 'Fresh plan', minutes: 10, due: day, by: 1140 }] }, 1215),
  ).toBe(false);
  expect(
    send(
      { kind: 'plan', batch, tasks: [{ title: 'Fresh plan', minutes: 10, due: tomorrow, by: 1140 }] },
      1215,
    ),
  ).toBe(true);
});
