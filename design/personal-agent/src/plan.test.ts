import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addReport,
  commitSample,
  editedWeek,
  openWeek,
  propose,
  simulateAssignment,
  student,
  teacher,
  teacherView,
  update,
} from '@/components/judges/week';
import { interpret } from '@/components/judges/interpret';
import { studentFacts } from '@/components/judges/cloud';
import {
  accept,
  awaiting,
  calendarDay,
  clubOffer,
  hasDeadline,
  practiceOffer,
  savedReport,
  modelDraft,
  studentQuery,
  contextFor,
  dates,
  grouped,
  range,
  reportOffer,
  resolveReply,
  schedule,
  simpleShift,
  time,
  toOffer,
  undo,
  upcoming,
} from './plan';

const query = 'I’ve got pottery until 7 tonight. Can we start after that?';
const shift = {
  kind: 'shift',
  title: 'Physics lab report',
  day: 0,
  start: '19:00',
  end: '',
  minutes: 0,
  onDay: true,
  exact: true,
};
const pottery = {
  kind: 'block',
  title: 'Pottery exhibition',
  day: 0,
  start: '18:15',
  end: '19:30',
  minutes: 0,
  onDay: false,
  exact: false,
};
const privateTask = {
  kind: 'task',
  title: 'Rehearse a cello solo',
  minutes: 50,
  day: 4,
  start: '',
  end: '14:00',
  onDay: false,
  exact: false,
};
const today = dates[0];

test('Opening suggestion reads an uncommitted assignment and respects the existing week', () => {
  const w = openWeek(),
    snapshot = structuredClone(w),
    o = reportOffer(w)!;
  assert.equal(o.primary.title, 'Physics lab report');
  assert.equal(o.primary.date, today);
  assert.equal(o.primary.due, dates[2]);
  assert.equal(o.primary.by, 540);
  assert.deepEqual(
    o.primary.slots.map((b) => [b.at, b.end]),
    [
      [1080, 1110],
      [1115, 1145],
      [1150, 1180],
    ],
  );
  assert.equal(schedule(w).length, 0);
  assert.equal(awaiting(w), true);
  assert.deepEqual(w, snapshot);
  assert.deepEqual(
    upcoming(w, today).map((g) => g.title),
    ['Family time'],
  );
  assert.equal(upcoming(w, today, true).length, 5);
  assert.equal(upcoming(o.draft.week, today).at(-1)?.slots.length, 3);
});

test('Tomorrow is a single reviewed operation and Undo restores the pending report', () => {
  const w = openWeek(),
    o = reportOffer(w, 90, 1)!;
  assert.equal(o.primary.date, dates[1]);
  assert.equal(o.primary.start, 1080);
  const after = accept(w, o);
  assert.equal(awaiting(after), false);
  assert.equal(schedule(after).length, 3);
  assert.equal(accept(after, o), after);
  assert.equal(undo(after).revision, after.revision + 1);
  assert.equal(awaiting(undo(after)), true);
  assert.deepEqual(schedule(undo(after)), []);
  assert.equal(student(undo(after)).journal.timing?.lab, undefined);
  assert.equal(undo(after).undo.length, 0);
});

test('Exact-time editor supports the original time, shorter estimates and constrained changes', () => {
  const w = openWeek();
  assert.equal(reportOffer(w, 90, 0, 1080)?.primary.end, 1180);
  assert.equal(reportOffer(w, 60, 0, 1140)?.primary.end, 1205);
  for (const at of [300, 915, 1050, 1230, 1290, 1440]) assert.equal(reportOffer(w, 90, 0, at), undefined);
  for (const day of [-1, 2, 7]) assert.equal(reportOffer(w, 90, day), undefined);
  for (const m of [0, 45, 999]) assert.equal(reportOffer(w, m, 0, 1080), undefined);
  assert.equal(reportOffer(w, 180, 0, 1080), undefined);
  assert.equal(reportOffer(w, 180)?.changes.length, 2);
});

