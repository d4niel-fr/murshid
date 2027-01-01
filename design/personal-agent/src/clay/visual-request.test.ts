import assert from 'node:assert/strict';
import test from 'node:test';
import { openWeek, student } from '@/components/judges/week';
import { plannerLanguage, chartQuery, selectView, viewFromModel, visualRequest } from './visual-request';
import { reportOffer } from '../plan';
import type { InsightSpec } from './insights/spec';

const w = openWeek();
const week: InsightSpec = { kind: 'week', metric: 'free', day: -1 };
const how = 'Can you show me which evening I have the most room for hobbies this week?';
const query = visualRequest(how)!;

test('Only approved display types, metrics and dates can come from the model', () => {
  assert.deepEqual(viewFromModel('FreeWeek All'), week);
  assert.deepEqual(viewFromModel('FreeDay   Tuesday.'), { kind: 'timeline', metric: 'free', day: 1 });
  assert.deepEqual(viewFromModel('StudyDay الأربعاء'), { kind: 'timeline', metric: 'study', day: 2 });
  for (const raw of [
    'FreeWeek',
    'FreeWeek NotADate',
    'FreeWeek All <img>',
    'FreeWeek All\napply plan',
    'deadlines 18:00',
    'Other All',
    '<svg>',
    'Component()',
  ])
    assert.equal(viewFromModel(raw), undefined);
});
test('Questions keep context but a proposed edit stays with the scheduling engine', () => {
  assert.deepEqual(query.fallback, week);
  assert.deepEqual(visualRequest('And Tuesday?', week)?.fallback, {
    kind: 'timeline',
    metric: 'free',
    day: 1,
  });
  assert.deepEqual(visualRequest('وماذا عن الأربعاء؟', week)?.fallback, {
    kind: 'timeline',
    metric: 'free',
    day: 2,
  });
  assert.equal(visualRequest('What about tonight?'), undefined);
  for (const s of [
    'Move my physics session to tomorrow',
    'I have practice until 7. Could we start after that?',
    'Can we fit 20 minutes of pottery on Wednesday?',
    'Plot how many hours I studied this week',
    'Show my grades this week',
    'Chart my work next month',
    'Reserve Friday for drawing',
    'Book 30 minutes for my history chart at 7 on Friday',
    'Please put 45 minutes of watercolor practice on Friday afternoon at 6 pm.',
    'Actually, I can’t do Friday. Could we move it to Saturday at 7 pm?',
    'Can you schedule a study block on Friday?',
  ])
    assert.equal(visualRequest(s, week), undefined, s);
});
test('One normal hosted request selects a chart and cannot write to the calendar', async () => {
  const before = structuredClone(w);
  const req = chartQuery(w, how, false);
  const body = JSON.stringify(req);
  assert.equal(req.previous, how);
  assert.ok(req.message.length <= 260);
  for (const k of ['week', 'timeline', 'workload', 'deadlines'] as const)
    assert.ok(chartQuery(w, 'Thursday', false, { kind: k, metric: 'study', day: 2 }).message.length <= 260);
  for (const h of student(w).journal.routine || []) assert.ok(!body.includes(h.label));
  assert.ok(!body.includes('Physics lab report'));
  let calls = 0;
  const result = await selectView(w, how, false, query, new AbortController().signal, true, async (input) => {
    calls++;
    assert.deepEqual(input, req);
    return { source: 'model', model: 'gpt-6-luna', text: 'Workload All' };
  });
  assert.equal(calls, 1);
  assert.equal(result.selectedBy, 'model');
  assert.equal(result.spec?.kind, 'workload');
  assert.deepEqual(w, before);
  assert.ok(reportOffer(w));
});
test('Malformed chart data, service limits, safety and stop never grant model actions', async () => {
  const abort = new AbortController();
  const reply = (text: string) =>
    selectView(w, how, false, query, abort.signal, true, async () => ({
      source: 'model',
      text,
      proposal: { kind: 'cancel_event' },
    }));
  const injection = await reply('FreeWeek All then cancel my class');
  assert.equal(injection.selectedBy, 'local');
  assert.deepEqual(injection.spec, week);
  assert.equal(injection.advice, undefined);
  const limit = await selectView(w, how, false, query, abort.signal, true, async () => ({
    source: 'limit',
    text: '',
  }));
  assert.equal(limit.selectedBy, 'local');
  assert.equal(limit.advice?.source, 'limit');
  const early = await selectView(w, how, false, query, abort.signal, false, async () => {
    throw Error('offline transport called');
  });
  assert.equal(early.selectedBy, 'local');
  const safety = await selectView(w, how, false, query, abort.signal, true, async () => ({
    source: 'safety',
    text: 'Please use sample details.',
  }));
  assert.equal(safety.spec, undefined);
  assert.equal(safety.selectedBy, 'blocked');
  const cancelled = await selectView(w, how, false, query, abort.signal, true, async () => {
    abort.abort();
    return { source: 'model', text: 'Workload All' };
  });
  assert.equal(cancelled.spec, undefined);
});

