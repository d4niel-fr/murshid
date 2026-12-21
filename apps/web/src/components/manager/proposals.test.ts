import { expect, it } from 'vitest';
import {
  blankCampus,
  newJournal,
  projection,
  arrange,
  change,
  type Student,
  type Actor,
  type PlanAction,
} from '@murshid/core/compass';
import { planningContext, parsePlan, schedulePreview, adjustment, canUndo } from './proposals';
import { upstreamMessage } from '../../lib/manager-ai';
const actor: Actor = { role: 'student', id: 'a', name: 'Not shared' };
const now = { day: '2026-12-18', minute: 920 };
const task = { title: 'Secret essay', minutes: 30, by: 1200, due: now.day };
const plan: PlanAction = {
  kind: 'plan',
  batch: 'b5653741-38f2-4f6b-a62e-a3daee8ba666',
  tasks: [task, { ...task, title: 'Secret art' }],
};
function school() {
  const c = blankCampus();
  c.students.push(actor);
  c.journals.a = newJournal();
  const view = () => projection(c, actor, now) as Student;
  return { c, view };
}
it('previews the exact committed blocks, guards retries, and blocks undo after progress', () => {
  const { c, view } = school();
  const preview = schedulePreview(view(), plan);
  expect(preview.added.map((x) => x.at)).toEqual([960, 995]);
  expect(view().jobs).toEqual([]);
  expect(change(c, actor, plan, now, 'x')).toBe(true);
  expect(change(c, actor, plan, now, 'x')).toBe(false);
  expect(arrange(view().journal, view().jobs, now).blocks).toEqual(preview.added);
  const undo = { kind: 'undoPlan' as const, batch: plan.batch };
  expect(canUndo(view(), undo)).toBe(true);
  change(c, actor, { kind: 'focus', minutes: 5, id: view().jobs[1].id }, now, 'y');
  expect(canUndo(view(), undo)).toBe(false);
  expect(change(c, actor, undo, now, 'z')).toBe(false);
  expect(view().jobs).toHaveLength(2);
});
it('never saves a partial or conflicting plan and honours existing private time', () => {
  const { c, view } = school();
  c.journals.a.holds.push({ label: 'Private', date: now.day, id: 'h', start: 995, end: 1230, weekly: false });
  expect(schedulePreview(view(), plan).conflicts).toHaveLength(1);
  expect(change(c, actor, plan, now, 'x')).toBe(false);
  expect(view().jobs).toHaveLength(0);
  expect(adjustment(view())).toBeUndefined();
});
it('offers a small feasible change, without changing the student’s settings', () => {
  const { c, view } = school();
  c.journals.a.prefs.end = 1010;
  c.journals.a.personal.push({ ...task, minutes: 60, id: 'work', url: '', subject: '' });
  const fix = adjustment(view())!;
  expect(fix.end).toBe(1025);
  expect(schedulePreview(view(), fix).conflicts).toEqual([]);
  expect(view().journal.prefs.end).toBe(1010);
});
it('validates an untrusted model plan and does not interpret arbitrary commands', () => {
  const good = parsePlan('Try this.\n[[PLAN]][["Essay",30,1,1200]]', now.day);
  expect(good.plan?.tasks[0].due).toBe('2026-12-19');
  expect(good.text).toBe('Try this.');
  for (const value of [
    '{}',
    '[["Essay",0,1,1200]]',
    '[["Essay",30,-1,1200]]',
    '[["Test",5,0,1440]]',
    '[{"kind":"complete"}]',
    '[["https://x",15,0,960]]',
  ])
    expect(parsePlan('Answer[[PLAN]]' + value, now.day)).toEqual({ text: 'Answer' });
});
it('filters private labels, links, locations and staff identities from outgoing context', () => {
  const { c, view } = school();
  c.journals.a.prefs.place = 'Secret home';
  c.journals.a.prefs.share = true;
  change(c, actor, plan, now, 'x');
  c.courses.push({ name: 'Secret course', id: 'secret', teacher: 't', members: ['a'] });
  for (const v of [view(), projection(c, { id: 't', role: 'teacher', name: 'Secret staff' }, now)]) {
    const context = planningContext(v);
    expect(JSON.stringify(context)).not.toMatch(/secret|Not shared/i);
    const request = upstreamMessage({
      role: v.role,
      history: [],
      message: 'Plan next week',
      context: { ...context, name: 'Secret', focusMinutes: 'Secret' },
    });
    expect(request?.mode).toBe('plan');
    expect(JSON.stringify(request)).not.toMatch(/secret|Not shared/i);
  }
});
it('counts only volunteered estimates for the selected room', () => {
  const { c } = school();
  c.students.push({ id: 'b', name: 'Other' });
  c.courses.push({ name: 'Class', id: 'c', teacher: 't', members: ['a', 'b'] });
  c.rooms.push({ id: 'r', name: 'Room', course: 'c', members: ['b'] });
  c.journals.a.prefs.share = true;
  const v = projection(c, { id: 't', role: 'teacher', name: 'T' }, now);
  expect(planningContext(v, 'c')).toMatchObject({ groupSize: 2, sharedCount: 1 });
  expect(planningContext(v, 'c', 'r')).toMatchObject({ groupSize: 1, sharedCount: 0 });
});