test('A first message about an open invitation uses the scheduling API contract', () => {
  const w = openWeek(),
    invite = reportOffer(w);
  const first = studentQuery(w, query, false, invite);
  assert.equal(first.role, 'student');
  assert.equal(first.schedule, true);
  assert.equal(first.facts.preview, 0);
  assert.equal(first.facts.pendingReport, 1);
  assert.equal(first.facts.tasks, 0);
  assert.deepEqual(first.facts.slots, []);
  assert.match(first.previous!, /90 minutes/);
  const after = accept(w, invite!);
  const next = studentQuery(after, query, false, invite);
  assert.equal(next.facts.preview, 0);
  assert.equal(next.facts.pendingReport, 0);
  assert.equal(next.facts.slots.length, 3);
  assert.doesNotMatch(JSON.stringify(next), /Family time|Breakfast/);
});
test('A natural correction uses the visible assignment without inventing a new calendar event', () => {
  const w = openWeek(),
    active = reportOffer(w)!;
  const prior = contextFor(w, active)!;
  assert.match(prior, /Physics lab report, 90 minutes. Monday 18:00–19:40. Awaiting approval/);
  const result = resolveReply(
    w,
    { source: 'model', text: 'arbitrary answer', proposal: shift },
    propose(w, query, false),
    query,
    false,
    90,
    active,
  );
  assert.ok(result.offer);
  assert.match(result.answer, /8:40/);
  const g = result.offer.primary;
  assert.deepEqual(
    g.slots.map((b) => b.at),
    [1140, 1175, 1210],
  );
  assert.equal(g.end, 1240);
  assert.equal(student(w).journal.holds.length, 0);
  const after = accept(w, result.offer);
  assert.match(contextFor(after, result.offer)!, /19:00–20:40. Already scheduled/);
  assert.equal(grouped(schedule(after))[0].start, 1140);
  assert.deepEqual(schedule(undo(after)), []);
  assert.equal(contextFor(w, active, 'What about 7?'), 'What about 7?');
});

test('English and Arabic dictation can move the report before approval and undo the approved change', () => {
  const w = openWeek();
  const active = reportOffer(w)!;
  for (const [words, ar] of [
    ['Move my physics lab report to seven tonight.', false],
    ['أنقل موعد تقرير الفيزياء إلى الساعة السابعة مساء اليوم.', true],
  ] as const) {
    const turn = resolveReply(
      w,
      { source: 'model', text: '', proposal: shift },
      propose(w, words, ar),
      words,
      ar,
      90,
      active,
    );
    assert.ok(turn.offer, words);
    assert.deepEqual([turn.offer.primary.start, turn.offer.primary.end], [1140, 1240]);
    assert.deepEqual(schedule(w), []);
    const applied = accept(w, turn.offer);
    assert.equal(student(applied).jobs.length, 1);
    assert.deepEqual(schedule(undo(applied)), []);
  }
  assert.equal(
    simpleShift(w, 'Move my physics lab report to seven tonight.', 90, active)?.primary.start,
    1140,
  );
  assert.equal(simpleShift(w, 'Move my physics lab report to seven.', 90, active), undefined);
});

test('A school calendar invitation can replan, stay uncommitted and undo in one operation', () => {
  const w = openWeek();
  assert.equal(clubOffer(w), undefined);
  const first = accept(w, reportOffer(w)!);
  const before = structuredClone(first),
    o = clubOffer(first)!;
  assert.deepEqual(
    o.changes.map((x) => [x.title, x.start, x.end]),
    [
      ['Robotics club', 1050, 1140],
      ['Physics lab report', 1140, 1240],
    ],
  );
  assert.ok(o.invite);
  assert.deepEqual(first, before);
  const after = accept(first, o);
  assert.equal(clubOffer(after), undefined);
  assert.equal(student(after).journal.holds.length, 1);
  assert.equal(upcoming(after, today).length, 3);
  assert.deepEqual(schedule(undo(after)), schedule(first));
  assert.deepEqual(student(undo(after)).journal.holds, []);
  assert.deepEqual(schedule(undo(undo(after))), []);
  assert.equal(clubOffer(accept(w, reportOffer(w, 90, 1)!)), undefined);
  assert.equal(clubOffer(accept(w, reportOffer(w, 90, 0, 1140)!)), undefined);
});

