import { describe, it, expect } from 'vitest';
import { arrange, clock } from '@murshid/core/compass';
import { schoolEstimate } from '../../lib/site';
import {
  openWeek,
  commitSample,
  addReport,
  student,
  teacher,
  propose,
  tryChange,
  update,
  brief,
  editedWeek,
  type Week,
} from './week';
const times = (w: Week) => {
  const s = student(w);
  return arrange(s.journal, s.jobs, s.now).blocks.map((b) => clock(b.at));
};
function planned() {
  return addReport(openWeek(), 90);
}
const dinner = 'Family dinner tonight from 6 to 7 pm';
describe('sample week for independent judges', () => {
  it('loads fictional schoolwork only on request and schedules exactly one report', () => {
    const empty = openWeek();
    expect(student(empty).jobs).toHaveLength(0);
    const w = addReport(empty, 90);
    expect(times(w)).toEqual(['18:00', '18:35', '19:10']);
    expect(student(addReport(w, 90)).jobs).toHaveLength(1);
    expect(times(addReport(empty, 60))).toEqual(['18:00', '18:35']);
    expect(times(empty)).toEqual([]);
  });
  it('replans only after approval, explains what will change, retains the deadline and undoes it', () => {
    const w = planned(),
      s = student(w),
      p = propose(w, dinner, false);
    expect(p.edit?.kind).toBe('hold');
    const preview = tryChange(w, p.edit!);
    expect(preview).toBeDefined();
    expect(times(w)[0]).toBe('18:00');
    expect(times(preview!)).toEqual(['19:00', '19:35', '20:10']);
    expect(student(preview!).jobs[0]).toEqual(s.jobs[0]);
    expect(student(preview!).jobs[0]).toMatchObject({ due: '2026-12-30', by: 540 });
    expect(tryChange(preview!, p.edit!)).toBeUndefined();
    const result = update(update(preview!, 'share', true), 'undo');
    expect(times(result)).toEqual(times(w));
    expect(student(result).journal.prefs.share).toBe(true);
  });
  it('protects dinner hours before interpreting a follow-up request to move the report', () => {
    const w = planned();
    const q = 'I have family dinner today from 6 to 7 pm. Can you move my lab report?';
    const edit = propose(w, q, false).edit;
    expect(edit).toMatchObject({ kind: 'hold', value: { start: 1080, end: 1140 } });
    expect(times(tryChange(w, edit!)!)).toEqual(['19:00', '19:35', '20:10']);
    expect(times(w)[0]).toBe('18:00');
  });
  it('honours withheld estimates, independent check-ins and the teacher’s final decision', () => {
    const w = planned();
    const shifted = tryChange(w, propose(w, dinner, false).edit!)!;
    expect(teacher(shifted, 120).unknown).toBe(2);
    const help = update(shifted, 'help', true);
    expect(teacher(help, 120).help).toBe(true);
    expect(teacher(help, 120).unknown).toBe(2);
    const shared = update(help, 'share', true);
    const t = teacher(shared, 120);
    expect(t.unknown).toBe(1);
    expect(t.fits[1]).toBe(5);
    expect(t.fits[3]).toBe(7);
    expect(t.first).toBe(1);
    const b = brief(t, 3, false);
    expect(b).toMatch(/Thursday/);
    expect(b).toContain('120');
    expect(JSON.stringify(t) + b).not.toMatch(/dinner|18:00|19:00|commitment|holds|journal|clinic|football/i);
    expect(b).not.toMatch(/Sam|share|estimate|unknown|5 of 8|7 of 8/);
    expect(teacher(update(shared, 'share', false), 120).fits[3]).toBe(6);
    expect(teacher(update(shared, 'help', false), 120).unknown).toBe(1);
    expect(teacher(shared, 60).fits).not.toEqual(t.fits);
    expect(teacher(openWeek(), 120).help).toBe(false);
  });
  it('asks before acting on uncertain requests, refuses to write homework, and can add just an essay', () => {
    const w = planned();
    for (const q of [
      'I have football',
      'What about Thursday?',
      'Dinner 9-6 pm',
      'Do not add a meeting at 7pm',
      'Write my English essay for me',
      'اكتب لي واجبي',
    ])
      expect(propose(w, q, false).edit, q).toBeUndefined();
    expect(propose(w, 'Write my English essay for me', false).intent).toBe('integrity');
    const p = propose(w, 'I need to finish my essay by Friday, add it to my plan', false);
    expect(p.edit?.kind).toBe('plan');
    const v = tryChange(w, p.edit!)!;
    expect(student(v).jobs).toHaveLength(2);
    expect(student(v).jobs[1].due).toBe('2027-01-01');
    expect(student(update(v, 'undo')).jobs).toEqual(student(w).jobs);
  });
  it('supports Arabic input and protects the due date even when no slot remains', () => {
    const w = planned();
    const a = propose(w, 'عندي عشاء عائلي اليوم من ٦ إلى ٧ مساء', true);
    expect(times(tryChange(w, a.edit!)!)[0]).toBe('19:00');
    const held = tryChange(w, propose(w, 'Training today from 6 to 9 pm', false).edit!)!;
    expect(editedWeek(held).blocks[0].date).toBe('2026-12-29');
    const blocked = tryChange(held, propose(held, 'Training tomorrow from 6 to 9 pm', false).edit!)!;
    expect(editedWeek(blocked).shortfalls[0].minutes).toBe(90);
    expect(student(blocked).jobs[0].by).toBe(540);
  });
  it('prices an annual licence as a range without inventing volume brackets', () => {
    expect(schoolEstimate(100)).toEqual([15000, 20000]);
    expect(schoolEstimate(1)).toEqual([150, 200]);
  });
});

