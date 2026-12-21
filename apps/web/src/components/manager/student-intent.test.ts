import { describe, it, expect } from 'vitest';
import {
  change,
  blankCampus,
  newJournal,
  plusDay,
  projection,
  type Actor,
  type Student,
  type Work,
  type ScheduleEdit,
  type PlanAction,
} from '@murshid/core/compass';
import { localRequest, checkedDraft, studyWindow, modelReply } from './student-intent';
import {
  answerFromPlan,
  dayFacts,
  describeChange,
  lastStart,
  focusForecast,
  nextDeadlineReminder,
} from './day';
import { inverse, canUndo, schedulePreview } from './proposals';
const day = '2026-12-21',
  tue = plusDay(day, 1),
  wed = plusDay(day, 2);
const a: Actor = { id: 's', name: 'A', role: 'student' };
const base = { url: '', subject: '10B', due: day };
const algebra = { ...base, id: 'a', title: 'Algebra worksheet', minutes: 45, by: 1080 };
const english = { ...base, id: 'e', title: 'English reading response', minutes: 35, by: 1200 };
const biology = { ...base, id: 'b', title: 'Biology lab report', minutes: 60, due: tue, by: 540 };
const practice = { label: 'Football practice', date: day, start: 1020, end: 1080, weekly: false };
const plan: PlanAction = {
  kind: 'plan',
  batch: 'b5653741-38f2-4f6b-a62e-a3daee8ba666',
  tasks: [{ title: 'History presentation', minutes: 40, due: wed, by: 540 }],
};
function setup(jobs: Work[] = [algebra, english, biology]) {
  const c = blankCampus();
  c.students = [a];
  c.journals.s = newJournal();
  c.courses = [{ id: '10', teacher: 't', members: ['s'], name: '10B' }];
  c.work = jobs.map((w) => ({ ...w, course: '10', recipients: null }));
  const view = (minute = 435) => projection(c, a, { day, minute }) as Student;
  const apply = (cmd: ScheduleEdit, minute = 435) => {
    expect(change(c, a, cmd, { day, minute }, crypto.randomUUID())).toBe(true);
    return view(minute);
  };
  const ask = (m: string, minute = 435) => localRequest(view(minute), m, false);
  return { c, view, apply, ask };
}
describe('a day with changing plans', () => {
  it('names morning deadlines, updates the finish, and explains a new assignment', () => {
    const old = setup([algebra, biology]).view();
    const answer = localRequest(
      old,
      'I’m on the bus. What do I have due and when do I finish tonight?',
      false,
    )!;
    expect(answer.text).toContain('18:00');
    expect(answer.text).toContain('105 min');
    expect(answer.text).toContain('Biology lab report');
    const { view } = setup();
    const diff = describeChange(old, view(), false);
    expect(diff).toContain('English reading response');
    expect(diff).toContain('18:00 → 18:45');
    expect(
      localRequest(
        view(),
        'My teacher just added some work. What changed? Should I still do algebra first?',
        false,
        undefined,
        diff,
      )?.text,
    ).toContain('Start with Algebra worksheet');
  });
  it('accepts conversational commitments and moves, shortens, replaces and cancels the same object', () => {
    const { apply, ask, view } = setup();
    const add = ask('I have football practice today from 5 to 6 pm. Can you work around it?')!;
    expect(add.proposal).toMatchObject({ kind: 'hold', value: { ...practice, label: 'football practice' } });
    const h = apply(add.proposal!).journal.holds[0];
    const move = ask(
      'Practice got pushed back half an hour. Move it to 5:30–6:30 pm instead, please.',
    )!.proposal!;
    expect(move).toMatchObject({ kind: 'revise', before: h, value: { start: 1050, end: 1110 } });
    expect(schedulePreview(view(), move).blocked).toBe(false);
    const moved = apply(move);
    expect(moved.journal.holds).toHaveLength(1);
    expect(dayFacts(moved).finish).toBe(1185);
    expect(schedulePreview(moved, move).blocked).toBe(true);
    const shorter = ask('Shorten practice by 15 minutes')!.proposal!;
    expect(apply(shorter).journal.holds[0]).toMatchObject({ start: 1050, end: 1095 });
    const replacement = ask('Replace football practice with piano')!.proposal!;
    expect(apply(replacement).journal.holds[0]).toMatchObject({ label: 'Piano', start: 1050, end: 1095 });
    const cancel = ask('Cancel piano')!.proposal!;
    const updated = apply(cancel);
    expect(updated.journal.holds).toHaveLength(0);
    const restore = inverse(cancel, updated)!;
    expect(canUndo(updated, restore)).toBe(true);
    apply(restore as ScheduleEdit);
    expect(canUndo(view(), restore)).toBe(false);
  });
  it('asks before acting on ambiguity and does not convert negation to an edit', () => {
    const { ask, apply } = setup();
    apply({ kind: 'hold', value: practice });
    apply({ kind: 'hold', value: { ...practice, label: 'Team practice', date: tue } });
    expect(ask('Cancel practice')?.choices).toHaveLength(2);
    expect(ask("Don't cancel practice")?.proposal).toBeUndefined();
    expect(ask('I have no practice today')?.proposal).toBeUndefined();
    expect(ask('Can I move Biology to tomorrow?')?.proposal).toBeUndefined();
  });
  it('enforces Tuesday-only on original and revised drafts and makes an impossible day unapprovable', () => {
    const { view } = setup();
    const draft = checkedDraft(
      view(),
      plan,
      'Plan 40 minutes for my history presentation, due Wednesday at 9 am. Please keep tonight clear after biology.',
      false,
    );
    expect(draft.proposal).toMatchObject({ tasks: [{ window: { date: tue, only: false } }] });
    const revised = localRequest(
      view(),
      'Only schedule those 40 minutes on Tuesday. Nothing on Monday, please.',
      false,
      plan,
    )!.proposal!;
    expect(revised).toMatchObject({ tasks: [{ due: wed, window: { date: tue, only: true } }] });
    expect(schedulePreview(view(), revised).added.map((b) => b.date)).toEqual([tue, tue]);
    const wrong = localRequest(view(), 'Only on Friday instead.', false, plan)!.proposal!;
    expect(schedulePreview(view(), wrong).blocked).toBe(true);
    expect(studyWindow('Due Tuesday at 9 am', view())).toBeUndefined();
    expect(studyWindow('فقط يوم الثلاثاء', view())).toMatchObject({ date: tue, only: true });
  });
  it('records minutes, blocks a repeat and preserves the difference between work and submission', () => {
    const { apply, ask, view } = setup();
    const msg =
      'I stopped to catch the bus. I did 20 minutes of algebra, so I only have 25 left. Can you update it?';
    const log = ask(msg, 980)!.proposal!;
    expect(log).toEqual({ kind: 'log', id: 'a', from: 0, to: 20 });
    apply(log, 980);
    expect(ask(msg, 980)?.proposal).toBeUndefined();
    expect(ask('I did 20 minutes of English')?.proposal).toMatchObject({
      kind: 'log',
      id: 'e',
      from: 0,
      to: 20,
    });
    apply({ kind: 'log', id: 'a', from: 20, to: 45 }, 1005);
    const msg2 = ask(
      'I finished my algebra session. Did I submit the worksheet? What do I need to do next?',
      1005,
    )!;
    expect(msg2.text).toMatch(/unconfirmed.*Teams/);
    expect(msg2.text).toContain('Next deadline · English reading response · Today · 20:00');
    expect(view().score.xp).toBe(10);
  });
  it('checks what can wait using actual capacity after a late ride home, in both languages', () => {
    const { apply, ask, view } = setup([english, biology]);
    apply({ kind: 'log', id: 'e', from: 0, to: 30 });
    apply(plan);
    const late = ask(
      'The bus is late, I won’t be home until 7. I’m exhausted. What can I leave until tomorrow?',
      1110,
    )!;
    expect(late.proposal).toMatchObject({ kind: 'hold', value: { start: 1110, end: 1140 } });
    expect(late.text).toMatch(/Biology lab report.*60 min/);
    expect(late.text).toContain('Can wait until tomorrow · History presentation');
    expect(late.text).toContain('20:15');
    apply(late.proposal!, 1110);
    expect(
      ask(
        'Can you check my schedule and confirm whether I actually have time before school for the one due at 9 am?',
        1140,
      )?.text,
    ).toContain('study window starts at 16:00');
    const fix = dayFacts(view(1140)).fix!;
    expect(fix.end).toBe(1215);
    apply(fix, 1140);
    apply({ kind: 'log', id: 'e', from: 30, to: 35 }, 1145);
    apply({ kind: 'log', id: 'b', from: 0, to: 30 }, 1170);
    const tired = ask('أنا تعبان. باقي لي كم دقيقة ضروري أخلصها الليلة؟ وش أقدر أخليه لبكرة؟', 1170)!;
    expect(tired.text).toMatch(/الليلة.+Biology lab report.+30 د/);
    expect(tired.text).toContain('يمكن تأجيلها للغد · History presentation');
    const next = ask('What’s next?', 1215)!;
    expect(next.text.indexOf('Biology')).toBe(0);
    expect(next.proposal).toMatchObject({ kind: 'extend', end: 1245, date: day });
    apply(next.proposal!, 1215);
    apply({ kind: 'log', id: 'b', from: 30, to: 60 }, 1245);
    const summary = answerFromPlan(view(1290), 'recap', false);
    expect(summary).toContain('Done today · English reading response, Biology lab report');
    expect(summary).toContain('Tomorrow · History presentation · 40 min');
    expect(summary).not.toMatch(/Teams.*History/);
  });
  it('respects a request to work after an event and rejects impossible deferrals', () => {
    const { view, apply, ask } = setup();
    apply({ kind: 'hold', value: practice });
    const after = checkedDraft(
      view(),
      plan,
      'Plan 40 minutes for history after football practice',
      false,
    ).proposal!;
    expect(after).toMatchObject({ tasks: [{ window: { date: day, from: 1080 } }] });
    const shift = ask('Postpone biology to tomorrow')!.proposal!;
    expect(schedulePreview(view(), shift).blocked).toBe(true);
    expect(ask('Move English to tomorrow')?.proposal).toMatchObject({ kind: 'shift', id: 'e' });
  });
});
describe('second replay regression cases', () => {
  it('prevents focus coaching from becoming a list of deadlines or an internal command', () => {
    const { ask, view } = setup();
    const prompt =
      'I keep zoning out when I try to study. Can you give me one tiny first step to get started?';
    expect(ask(prompt)).toBeUndefined();
    expect(modelReply(view(), prompt, 'Read just the first line. [[TODAY]]').text).toBe(
      'Read just the first line.',
    );
    for (const marker of ['[[TODAY]]', '[[DAY]]', '[[SCHEDULE]]']) {
      const answer = modelReply(view(), 'Show my workload', marker);
      expect(answer.text).toContain('18:45');
      expect(answer.text).not.toContain('[[');
    }
    expect(
      modelReply(view(), 'Help me with a schedule', 'I have moved your math to 8 pm.').text,
    ).not.toContain('moved');
    expect(
      modelReply(view(), 'Help me with a schedule', 'All set! Your task is now scheduled for 7:45.').text,
    ).not.toContain('7:45');
    expect(modelReply(view(), 'Plan two tasks', '[[PLAN]]{}').proposal).toBeUndefined();
  });
  it('accepts a natural correction without an unrelated duplicate or a silent action', () => {
    const { ask, apply } = setup();
    apply({ kind: 'hold', value: { ...practice, label: 'Piano' } });
    expect(ask('Change piano back to football practice.')?.proposal).toMatchObject({
      kind: 'revise',
      value: practice,
    });
    expect(ask('Change piano to 6 pm')?.proposal).toMatchObject({
      kind: 'revise',
      value: { label: 'Piano', start: 1080, end: 1140 },
    });
    expect(ask('Piano got cancelled')?.proposal).toMatchObject({ kind: 'revise', value: null });
    expect(ask('I don’t need to cancel piano')?.proposal).toBeUndefined();
    expect(ask('Do I have piano at 5?')?.proposal).toBeUndefined();
  });
  it('computes the last feasible start within the actual study hours and breaks', () => {
    const { view, apply, ask } = setup([biology]);
    expect(lastStart(view())).toBe(1135);
    apply({ kind: 'hold', value: { ...practice, start: 1150, end: 1190 } });
    expect(lastStart(view())).toBe(1095);
    expect(ask('How late can I start?')?.text).toContain('18:15');
    const late = setup([biology]);
    late.apply({ kind: 'log', id: 'b', from: 0, to: 30 });
    expect(lastStart(late.view(1215))).toBe(1245 - 30);
    expect(late.ask('What’s next?', 1215)?.text).toContain('20:15');
    expect(lastStart(late.view(1290))).toBeUndefined();
    expect(lastStart(setup([]).view())).toBeUndefined();
  });
  it('takes time on the active session into account without granting XP or logging it', () => {
    const { view, apply } = setup([biology]);
    apply({ kind: 'log', id: 'b', from: 0, to: 30 });
    apply({ kind: 'extend', date: day, from: 1200, end: 1245 }, 1215);
    const atEnd = view(1245);
    const session = { id: 'b', day, minutes: 30, from: 30, started: 1215 };
    const during = focusForecast(atEnd, session);
    expect(dayFacts(during).conflicts).toEqual([]);
    expect(dayFacts(during).finish).toBe(1245);
    expect(atEnd.now.minute).toBe(1245);
    expect(atEnd.score.xp).toBe(0);
    expect(atEnd.journal.progress.b).toBe(30);
    expect(focusForecast(atEnd, { ...session, paused: 10 * 60000 }).now.minute).toBe(1225);
    expect(focusForecast(view(1275), session).now.minute).toBe(1245);
  });
  it('keeps an Arabic shortcut local, including when the planner is locked', () => {
    const { ask } = setup();
    expect(ask('ما الذي يمكن تأجيله؟')?.text).toContain('الليلة');
    expect(ask('وش عندي اليوم؟')?.text).toContain('Algebra');
    expect(ask('ما التالي؟')?.text).toContain('16:00–16:30');
  });
});
it('keeps work after practice when practice moves and asks about ambiguous references', () => {
  const { view, apply } = setup([]);
  apply({ kind: 'hold', value: practice });
  const draft = checkedDraft(
    view(),
    plan,
    'Schedule my history presentation after practice.',
    false,
  ).proposal!;
  const id = apply(draft).journal.personal[0].id;
  const h = view().journal.holds[0];
  expect(dayFacts(view()).blocks[0].at).toBe(1080);
  const move = { kind: 'revise' as const, before: h, value: { ...practice, start: 1110, end: 1140 } };
  expect(schedulePreview(view(), move).added[0].at).toBe(1140);
  expect(apply(move).journal.timing?.[id].from).toBe(1140);
  apply({ kind: 'hold', value: { ...practice, label: 'Swim practice', date: tue } });
  const next = checkedDraft(
    view(),
    { ...plan, tasks: [{ ...plan.tasks[0], title: 'Literature' }] },
    'Schedule literature after practice.',
    false,
  );
  expect(next.proposal).toBeUndefined();
  expect(next.text).toContain('practice');
});
it('can move a flexible task when tired, but never suggests delaying the one due before school', () => {
  const f = setup([biology]);
  f.apply(plan);
  const p = f.ask('I am too tired. What can wait?')!;
  expect(p.text).toContain('History presentation');
  expect(p.proposal).toMatchObject({
    kind: 'shift',
    id: f.view().journal.personal[0].id,
    window: { date: tue },
  });
  expect(f.apply(p.proposal!).jobs[0].due).toBe(tue);
  expect(dayFacts(f.view()).sessions.every((b) => b.task.id === biology.id)).toBe(true);
});
it('never schedules study after an unknown commitment by substituting the deadline', () => {
  const { view, ask, apply } = setup([biology]);
  const q = checkedDraft(view(), plan, 'Schedule History after practice, due Wednesday at 9 am.', false);
  expect(q.proposal).toBeUndefined();
  expect(q.text).toMatch(/time|which/i);
  apply({ kind: 'hold', value: practice });
  expect(ask('Start Biology after practice.')?.proposal).toMatchObject({
    kind: 'shift',
    window: { date: day, from: 1080 },
  });
  expect(ask('Practice got delayed by 30 minutes')?.proposal).toMatchObject({
    kind: 'revise',
    value: { start: 1050, end: 1110 },
  });
  expect(ask('Can I move biology to tomorrow?')?.text).toContain('09:00');
});
it('shows the finish cost of waiting and can release a missed study window with consent', () => {
  const { view, apply, ask } = setup([algebra, biology]);
  const m = ask('What do I have due today?')!;
  expect(m.text).toContain('Finish by 18:00');
  expect(m.text).toContain('Latest safe start 17:10');
  expect(m.text).toContain('19:10');
  const f = setup([]);
  const task = { ...plan.tasks[0], window: { date: day, from: 960, only: true } };
  f.apply({ ...plan, tasks: [task] });
  const v = f.view(1305);
  expect(dayFacts(v).conflicts[0].minutes).toBe(40);
  const fix = f.ask('I missed the session. What’s next?', 1305)!;
  expect(fix.text).toContain('study date');
  expect(fix.proposal).toMatchObject({ kind: 'shift', window: null });
  expect(schedulePreview(v, fix.proposal!).added.every((s) => s.date === tue)).toBe(true);
  expect(f.apply(fix.proposal!, 1305).jobs[0].due).toBe(wed);
});
it('answers alternative school-day phrasing without confusing the planned date and the deadline', () => {
  const { ask, apply, view } = setup();
  const event = { kind: 'hold' as const, value: practice };
  apply(event);
  expect(ask('I got 20 mins of algebra done')?.proposal).toMatchObject({
    kind: 'log',
    id: 'a',
    from: 0,
    to: 20,
  });
  expect(ask('I worked on the algebra worksheet for 20 min.')?.proposal).toMatchObject({
    kind: 'log',
    id: 'a',
    from: 0,
    to: 20,
  });
  expect(ask('Move practice from 5 pm to 5:30 pm')?.proposal).toMatchObject({
    kind: 'revise',
    value: { start: 1050, end: 1110 },
  });
  expect(ask('I am running late. I won’t get back until 7 pm.', 1100)?.proposal).toMatchObject({
    kind: 'hold',
    value: { start: 1100, end: 1140 },
  });
  expect(ask('What is due first tomorrow morning?')?.text).toContain('Biology lab report');
  expect(ask('Did I submit English?')?.text).toContain('unconfirmed');
  expect(ask('Don’t log 20 min of algebra')?.proposal).toBeUndefined();
  expect(ask('I finished algebra early')?.proposal).toMatchObject({ kind: 'log', id: 'a', to: 45 });
  expect(ask('Did I finish algebra?')?.proposal).toBeUndefined();
  expect(ask('Do not mark algebra as done')?.proposal).toBeUndefined();
  expect(ask('Can you do my algebra worksheet for me?')?.proposal).toBeUndefined();
});
describe('unscripted student questions', () => {
  const geography = { ...algebra, id: 'g', title: 'Geography poster', minutes: 30, due: wed, by: 1200 };

  it('answers end-of-day questions with actual remaining capacity even without cloud access', () => {
    const light = setup([geography]);
    for (const text of [
      'What should I do tonight, can I just sleep?',
      'Can I go to bed now?',
      'Am I done for today?',
    ]) {
      expect(light.ask(text, 1290)?.text).toContain('stop for tonight');
      expect(setup([biology]).ask(text, 1170)?.text).toMatch(/Biology lab report.*09:00/);
    }
    expect(light.ask('هل أقدر أنام الآن؟', 1290)?.text).toContain('توقفت الليلة');
    expect(setup([biology]).ask('أقدر أنام الحين؟', 1170)?.text).toMatch(/Biology lab report.*09:00/);
    expect(setup([]).ask('Am I done for today?')?.text).toContain('no open work');
    expect(light.ask('How much is left?')?.text).toContain('1 open task · 30 min left.');
    expect(light.ask('My sleep pattern is awful. Can you help me relax?')).toBeUndefined();
  });
  it('separates tomorrow’s morning deadlines from its available study sessions', () => {
    const { ask, apply } = setup([geography, biology, { ...english, due: tue }]);
    apply({ kind: 'shift', id: 'g', before: null, window: { date: tue, from: 0, only: true } });
    const morning = ask('Any homework due tomorrow morning?')?.text;
    expect(morning).toContain('Biology lab report');
    expect(morning).toContain('09:00');
    expect(morning).not.toMatch(/Geography|English/);
    expect(ask('وش عندي تسليم بكرة الصبح؟')?.text).toContain('Biology lab report');
    expect(ask('What time can I start tomorrow?')?.text).toMatch(/Geography poster.*16:00/);
    expect(ask('ما جدولي غدًا؟')?.text).toMatch(/Geography poster.*16:00/);
    expect(setup([geography]).ask('Any homework due tomorrow morning?')?.text).toContain('Nothing due');
    expect(setup([geography]).ask('What is due today?')?.text).toContain('Nothing due today');
    expect(ask('Plan my 30-minute poster due tomorrow morning.')).toBeUndefined();
    expect(
      ask('I have football practice tomorrow from 5 to 6 pm. Can you work around it?')?.proposal,
    ).toMatchObject({ kind: 'hold', value: { date: tue } });
    apply({ kind: 'hold', value: { ...practice, date: tue, weekly: true } });
    expect(ask('What’s on my schedule tomorrow?')?.text).toContain('Football practice (protected)');
    expect(ask('Can you help me revise for a test tomorrow?')).toBeUndefined();
  });
  it('offers a short slice of a real study block without writing progress or assuming free time now', () => {
    const { ask, apply, view } = setup([geography]);
    apply({ kind: 'hold', value: { ...practice, start: 960, end: 1020 } });
    const prompt = 'I have 20 minutes free. What can I do?';
    expect(ask(prompt, 970)?.text).toMatch(/Geography poster.*17:00–17:20/);
    expect(ask('عندي ٢٠ دقيقة فاضية وش أقدر أسوي؟', 970)?.text).toContain('17:00–17:20');
    expect(ask('I only have 10 mins before dinner. Where should I start?', 1020)?.text).toContain(
      '17:00–17:10',
    );
    expect(ask(prompt)?.proposal).toBeUndefined();
    expect(view().journal.progress).toEqual({});
    expect(ask('I have 20 minutes left on Geography.')?.proposal).toMatchObject({ kind: 'log', to: 10 });
    expect(ask('Please split 30 minutes between a history report and a science poster.')).toBeUndefined();
  });
  it('keeps conversational questions separate from explicit changes to the same task', () => {
    const { ask } = setup([geography]);
    const question = ask('Could I put geography off until tomorrow?');
    expect(question?.text).toContain('Can wait until tomorrow');
    expect(question?.proposal).toBeUndefined();
    for (const m of [
      'Push geography back a day',
      'Put geography off until tomorrow',
      'Defer geography by one day',
    ]) {
      expect(ask(m)?.proposal).toMatchObject({ kind: 'shift', id: 'g', window: { date: tue } });
    }
    expect(ask('Move geography to tomorrow at 6:30 pm')?.proposal).toMatchObject({
      kind: 'shift',
      window: { date: tue, from: 1110 },
    });
    expect(ask('Move geography to 5 pm')?.proposal).toMatchObject({
      kind: 'shift',
      window: { date: day, from: 1020 },
    });
    expect(ask('I have to help my brother tomorrow from 4 to 5 pm.')?.proposal).toMatchObject({
      kind: 'hold',
      value: { label: 'help my brother', date: tue },
    });
    expect(ask('Don’t put geography off until tomorrow')?.proposal).toBeUndefined();
    expect(ask('I put my phone off to the side.')).toBeUndefined();
  });
});

