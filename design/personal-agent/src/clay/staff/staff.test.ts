import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brief, commitSample, openWeek, teacher, update } from '@/components/judges/week';
import { checkIns, classTotals, deadline, staffView } from './model';

const locale = { ar: false, l: (en: string) => en };

test('The first later deadline that fits all shared estimates changes the draft', () => {
  const week = openWeek();
  const start = deadline(week, 120, 1, locale);
  assert.equal(start.fits[1], 4);
  assert.equal(start.shared, 6);
  assert.equal(start.best, 3);
  const later = deadline(week, 120, start.best, locale);
  assert.equal(later.fits[start.best], later.shared);
  assert.equal(later.best, -1);
  assert.match(brief(later, start.best, false), /Thursday/);
  assert.match(brief(later, start.best, true), /الخميس/);
  const shared = update(week, 'share', true);
  assert.equal(deadline(shared, 60, 1, locale).shared, start.shared + 1);
  assert.deepEqual(deadline(shared, 60, 1, locale).fits, teacher(shared, 60).fits);
});

test('Course totals stay scoped for both staff roles and contain no student details', () => {
  const week = openWeek();
  for (const role of ['admin', 'teacher'] as const) {
    const courses = classTotals(staffView(week, role), 120);
    assert.deepEqual(
      courses.map((c) => [c.id, c.total, c.shared]),
      [
        ['physics', 8, 6],
        ['robotics', 4, 3],
      ],
    );
    assert.deepEqual(courses[0].fits, teacher(week, 120).fits);
    assert.doesNotMatch(JSON.stringify(courses), /Sam|Alex|Fencing|capacity|members|routine|signal|s0/);
  }
  for (const journal of Object.values(week.campus.journals)) journal.prefs.share = false;
  assert.equal(deadline(week, 120, 1, locale).best, -1);
  assert.ok(classTotals(staffView(week, 'teacher'), 120).every((c) => c.shared === 0));
});

test('Only explicit requests show up, even with workload sharing off', () => {
  const week = openWeek();
  assert.deepEqual(checkIns(staffView(week, 'teacher')), []);
  const asking = update(week, 'help', true);
  const [request] = checkIns(staffView(asking, 'teacher'));
  assert.deepEqual(request, { id: 's0', name: 'Sam', reviewed: false });
  const reviewed = commitSample(asking, 'admin', { kind: 'review', id: request.id })!;
  assert.equal(checkIns(staffView(reviewed, 'admin'))[0].reviewed, true);
  assert.deepEqual(checkIns(staffView(update(reviewed, 'help', false), 'admin')), []);
  const busy = commitSample(week, 'student', { kind: 'status', signal: 'busy' })!;
  assert.deepEqual(checkIns(staffView(busy, 'teacher')), []);
});