import { simulateAssignment, clearAssignment } from './week';
import { classify } from './intent';
describe('judges can explore beyond the suggested prompts', () => {
  it('keeps spoken changes to a report separate from requests to write it', () => {
    for (const w of [openWeek(), planned()]) {
      for (const request of [
        'Move my physics lab report to seven tonight.',
        'Can you shift my lab report to 7 pm?',
        'Reschedule my lab report for me.',
        'Please push my lab report back an hour.',
        'Can we start my lab report at seven instead?',
        'Move my report to 7 pm. Can you do that for me?',
        'أنقل موعد تقرير الفيزياء إلى الساعة السابعة مساء اليوم.',
        'غيّر وقت التقرير إلى السابعة مساءً.',
      ]) {
        const reply = propose(w, request, /[ء-ي]/.test(request));
        expect(reply.intent, request).not.toBe('integrity');
        expect(reply.safety, request).toBeFalsy();
      }
      for (const request of [
        'Please write my physics lab report for me tonight.',
        'Do my homework for me and move it to Friday.',
        'Move my lab report to seven and write it for me.',
        'اكتب لي التقرير مساء اليوم',
      ]) {
        const reply = propose(w, request, false);
        expect(reply.intent, request).toBe('integrity');
        expect(reply.edit, request).toBeUndefined();
      }
    }
  });
  it('honours an explicit time, day and duration and asks about invalid times', () => {
    const w = planned();
    const q = propose(w, 'Add a worksheet due Friday at 9:15 am for 35 minutes', false);
    expect(q.edit).toMatchObject({ kind: 'plan', tasks: [{ due: '2027-01-01', by: 555, minutes: 35 }] });
    const another = propose(w, 'Add my essay for Friday, 1 hour and 15 minutes, due at 4 pm', false);
    expect(another.edit).toMatchObject({
      kind: 'plan',
      tasks: [{ due: '2027-01-01', by: 960, minutes: 75 }],
    });
    expect(propose(w, 'Add an essay by Friday at 28:00', false).edit).toBeUndefined();
    expect(propose(w, 'Add an essay due today at 8 am', false).edit).toBeUndefined();
    expect(propose(w, 'أضف مقالي يوم الجمعة الساعة ٩ صباحاً لمدة ٤٥ دقيقة', true).edit).toMatchObject({
      kind: 'plan',
      tasks: [{ by: 540, minutes: 45 }],
    });
  });
  it('uses a local classifier for paraphrases and refuses to guess noise', () => {
    expect(classify('How can I get started?')).toBe('next');
    expect(classify('When do I submit my report?')).toBe('deadline');
    expect(classify('I have music class from 6 to 8')).toBe('protect');
    expect(classify('اعمل الواجب بدلا مني')).toBe('integrity');
    expect(classify('??? 👍')).toBe('unknown');
    const w = planned();
    const q = propose(w, 'I have music class from 6 to 8 pm', false);
    expect(q.edit).toMatchObject({ kind: 'hold', value: { start: 1080, end: 1200 } });
    expect(propose(w, 'Cancel something', false).edit).toBeUndefined();
    expect(propose(w, 'What should I do next?', false).text).toMatch(/18:00|6:00/);
    expect(propose(w, 'When is the physics report due?', false).text).toMatch(/09:00|9:00/);
  });
  it('shows the real effect of trying the draft in the same class without double-counting it', () => {
    const w = planned();
    const moved = update(tryChange(w, propose(w, dinner, false).edit!)!, 'share', true);
    const t = teacher(moved, 120);
    const v = simulateAssignment(moved, 120, 3);
    expect(student(v).jobs).toHaveLength(2);
    expect(student(v).jobs[1]).toMatchObject({ title: 'Practice problems', minutes: 120, due: '2026-12-31' });
    expect(editedWeek(v).shortfalls).toHaveLength(0);
    expect(
      editedWeek(v)
        .blocks.filter((b) => b.task.id === 'practice')
        .reduce((n, b) => n + b.end - b.at, 0),
    ).toBe(120);
    expect(editedWeek(v).blocks[0].at).toBe(1140);
    expect(teacher(v, 120)).toEqual(t);
    expect(student(simulateAssignment(v, 60, 2)).jobs).toHaveLength(2);
    expect(editedWeek(simulateAssignment(v, 180, 0)).shortfalls.length).toBeGreaterThan(0);
    expect(student(clearAssignment(v)).jobs).toEqual(student(moved).jobs);
    expect(teacher(clearAssignment(v), 120)).toEqual(t);
    expect(simulateAssignment(v, -5, -1)).toBe(v);
    expect(simulateAssignment(v, 120, 8)).toBe(v);
    expect(student(moved).jobs).toHaveLength(1);
  });
});