it('keeps an overdue assignment visible without losing a recoverable one', () => {
  const { view, ask, apply } = setup([algebra, biology]);
  apply({ kind: 'log', id: 'b', from: 0, to: 30 }, 1170);
  const late = ask('Can I go to bed now?', 1215)!;
  expect(late.text).toContain('Past due · Algebra worksheet');
  expect(late.text).toContain('Biology lab report');
  expect(late.text).toContain('20:45');
  expect(late.text).not.toContain('Keep time tonight for Algebra');
  expect(late.proposal).toMatchObject({ kind: 'extend', end: 1245 });
  expect(schedulePreview(view(1215), late.proposal!).blocked).toBe(false);
  apply(late.proposal!, 1215);
  expect(ask('What is the next deadline?', 1215)?.text).toContain('Next deadline · Biology lab report');
  expect(ask('What’s next?', 1215)?.text).toContain('20:15–20:45');
  expect(view(1215).score.xp).toBe(0);
  expect(schedulePreview(view(1215), plan).blocked).toBe(false);
  expect(
    schedulePreview(view(1215), { ...plan, tasks: [{ ...plan.tasks[0], due: day, by: 900 }] }).blocked,
  ).toBe(true);
});

it('restores a dependency on undo and leaves a later manual change alone', () => {
  const f = setup([]);
  const h = f.apply({ kind: 'hold', value: practice }).journal.holds[0];
  const draft = checkedDraft(f.view(), plan, 'Plan history after football practice', false).proposal!;
  const before = f.apply(draft);
  const id = before.journal.personal[0].id;
  const cancel = { kind: 'revise' as const, before: h, value: null };
  const after = f.apply(cancel);
  expect(after.journal.timing?.[id]?.afterId).toBeUndefined();
  const undo = inverse(cancel, after, before) as ScheduleEdit;
  const restored = f.apply(undo);
  const restoredHold = restored.journal.holds[0];
  expect(restoredHold.id).not.toBe(h.id);
  expect(restored.journal.timing?.[id]?.afterId).toBe(restoredHold.id);
  const later = f.apply({
    kind: 'revise',
    before: restoredHold,
    value: { ...practice, start: 1110, end: 1140 },
  });
  expect(dayFacts(later).blocks[0].at).toBe(1140);
  const again = { ...cancel, before: later.journal.holds[0] };
  const final = f.apply(again);
  const restore = inverse(again, final, later) as ScheduleEdit;
  f.apply({
    kind: 'shift',
    before: final.journal.timing![id],
    id,
    window: { date: tue, from: 960, only: true },
  });
  expect(f.apply(restore).journal.timing![id]).toEqual({ date: tue, from: 960, only: true });
});