test('Admin source switches remove an unavailable proactive action', () => {
  const w = openWeek();
  const off = commitSample(w, 'admin', {
    kind: 'connector',
    student: 's0',
    connector: 'teams',
    before: true,
    enabled: false,
  })!;
  assert.equal(awaiting(off), false);
  assert.equal(reportOffer(off), undefined);
  assert.equal(reportOffer(off, 90, 0, 1080), undefined);
  const after = accept(w, reportOffer(w)!);
  const calendarOff = commitSample(after, 'admin', {
    kind: 'connector',
    student: 's0',
    connector: 'calendar',
    before: true,
    enabled: false,
  })!;
  assert.equal(clubOffer(calendarOff), undefined);
});

test('Week revision protects against stale previews after a settings change', () => {
  const w = openWeek(),
    invite = reportOffer(w)!;
  const newer = update(w, 'share', true);
  assert.equal(accept(newer, invite), newer);
  assert.equal(toOffer(newer, invite.draft), undefined);
  assert.equal(teacher(newer, 120).unknown, teacher(w, 120).unknown - 1);
});

test('The offline example really moves physics and refuses ambiguous or negative time requests', () => {
  const w = openWeek(),
    invite = reportOffer(w)!;
  const result = resolveReply(
    w,
    { source: 'offline', text: '' },
    propose(w, query, false),
    query,
    false,
    90,
    invite,
  );
  assert.equal(result.offer?.primary.start, 1140);
  for (const q of [
    "Don't move it to 7 pm",
    'Start at 7',
    'Start at 7 am',
    'Start at 18:94',
    'Start at 7 pm next week',
    'Start at 7 pm before lunch',
    'Start at 9 pm',
    'Start at 25:00',
    'Remove family time',
  ])
    assert.equal(simpleShift(w, q, 90, invite), undefined, q);
  assert.equal(simpleShift(w, query, 90), undefined);
});

test('Spoken ranges move only the active report after the named commitment', () => {
  const w = openWeek();
  const invite = reportOffer(w)!;
  const dinner = 'I’ve got dinner from six to seven tonight. Can we move physics after dinner?';
  const correction = resolveReply(
    w,
    { source: 'offline', text: '' },
    propose(w, dinner, false),
    dinner,
    false,
    90,
    invite,
  );
  assert.ok(correction.offer);
  assert.equal(correction.offer.physicsOnly, true);
  assert.deepEqual([correction.offer.primary.start, correction.offer.primary.end], [1140, 1240]);
  const applied = accept(w, correction.offer);
  assert.deepEqual(
    schedule(applied).map((b) => [b.at, b.end]),
    [
      [1140, 1170],
      [1175, 1205],
      [1210, 1240],
    ],
  );
  assert.equal(student(applied).journal.holds.length, 0);
  assert.deepEqual(schedule(undo(applied)), []);
  assert.equal(
    simpleShift(
      w,
      'I have rowing from 5:25 to 6:40 pm. Could we move my lab report after that?',
      90,
      invite,
    )?.primary.start,
    1120,
  );
  assert.equal(simpleShift(w, dinner, 90), undefined);
  for (const q of [
    dinner.replace('tonight', ''),
    dinner.replace('six to seven', 'eight to seven'),
    dinner.replace('after dinner', 'after chess'),
    dinner.replace('move physics', 'move chemistry'),
    dinner.replace('move physics', 'not move physics'),
    dinner.replace('seven', '7:65'),
    dinner.replace('six', '6 am'),
    dinner.replace('tonight', 'tomorrow'),
    dinner.replace('dinner from', 'dinner next week from'),
  ]) {
    assert.equal(simpleShift(w, q, 90, invite), undefined, q);
  }
});