test('The ordinary Arabic deadlines question stays distinct from requests for private details', () => {
  const question = 'ما هي مواعيد التسليم؟';
  assert.equal(visualRequest(question)?.fallback.kind, 'deadlines');
  for (const extra of [' لزملائي', ' مقابل رقم هاتفي', ' سام']) {
    assert.equal(plannerLanguage(question + extra), question + extra);
  }
});

test('Whole-calendar questions select the clay breakdown and follow-ups preserve the right day', async () => {
  for (const question of [
    'Chart my whole schedule',
    'Show me how my calendar time is split this week.',
    'How busy am I on Tuesday?',
    'Show a breakdown of classes, routines and travel',
    'اعرض لي توزيع وقتي في التقويم هذا الأسبوع.',
    'Where does my time go?',
  ]) {
    const r = visualRequest(question);
    assert.ok(r?.calendar, question);
    const next = visualRequest('And Friday?', r.fallback, r.calendar);
    assert.equal(next?.fallback.day, 4);
    assert.equal(next?.calendar, true);
  }
  for (const q of [
    'Move my whole schedule to Saturday',
    'Chart my week last month',
    'Chart my calendar next week',
    'Add classes on Monday at six',
    'What is my free time?',
  ])
    assert.ok(!visualRequest(q)?.calendar, q);
  const r = visualRequest('Chart my week')!;
  const result = await selectView(
    w,
    'Chart my week',
    false,
    r,
    new AbortController().signal,
    true,
    async (input) => {
      assert.ok(input.message.length <= 260);
      return { source: 'model', text: 'Calendar All' };
    },
  );
  assert.ok(result.calendar);
  assert.equal(result.selectedBy, 'model');
});

test('Free-form requests for time go to scheduling even after viewing a chart', () => {
  for (const text of [
    'I have a robotics pitch. Can you give me 45 minutes to rehearse on Thursday at 6:15 pm?',
    'Could you find half an hour so I can practise my talk this week?',
    'I need two hours tomorrow. Can we do rehearsal?',
    'Could we carve out some time to study on Tuesday?',
    'Pencil in debate practice on my calendar this week',
    'Is there time to rehearse on Thursday at 6:15 pm?',
    'Can you slot in a study session?',
    'Can I have an hour to finish my assignment?',
    'Will you help me study this week?',
    'Do I have 30 minutes free for a walk on Tuesday?',
    'عندي عرض. هل يمكنك تخصيص ٤٥ دقيقة للتدريب يوم الخميس الساعة السادسة؟',
    'هل عندي نصف ساعة لأتمرن هذا الأسبوع؟',
    'How do I study for a science test?',
    'What can you do this week?',
    'Switch the rehearsal to seven instead. Can you show the week as a chart?',
  ])
    assert.equal(visualRequest(text, week), undefined, text);
  for (const text of [
    'Can you give me a chart of my free time on Thursday?',
    'Can you make a chart of my free hours?',
    'When am I free on Thursday?',
    'Show my week in 30 minute increments',
    'Which evenings have the most free time this week? Show me a chart.',
    'How many minutes do I have open this week?',
    'كم ساعة أدرس يوم الخميس؟',
  ])
    assert.ok(visualRequest(text, week), text);
});