describe('priorities, recurrence and timetable chat', () => {
  it('sets a task priority with a preview, a safe undo and no title disclosure to planning context', () => {
    const f = setup();
    const p = f.ask('Make Biology high priority')?.proposal!;
    expect(p).toEqual({ kind: 'priority', id: 'b', before: 'medium', value: 'high' });
    expect(f.view().journal.priorities).toBeUndefined();
    const preview = schedulePreview(f.view(), p);
    expect(preview.blocked).toBe(false);
    expect(preview.added[0]?.task.id).toBe('b');
    const saved = f.apply(p);
    expect(f.ask('What priority is Biology?')?.text).toContain('High');
    const undo = inverse(p, saved)!;
    expect(canUndo(saved, undo)).toBe(true);
    expect(f.ask('لا تغير أولوية Biology')?.proposal).toBeUndefined();
    f.apply(undo as ScheduleEdit);
    expect(f.ask('اجعل أولوية Biology عالية')?.proposal).toMatchObject({ id: 'b', value: 'high' });
    expect(canUndo(f.view(), undo)).toBe(false);
  });
  it('asks for a date on repeating names, understands named dates and does not guess', () => {
    const f = setup([
      { ...biology, title: 'Reading' },
      { ...english, title: 'Reading' },
    ]);
    const pick = f.ask('Make Reading high priority');
    expect(pick?.choices?.map((x) => x.label)).toEqual([
      'Reading · Today · 20:00',
      'Reading · Tomorrow · 09:00',
    ]);
    expect(f.ask('Make Reading due tomorrow high priority')?.proposal).toMatchObject({
      id: 'b',
      value: 'high',
    });
    expect(f.ask('Make Geography high priority')?.proposal).toBeUndefined();
  });
  it('uses enrolled times in both languages, for after-class windows and for a changed timetable', () => {
    const f = setup();
    const old = f.view();
    f.c.lessons = {
      '10': [
        { day: 1, start: 480, end: 540 },
        { day: 2, start: 555, end: 600 },
      ],
    };
    expect(f.ask('When is my next class?')?.text).toContain('10B · 08:00–09:00');
    expect(f.ask('متى حصتي غدا؟')?.text).toContain('09:15');
    expect(studyWindow('Study after 10B today', f.view())).toMatchObject({ date: day, from: 540 });
    expect(f.ask('Cancel 10B today')?.text).toContain('source');
    expect(describeChange(old, f.view(), false)).toContain('timetable');
    expect(f.ask('What is on tomorrow?')?.text).toContain('10B');
  });
});