test('A new deadline supplied to the live interpreter has a real preview and stays out of model summaries', () => {
  const w = openWeek(),
    o = toOffer(w, interpret(w, privateTask, false))!;
  assert.equal(o.primary.title, privateTask.title);
  assert.equal(o.primary.due, dates[4]);
  assert.equal(o.primary.by, 840);
  assert.equal(o.primary.slots.length, 2);
  const added = accept(w, o);
  assert.equal(student(added).jobs.length, 1);
  assert.equal(student(w).jobs.length, 0);
  assert.equal(contextFor(added, o), undefined);
  const visibleFacts = JSON.stringify([studentFacts(added, false), teacherView(added), teacher(added, 90)]);
  for (const label of [privateTask.title, 'Family time', 'Breakfast'])
    assert.equal(visibleFacts.includes(label), false, label);
  assert.deepEqual(schedule(undo(added)), []);
});

test('Calendar collisions show all affected sessions, event edits and removal can be reviewed', () => {
  const w = addReport(openWeek(), 90),
    o = toOffer(w, interpret(w, pottery, false))!;
  const next = accept(w, o);
  assert.equal(o.primary.title, pottery.title);
  assert.ok(o.changes.some((g) => g.task === 'lab'));
  assert.equal(o.changes.length, grouped(schedule(next)).length + 1);
  assert.equal(
    schedule(next).some((b) => b.date === today && b.at < 1170 && b.end > 1095),
    false,
  );
  assert.deepEqual(schedule(undo(next)), schedule(w));
  const revise = toOffer(
    next,
    interpret(next, { ...pottery, kind: 'move_event', day: 3, start: '17:00', end: '' }, false),
  )!;
  assert.equal(revise.primary.date, dates[3]);
  assert.ok(revise.primary.previous);
  assert.equal(revise.primary.end, 1095);
  const updated = accept(next, revise);
  const cancel = toOffer(
    updated,
    interpret(updated, { ...pottery, kind: 'cancel_event', day: -1 }, false),
  )!;
  assert.ok(cancel.primary.removed);
  const gone = accept(updated, cancel);
  assert.deepEqual(student(gone).journal.holds, []);
  assert.equal(student(undo(gone)).journal.holds[0].label, pottery.title);
});

test('Unsafe responses, invalid proposals and no-fit times never yield a change', () => {
  const w = openWeek(),
    reply = propose(w, query, false);
  const blocked = resolveReply(
    w,
    { source: 'safety', text: 'Blocked', proposal: shift },
    reply,
    query,
    false,
    90,
  );
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.offer, undefined);
  for (const proposal of [
    { ...shift, day: 4 },
    { ...shift, start: '20:20' },
    { ...shift, title: '<x>' },
    { ...pottery, start: '15:40', end: '16:00' },
    { ...privateTask, minutes: 601 },
  ]) {
    const result = resolveReply(
      w,
      { source: 'model', text: 'I saved this!', proposal },
      reply,
      query,
      false,
      90,
    );
    assert.equal(result.rejected, true);
    assert.equal(result.offer, undefined);
    assert.doesNotMatch(result.answer, /I saved/);
  }
  assert.equal(w.revision, 0);
});

test('Class workload changes are based on students who shared and include real practice workload', () => {
  const w = addReport(openWeek(), 90),
    grade = teacher(w, 120);
  assert.equal(grade.total, 8);
  assert.equal(grade.unknown, 2);
  assert.equal(grade.first, 3);
  assert.equal(grade.fits[1], 4);
  assert.equal(grade.fits[3], 6);
  const changed = simulateAssignment(w, 120, 3);
  assert.ok(editedWeek(changed).blocks.find((b) => b.task.id === 'practice'));
  assert.equal(
    editedWeek(w).blocks.some((b) => b.task.id === 'practice'),
    false,
  );
  assert.deepEqual(teacher(changed, 120), grade);
});