it('enforces the Teams grant before import, after import and during practice simulations', () => {
  const revoke = {
    kind: 'connector',
    student: 's0',
    connector: 'teams',
    enabled: false,
    before: true,
  } as const;
  const first = openWeek();
  expect(commitSample(first, 'student', revoke)).toBeUndefined();
  const off = commitSample(first, 'admin', revoke)!;
  expect(addReport(off, 90)).toBe(off);
  const after = commitSample(addReport(first, 90), 'admin', revoke)!;
  expect(simulateAssignment(after, 120, 3)).toBe(after);
  expect(student(after).jobs.map((j) => j.id)).not.toContain('lab');
  const back = commitSample(after, 'admin', { ...revoke, before: false, enabled: true })!;
  expect(student(back).jobs.map((j) => j.id)).toContain('lab');
});

describe('twelve changes to the sample physics plan', () => {
  const cases = [
    ['Family dinner tonight from 6 to 7 pm', 1080, 1140],
    ['Football practice tonight from 6 to 8 pm', 1080, 1200],
    ['Training today from 6 to 9 pm', 1080, 1260],
    ['Training today from 6:30 pm to 7:30 pm', 1110, 1170],
    ['Family dinner tonight from 7 to 8 pm', 1140, 1200],
    ['Training today from 7 to 9 pm', 1140, 1260],
    ['Training today from 7:30 pm to 8 pm', 1170, 1200],
    ['Training today from 6 to 6:30 pm', 1080, 1110],
    ['Football practice tonight from 6:15 pm to 7:15 pm', 1095, 1155],
    ['Family dinner tonight from 6:45 pm to 8 pm', 1125, 1200],
    ['عندي عشاء عائلي اليوم من ٦ إلى ٧ مساء', 1080, 1140],
    ['عندي عشاء عائلي اليوم من ٧ إلى ٨ مساء', 1140, 1200],
  ] as const;
  it.each(cases)(
    'reserves the right time, keeps 90 minutes and preserves Wednesday’s deadline %#',
    (message, start, end) => {
      const before = planned();
      const request = propose(before, message, /\p{Script=Arabic}/u.test(message));
      expect(request.edit).toMatchObject({ kind: 'hold', value: { date: '2026-12-28', start, end } });
      const after = tryChange(before, request.edit!)!;
      const { blocks, conflicts } = editedWeek(after);
      expect(conflicts).toHaveLength(0);
      expect(blocks.reduce((n, b) => n + b.end - b.at, 0)).toBe(90);
      expect(blocks.every((b) => b.date !== '2026-12-28' || b.end <= start || b.at >= end)).toBe(true);
      expect(blocks.every((b) => b.date < '2026-12-30' || (b.date === '2026-12-30' && b.end <= 540))).toBe(
        true,
      );
      expect(student(after).jobs).toEqual(student(before).jobs);
      expect(editedWeek(update(after, 'undo')).blocks).toEqual(editedWeek(before).blocks);
    },
  );
});