it('answers a two-day morning request without dropping the first deadline or finish time', () => {
  const f = setup([algebra, biology]);
  f.c.lessons = {
    '10': [
      { day: 1, start: 480, end: 525 },
      { day: 1, start: 970, end: 995 },
    ],
  };
  const answer = f.ask(
    'I’m on the bus. What’s due today and tomorrow morning, what should I start with, and when will I finish?',
  )?.text;
  for (const value of [
    'Algebra worksheet',
    '18:00',
    'Biology lab report',
    '09:00',
    'Start with',
    '16:00',
    '18:25',
  ])
    expect(answer).toContain(value);
  expect(f.ask('When is my next class today?', 660)?.text).toContain('16:10');
  expect(f.ask('ما واجباتي غدا صباحا؟')?.text).toContain('09:00');
  expect(f.ask('ما واجباتي غدا صباحا؟')?.text).not.toContain('Algebra');
});

describe('priorities and recurring work in a full day', () => {
  it('uses the actual first session when asked for priorities and separates it from the next deadline', () => {
    const f = setup();
    expect(f.ask('What should I prioritize today?')?.text).toMatch(/Algebra worksheet.*16:00/);
    f.apply({ kind: 'priority', id: 'b', before: 'medium', value: 'high' });
    const answer = f.ask('What should I prioritize today?');
    expect(answer?.proposal).toBeUndefined();
    expect(answer?.text).toContain('Start with Biology lab report · Today · 16:00');
    expect(answer?.text).toContain('Algebra worksheet · Today · 18:00');
    expect(f.ask('ما هي أولوياتي اليوم؟')?.text).toContain('ابدأ بـ Biology');
    expect(f.ask('Which task is urgent?')?.text).toContain('No tasks marked ASAP');
  });
  it('never suggests a date picker without actionable options or edits a different date', () => {
    const f = setup([
      { ...biology, title: 'Cards', priority: 'high' },
      { ...english, title: 'Cards', priority: 'high' },
    ]);
    const nothing = f.ask('Make Cards high priority');
    expect(nothing?.choices).toBeUndefined();
    expect(nothing?.text).toMatch(/already/i);
    expect(f.ask('What priority is Cards due Wednesday?')?.text).toContain('No matching');
  });
  it('names only work scheduled by tomorrow when a series extends across several weeks', () => {
    const f = setup([biology]);
    const c = f.c;
    expect(
      change(
        c,
        a,
        {
          kind: 'own',
          value: { subject: '', url: '', title: 'Cards', minutes: 15, by: 1180, due: tue },
          repeat: { days: [2], interval: 1, until: plusDay(day, 22) },
        },
        { day, minute: 435 },
        'cards',
      ),
    ).toBe(true);
    const tired = f.ask('I am exhausted. What can wait until tomorrow?')?.text;
    expect(tired).toContain('Biology lab report');
    expect(tired?.match(/Cards/g)).toHaveLength(1);
    expect(f.ask('What is left today?')?.text?.match(/Cards/g)?.length ?? 0).toBeLessThanOrEqual(1);
    expect(f.ask('What’s on my calendar tomorrow?')?.text?.match(/Cards/g)).toHaveLength(1);
  });
});

