import { it, expect } from 'vitest';
import { addReport, openWeek, tryChange, propose } from './week';
import { classFacts, studentFacts } from './cloud';

it('uses only calculated slots, counts and status for the student', () => {
  const w = addReport(openWeek(), 90);
  const preview = tryChange(w, propose(w, 'Family dinner tonight from 6 to 7 pm', false).edit!)!;
  const data = studentFacts(preview, true);
  expect(data).toEqual({
    tasks: 1,
    conflicts: 0,
    pendingReport: 0,
    preview: 1,
    slots: ['0 19:00-19:30', '0 19:35-20:05', '0 20:10-20:40'],
  });
  expect(studentFacts(openWeek(), false).pendingReport).toBe(1);
});
it('strips all individual replies, identifiers and reasons from a teacher model request', () => {
  const result = classFacts({
    course: 'physics',
    total: 8,
    fits: 5,
    unknown: 1,
    minutes: 120,
    date: '2026-12-29',
    replies: [{ id: 'alex', reason: 'activities', score: 25 }],
    alternative: { fits: 7, date: '2026-12-31' },
  });
  expect(result).toEqual({
    total: 8,
    fits: 5,
    withheld: 1,
    minutes: 120,
    day: 1,
    alternativeDay: 3,
    alternativeFits: 7,
  });
});
