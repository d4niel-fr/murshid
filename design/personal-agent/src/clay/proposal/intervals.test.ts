import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openWeek } from '@/components/judges/week';
import { reportOffer } from '../../plan';
import { durationLabels, intervals } from './intervals';

const en = (text: string) => text;
const ar = (_: string, text: string) => text;

test('Report intervals include exactly two five-minute breaks, excluded from study time', () => {
  const run = reportOffer(openWeek())!.primary;
  const parts = intervals(run, en);
  assert.deepEqual(
    parts.map((p) => [p.name, p.start, p.end]),
    [
      ['Analyze', 1080, 1110],
      ['Break', 1110, 1115],
      ['Draft', 1115, 1145],
      ['Break', 1145, 1150],
      ['Review', 1150, 1180],
    ],
  );
  assert.deepEqual(durationLabels(parts, en), { focus: '90 min of focus', rest: '5 min breaks' });
});

test('Arabic labels follow the actual shifted plan and a single session has no break', () => {
  const later = reportOffer(openWeek(), 90, 1, 1140)!.primary;
  assert.deepEqual(
    intervals(later, ar).map((p) => [p.name, p.start]),
    [
      ['تحليل', 1140],
      ['استراحة', 1170],
      ['كتابة', 1175],
      ['استراحة', 1205],
      ['مراجعة', 1210],
    ],
  );
  const short = intervals(reportOffer(openWeek(), 30)!.primary, ar);
  assert.deepEqual(
    short.map((p) => p.name),
    ['الجلسة 1'],
  );
  assert.deepEqual(durationLabels(short, ar), { focus: '30 دقيقة تركيز' });
});

test('Other tasks and partial days never assume the steps of a complete lab report', () => {
  const report = reportOffer(openWeek())!.primary;
  for (const run of [{ ...report, task: 'practice' }, ...reportOffer(openWeek(), 180)!.changes]) {
    const sessions = intervals(run, en).filter((p) => p.kind === 'study');
    assert.deepEqual(
      sessions.map((p) => p.name),
      run.slots.map((_, i) => 'Session ' + (i + 1)),
    );
  }
});

test('Adjacent sessions create no gap and uneven breaks show actual minutes', () => {
  const run = reportOffer(openWeek())!.primary;
  const [a, b, c] = run.slots;
  const backToBack = intervals({ ...run, slots: [a, { ...b, at: a.end }] }, en);
  assert.equal(backToBack.length, 2);
  assert.deepEqual(durationLabels(backToBack, en), { focus: '65 min of focus' });
  const uneven = intervals({ ...run, slots: [a, b, { ...c, at: b.end + 3 }] }, en);
  assert.deepEqual(durationLabels(uneven, en), { focus: '92 min of focus', rest: '8 min of breaks' });
});