it('alerts on the earliest unfinished deadline in the next two hours across school and personal work', () => {
  const f = setup();
  expect(nextDeadlineReminder(f.view(959))).toBeUndefined();
  expect(nextDeadlineReminder(f.view(960))?.id).toBe('a');
  expect(nextDeadlineReminder(f.view(1080))?.id).toBe('e');
  const v = f.view(1060);
  const essay = { ...english, id: 'private', due: day, by: 1070, minutes: 5 };
  const current = { ...v, jobs: [...v.jobs, essay] };
  expect(nextDeadlineReminder(current)?.id).toBe('private');
  current.journal.finishes.push({ id: 'private', date: day, earned: false });
  expect(nextDeadlineReminder(current)?.id).toBe('a');
});

describe('recurring task review from chat', () => {
  it('drafts dated work without silently changing the plan or treating study as busy time', () => {
    const { ask, view } = setup([]);
    const suggestion = ask('Add Vocabulary cards for 15 minutes every Tuesday by 7:30 pm until 2027-01-05')!;
    expect(suggestion?.routine).toMatchObject({
      title: 'Vocabulary cards',
      first: tue,
      by: 1170,
      minutes: 15,
      pattern: 'weekly',
      end: '2027-01-05',
    });
    expect(suggestion?.proposal).toBeUndefined();
    expect(view().jobs).toEqual([]);
    expect(
      ask('Schedule 20 minutes of Reading every Monday and Wednesday at 7 pm for 4 weeks')?.routine,
    ).toMatchObject({
      title: 'Reading',
      first: day,
      pattern: 'custom',
      picked: [1, 3],
      end: '2027-01-17',
      minutes: 20,
      by: 1140,
    });
    expect(ask('Add a 15-minute Spanish review every weekday at 8 pm', 1220)?.routine).toMatchObject({
      title: 'Spanish review',
      first: tue,
      pattern: 'weekdays',
      minutes: 15,
      by: 1200,
    });
    expect(ask('أضف مراجعة الأحياء لمدة ٢٠ دقيقة كل ثلاثاء الساعة ٧ مساء')?.routine).toMatchObject({
      title: 'مراجعة الأحياء',
      first: tue,
      pattern: 'weekly',
      minutes: 20,
      by: 1140,
    });
  });
  it('separates commitments, reading a list, ambiguous instructions and negation', () => {
    const { ask } = setup();
    expect(ask('I have football practice every Tuesday from 5 to 6 pm')?.proposal).toMatchObject({
      kind: 'hold',
      value: { weekly: true },
    });
    expect(ask('Can I make Algebra high priority?')?.proposal).toBeUndefined();
    expect(ask('Don’t add another 20 min of Reading every day')?.routine).toBeUndefined();
    expect(ask('Add Poetry for 10 min every month')?.routine).toBeUndefined();
    expect(ask('Show my recurring work')?.text).toContain('No repeating');
    expect(ask('Remind me about French homework every Tuesday at 5 pm')?.routine).toBeUndefined();
  });
});