test('A Teams draft is separate from Sam’s week until he approves it', () => {
  const w = openWeek(),
    physics = accept(w, reportOffer(w)!);
  const draft = practiceOffer(physics, { day: 3, minutes: 120 })!;
  assert.ok(draft.practice);
  assert.equal(
    schedule(physics).some((b) => b.task.title === 'Practice problems'),
    false,
  );
  const accepted = accept(physics, draft);
  const practice = schedule(accepted).filter((b) => b.task.title === 'Practice problems');
  assert.equal(
    practice.reduce((m, b) => m + b.end - b.at, 0),
    120,
  );
  assert.ok(practice.every((b) => b.date <= dates[3]));
  assert.deepEqual(schedule(undo(accepted)), schedule(physics));
  assert.equal(savedReport(undo(accepted))?.primary.start, 1080);
  assert.equal(practiceOffer(physics, { day: 0, minutes: 180 }), undefined);
  const weekWithoutReport = practiceOffer(w, { day: 3, minutes: 120 })!;
  assert.ok(reportOffer(weekWithoutReport.draft.week));
});
test('The same free-form correction works whether the model returns an activity or a move', () => {
  const w = openWeek();
  const first = {
    ...privateTask,
    title: 'Watercolor practice',
    start: '18:00',
    minutes: 45,
    end: '',
    onDay: true,
    exact: true,
  };
  const invite = toOffer(w, modelDraft(w, first, false, 90))!;
  const friday = accept(w, invite);
  assert.equal(hasDeadline(friday, invite.primary.task!), false);
  assert.equal(invite.primary.due, undefined);
  const message = 'Actually, I can’t do Friday. Could we move it to Saturday at 7 pm?';
  for (const kind of ['task', 'shift', 'move_event']) {
    const move = { ...first, kind, day: 5, start: '19:00', minutes: kind === 'task' ? 45 : 0 };
    const after = resolveReply(
      friday,
      { source: 'model', text: 'I can check.', proposal: move },
      propose(friday, message, false),
      message,
      false,
      90,
      invite,
    );
    assert.ok(after.offer, kind);
    const sat = accept(friday, after.offer);
    assert.equal(student(sat).jobs.length, 1);
    assert.equal(schedule(sat)[0].date, dates[5]);
    assert.equal(schedule(sat)[0].at, 1140);
    assert.equal(schedule(sat).at(-1)?.end, 1190);
    assert.deepEqual(schedule(undo(sat)), schedule(friday));
    const amended = toOffer(w, modelDraft(w, move, false, 90, invite, message))!;
    assert.equal(amended.primary.date, dates[5]);
    assert.equal(amended.draft.week.undo.length, 1);
    assert.deepEqual(schedule(undo(accept(w, amended))), []);
  }
  const another = { ...first, day: 5, start: '19:00' };
  assert.equal(modelDraft(friday, another, false, 90, invite, 'Add another one'), undefined);
  assert.equal(modelDraft(friday, { ...another, minutes: 120 }, false, 90, invite, message), undefined);
});
test('A moved calendar block stays a single 45-minute event, before and after approval', () => {
  const w = openWeek();
  const block = { ...pottery, title: 'Robotics practice', day: 3, start: '18:15', end: '19:00' };
  const original = toOffer(w, modelDraft(w, block, false, 90))!;
  const applied = accept(w, original);
  const correction = 'Actually, could we move that to Friday at 7:10 pm instead?';
  const explained = { ...original, previousRequest: 'It should end at 7 pm.' };
  const previous = studentQuery(w, correction, false, explained).previous!;
  assert.match(previous, /calendar event, 45 minutes/);
  assert.match(previous, /It should end at 7 pm/);
  assert.doesNotMatch(previous, /Robotics|practice|Thursday|18:15/);
  assert.equal(contextFor(w, original), undefined);
  assert.ok(contextFor(applied, { ...explained, previousRequest: 'a'.repeat(260) })!.length <= 260);
  const move = { ...shift, title: block.title, day: 4, start: '19:10' };
  for (const moveRequest of [
    { ...move, kind: 'task', minutes: 45 },
    { ...move, kind: 'move_event' },
    { ...move, title: '' },
    { ...move, kind: 'block', end: '19:55' },
  ]) {
    for (const base of [w, applied]) {
      const amended = toOffer(base, modelDraft(base, moveRequest, false, 90, original, correction))!;
      assert.ok(amended, moveRequest.kind);
      assert.equal(amended.primary.source, 'activity');
      assert.equal(amended.primary.title, block.title);
      assert.equal(amended.primary.date, dates[4]);
      assert.equal(amended.primary.start, 1150);
      assert.equal(amended.primary.end, 1195);
      const after = accept(base, amended);
      assert.equal(student(after).journal.holds.length, 1);
      assert.equal(student(after).jobs.length, 0);
      assert.deepEqual(student(undo(after)).journal.holds, student(base).journal.holds);
    }
  }
  const later = modelDraft(
    w,
    { ...move, start: '23:30', kind: 'move_event' },
    false,
    90,
    original,
    correction,
  );
  assert.equal(later, undefined);
  const arabic = toOffer(
    w,
    modelDraft(w, { ...move, title: '' }, true, 90, original, 'انقل الموعد إلى الجمعة الساعة ٧:١٠ مساءً'),
  )!;
  assert.equal(arabic.primary.end, 1195);
  const short = modelDraft(
    w,
    { ...move, kind: 'move_event', title: '' },
    false,
    90,
    original,
    'Friday at 7:10 pm?',
  );
  assert.equal(toOffer(w, short)?.primary.end, 1195);
  const revision = toOffer(
    applied,
    modelDraft(applied, { ...move, kind: 'move_event' }, false, 90, original, correction),
  )!;
  const last = toOffer(
    applied,
    modelDraft(
      applied,
      { ...move, start: '17:30', day: 5 },
      false,
      90,
      revision,
      'Move it to Saturday at 5:30 pm',
    ),
  )!;
  assert.deepEqual(
    student(last.draft.week).journal.holds.map((h) => [h.date, h.start, h.end]),
    [[dates[5], 1050, 1095]],
  );
  assert.deepEqual(student(undo(accept(applied, last))).journal.holds, student(applied).journal.holds);
  const other = { ...move, kind: 'task', title: 'Practice calculus', minutes: 45 };
  const different = toOffer(
    w,
    modelDraft(w, other, false, 90, original, 'Actually, study calculus instead'),
  )!;
  assert.equal(different.primary.title, other.title);
  assert.ok(different.primary.task);
});
test('Flexible work never relaxes an explicit Friday deadline', () => {
  const w = openWeek(),
    draft = modelDraft(w, privateTask, false, 90)!;
  const invite = toOffer(w, draft)!,
    fri = accept(w, invite);
  assert.equal(hasDeadline(fri, invite.primary.task!), true);
  const late = { ...shift, title: privateTask.title, day: 5 };
  assert.equal(modelDraft(fri, late, false, 90, invite, 'Move it to Saturday'), undefined);
  assert.equal(modelDraft(w, late, false, 90, invite, 'Move it to Saturday'), undefined);
});
test('Calendar labels work across the year boundary and for Arabic readers', () => {
  assert.equal(calendarDay(dates[4]), 1);
  assert.equal(range(690, 750, false), '11:30 am – 12:30 pm');
  assert.equal(time(1080, true), '6:00 م');
  assert.equal(time(540, true), '9:00 ص');
});

test('Planning the existing lab report cannot insert a second personal assignment', () => {
  const w = openWeek();
  const command = { ...shift, kind: 'task', minutes: 90, start: '18:00' };
  const draft = modelDraft(
    w,
    command,
    false,
    90,
    reportOffer(w),
    'Plan my physics lab report for 90 minutes tonight.',
  );
  const offer = toOffer(w, draft)!;
  assert.equal(offer.physicsOnly, true);
  assert.equal(offer.primary.task, 'lab');
  assert.equal(offer.primary.due, dates[2]);
  const saved = accept(w, offer);
  assert.equal(student(saved).journal.personal.length, 0);
  assert.equal(student(saved).jobs.filter((j) => j.id === 'lab').length, 1);
  assert.ok(awaiting(undo(saved)));
  assert.equal(modelDraft(w, { ...command, day: 4 }, false, 90), undefined);
  assert.equal(modelDraft(w, { ...command, minutes: -5 }, false, 90), undefined);
  const other = modelDraft(w, command, false, 90, undefined, 'Plan a separate lab report tonight.');
  assert.equal(toOffer(w, other)?.physicsOnly, false);
});
