import { it, expect, describe } from 'vitest';
import { accessFor, allHolds, validRoutine, plusDay, type CheckReply } from '@murshid/core/compass';
import {
  openWeek,
  commitSample,
  student,
  teacherView,
  update,
  addReport,
  now,
  propose,
  tryChange,
} from '../judges/week';
import { sampleCheck, explainReply } from './class-check';
const week = () => {
  const w = addReport(openWeek(), 90);
  return update(
    tryChange(w, propose(w, 'Family dinner tonight from 6 to 7 pm', false).edit!)!,
    'share',
    true,
  );
};
const query = { course: 'physics', date: plusDay(now.day, 1), minutes: 120 };
const hooks = () => {
  const received: CheckReply[] = [];
  return { signal: new AbortController().signal, onReply: (r: CheckReply) => received.push(r), received };
};
describe('class check protocol', () => {
  it('checks eight planners independently and returns only coarse, opt-in information', async () => {
    const w = week(),
      teacher = teacherView(w);
    const check = sampleCheck(w.campus, teacher.actor, now);
    const actions = hooks();
    const { result, cached } = await check(query, actions);
    expect(cached).toBe(false);
    expect(actions.received).toHaveLength(8);
    expect(result).toMatchObject({
      fits: 5,
      total: 8,
      unknown: 1,
      alternative: { date: plusDay(now.day, 3), fits: 7 },
    });
    expect(JSON.stringify(result) + JSON.stringify(teacher)).not.toMatch(
      /fencing|travel|Family dinner|Family time|Lunch|Breakfast|School bus|sports hall|routineVersion/i,
    );
    const alex = result.replies.find((r) => r.id === 's1')!;
    expect(explainReply(alex, false)).toMatch(/extracurricular/i);
    expect(explainReply(alex, true)).toMatch(/اللامنهجية/);
    expect(alex.score).toBeLessThan(100);
    for (const r of result.replies)
      expect(Object.keys(r).every((k) => ['id', 'score', 'reason'].includes(k))).toBe(true);
    const later = await check({ ...query, date: plusDay(now.day, 3) }, hooks());
    expect(later.result.fits).toBe(7);
    expect(later.result.replies.find((r) => r.id === 's1')?.score).toBe(100);
  });
  it('never reuses a result after revocation, class change, update or manual refresh', async () => {
    const w = week(),
      actor = teacherView(w).actor;
    const check = sampleCheck(w.campus, actor, now);
    const a = await check(query, hooks());
    a.result.replies[0].score = 0;
    const b = await check(query, hooks());
    expect(b.cached).toBe(true);
    expect(b.result.replies[0].score).toBe(100);
    expect((await check(query, { ...hooks(), refresh: true })).cached).toBe(false);
    const second = await check({ ...query, course: 'robotics' }, hooks());
    expect(second.cached).toBe(false);
    expect(second.result.total).toBe(4);
    const next = update(w, 'share', false);
    const denied = await sampleCheck(next.campus, actor, now)(query, hooks());
    expect(denied.cached).toBe(false);
    expect(denied.result.replies[0]).toEqual({ id: 's0', score: null });
    await expect(sampleCheck(w.campus, { ...actor, id: 'other' }, now)(query, hooks())).rejects.toThrow();
    const controller = new AbortController();
    controller.abort();
    await expect(check(query, { ...hooks(), signal: controller.signal })).rejects.toThrow();
  });
  it('keeps routine changes versioned and isolated from classroom details', () => {
    const w = week();
    const j = student(w).journal;
    expect(allHolds(j).some((h) => h.label === 'Lunch')).toBe(true);
    expect(validRoutine(j.routine!)).toBe(true);
    expect(validRoutine([...j.routine!, { ...j.routine![0], id: 'other' }])).toBe(false);
    const cmd = { kind: 'routine' as const, parts: j.routine!.slice(1), before: null };
    const next = commitSample(w, 'student', cmd)!;
    expect(commitSample(next, 'student', cmd)).toBeUndefined();
    expect(commitSample(w, 'teacher', cmd)).toBeUndefined();
    expect(commitSample(w, 'admin', cmd)).toBeUndefined();
    expect(accessFor(next.campus, 's0')).toEqual({ teams: true, calendar: true, email: false });
    expect(JSON.stringify(teacherView(next))).not.toMatch(/Breakfast|School bus|Family time/i);
  });
});