it('keeps getting-started advice separate from agenda requests, even when the model returns a schedule marker', () => {
  const { ask, view } = setup();
  const message =
    'I feel stuck opening my biology report. Can you give me just one tiny first step to make it easier to begin, without changing my schedule?';
  expect(ask(message)).toBeUndefined();
  for (const raw of [
    '[[DAY]]',
    '[[PLAN]][["Biology",15,1,1200]]',
    'I moved the work to 7 pm.',
    'I’ve saved it.',
  ]) {
    const result = modelReply(view(), message, raw);
    expect(result.proposal).toBeUndefined();
    expect(result.text).toMatch(/report/i);
    expect(result.text).not.toMatch(/English|Algebra|7 pm|\d\d:|saved|\[\[/);
  }
  expect(modelReply(view(), message, 'Open the report and type a working title.')).toEqual({
    text: 'Open the report and type a working title.',
  });
  expect(modelReply(view(), 'أريد خطوة بسيطة لأبدأ تقريري بدون تغيير جدولي', '[[DAY]]').text).toMatch(
    /التقرير/,
  );
  expect(
    modelReply(view(), 'Split 30 minutes between the two projects.', '[[PLAN]][["Project",30,1,1200]]').text,
  ).toMatch(/suggested deadline/i);
});

it('keeps a morning request focused on the requested dates and a later priority lookup on the requested day', () => {
  const f = setup([
    algebra,
    biology,
    { ...english, due: tue },
    { ...biology, id: 's', title: 'Spanish', due: wed, by: 1200 },
  ]);
  const msg = f.ask('What is due today and tomorrow morning, and when should I start?')?.text;
  expect(msg).toContain('Algebra');
  expect(msg).toContain('Biology');
  expect(msg).not.toMatch(/English|Spanish/);
  const g = setup([
    { ...biology, minutes: 25 },
    { ...english, due: tue, recurring: true, minutes: 20 },
  ]);
  const priority = g.ask('What should I prioritize tomorrow?')?.text;
  expect(priority).toMatch(/English reading response.*Tomorrow.*16:00/);
  expect(priority).not.toMatch(/planned today/);
});

describe('clear reasons and today-only answers', () => {
  it('explains exactly which deadline would lose time with only priority ordering', () => {
    const f = setup();
    f.apply({ kind: 'priority', id: 'b', before: 'medium', value: 'high' });
    const practiceToday = { kind: 'hold' as const, value: { ...practice, start: 1050, end: 1110 } };
    const preview = schedulePreview(f.view(), practiceToday);
    expect(preview.priorityCost).toMatchObject([{ task: { id: 'a' }, minutes: 25 }]);
    expect(dayFacts(f.view()).priorityCost).toEqual([]);
    f.apply(practiceToday);
    for (const text of [
      'Why is Algebra ahead of my high priority Biology lab report?',
      'Why is Algebra first?',
      'Why isn’t Biology first?',
      'لماذا أبدأ بـ Algebra؟',
    ]) {
      const result = f.ask(text);
      expect(result?.proposal).toBeUndefined();
      expect(result?.text).toMatch(/Algebra worksheet/);
      expect(result?.text).toContain('18:00');
      expect(result?.text).toContain('25');
      expect(result?.text).not.toContain('Football');
    }
    expect(f.ask('What priority is Biology?')?.text).toContain('High');
    expect(f.ask('What should I prioritize today and why?')?.text).toContain('25 min');
  });
  it('distinguishes hard deadlines from free study sessions and future releases in English and Arabic', () => {
    const f = setup([algebra, biology, { ...english, due: tue, available: { day: tue, minute: 1080 } }]);
    for (const text of ['What is due today?', 'ما تسليماتي اليوم؟', 'What deadlines do I have tonight?']) {
      const reply = f.ask(text)?.text;
      expect(reply).toContain('Algebra');
      expect(reply).toContain('18:00');
      expect(reply).not.toMatch(/Biology|English/);
    }
    for (const text of [
      'What do I need to work on today?',
      'What do I have to do today and when do I finish?',
      'What should I study today?',
      'ما هي واجباتي اليوم ومتى أنتهي؟',
      'ما الذي عليّ مذاكرته اليوم؟',
    ]) {
      const reply = f.ask(text);
      expect(reply?.proposal).toBeUndefined();
      expect(reply?.text).toMatch(/Algebra/);
      expect(reply?.text).toMatch(/Biology/);
      expect(reply?.text).toContain('105');
      expect(reply?.text).not.toContain('English');
    }
    const afterSchool = setup([{ ...english, due: tue, available: { day: tue, minute: 1080 } }]);
    expect(afterSchool.ask('What should I study today?')?.text).toMatch(/No study sessions today/);
    expect(afterSchool.ask('What’s due today?')?.text).not.toContain('English');
  });
  it('answers a named order question without confusing it with a change or an event', () => {
    const f = setup();
    expect(f.ask('Why is Algebra first?')?.text).toContain('18:00');
    f.apply({ kind: 'priority', id: 'b', before: 'medium', value: 'high' });
    expect(f.ask('Why is Biology first?')?.text).toMatch(/Biology lab report.*High/);
    expect(f.ask('Why should I study photosynthesis?')).toBeUndefined();
    expect(f.ask('Can you help me study photosynthesis today?')).toBeUndefined();
    expect(
      f.ask('I have football practice today from 5 to 6 pm. Can you plan around it?')?.proposal?.kind,
    ).toBe('hold');
  });
});
