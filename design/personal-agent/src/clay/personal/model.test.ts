import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commitSample, editedWeek, openWeek, student, teacherView } from '@/components/judges/week';
import { accept, dates, reportOffer, schedule, undo } from '../../plan';
import {
  affectedSessions,
  agenda,
  eventPreview,
  movePreview,
  noticeCandidate,
  privateTitle,
  routineCandidate,
  studyCalendar,
  studyMinutes,
  taskPreview,
} from './model';

const savedWeek = () => {
  const week = openWeek();
  return accept(week, reportOffer(week)!);
};
const practice = { title: 'Prepare for the robotics meeting', minutes: 30, due: dates[3], by: 900 };
const event = { label: 'Piano lesson', date: dates[0], start: 1080, end: 1140, weekly: false };

test('Personal calendar separates past, protected and saved time, excluding breaks from study minutes', () => {
  const week = openWeek();
  const offer = reportOffer(week)!;
  assert.equal(agenda(week, dates[0]).filter((e) => e.earlier).length, 4);
  assert.deepEqual(
    agenda(week, dates[0])
      .filter((e) => !e.earlier)
      .map((e) => e.kind),
    ['routine'],
  );
  assert.equal(studyCalendar(week, false), undefined);
  const saved = accept(week, offer);
  const study = agenda(saved, dates[0]).find((e) => e.kind === 'study')!;
  assert.equal(studyMinutes(study.run), 90);
  assert.equal(study.run.end - study.run.start, 100);
  assert.ok(agenda(saved, dates[1]).some((e) => e.kind === 'class'));
  assert.ok(!agenda(saved, dates[5]).some((e) => e.kind === 'class'));
});

test('Private event edits preview time shifts, reject collisions and preserve the approved journal', () => {
  const w = savedWeek(),
    original = structuredClone(w);
  assert.equal(eventPreview(w, { ...event, start: 940 }), undefined);
  assert.equal(eventPreview(w, { ...event, start: 890, end: 910 }), undefined);
  const offer = eventPreview(w, event)!;
  assert.ok(offer);
  assert.equal(offer.changes.find((e) => e.task === 'lab')!.start, 1140);
  assert.deepEqual(w, original);
  const next = accept(w, offer);
  const item = agenda(next, dates[0]).find((e) => e.kind === 'personal')!;
  assert.ok(item.editable);
  const remove = eventPreview(next, null, item.editable)!;
  assert.ok(remove.primary.removed);
  assert.equal(student(accept(next, remove)).journal.holds.length, 0);
  assert.deepEqual(schedule(undo(next)), schedule(w));
  assert.ok(!JSON.stringify(teacherView(next)).includes(event.label));
});

test('Private tasks use checked previews and keep moves within the original deadline', () => {
  const w = savedWeek();
  assert.equal(movePreview(w, 'lab', dates[2], 1080), undefined);
  assert.equal(movePreview(w, 'lab', dates[1], 1020), undefined);
  const move = movePreview(w, 'lab', dates[1], 1080)!;
  assert.equal(move.primary.date, dates[1]);
  assert.equal(move.primary.due, dates[2]);
  assert.equal(move.primary.by, 540);
  assert.equal(taskPreview(w, { ...practice, due: dates[0], by: 600 }), undefined);
  const next = accept(w, taskPreview(w, practice)!);
  assert.equal(editedWeek(next).shortfalls.length, 0);
  assert.equal(taskPreview(next, practice), undefined);
  assert.equal(student(undo(next)).journal.personal.length, 0);
  assert.ok(!JSON.stringify(teacherView(next)).includes(practice.title));
});

test('Routine preview rejects stale and overlapping changes and reveals a displaced study session', () => {
  const w = savedWeek();
  const part = {
    id: 'piano',
    label: event.label,
    kind: 'activity' as const,
    start: 1080,
    end: 1140,
    days: [1],
  };
  assert.equal(routineCandidate(w, { ...part, days: [] }, false, null), undefined);
  assert.equal(routineCandidate(w, { ...part, start: 940 }, false, null), undefined);
  assert.equal(routineCandidate(w, { ...part, start: 480, end: 500 }, false, null), undefined);
  const next = routineCandidate(w, part, false, null)!;
  const impact = affectedSessions(w, next);
  assert.equal(impact.blocked, false);
  assert.equal(impact.before[0].start, 1080);
  assert.equal(impact.after[0].start, 1140);
  assert.equal(routineCandidate(next, part, true, null), undefined);
  const restored = routineCandidate(next, part, true, student(next).journal.routineVersion!)!;
  assert.deepEqual(schedule(restored), schedule(w));
  const full = routineCandidate(w, { ...part, end: 1260, days: [1, 2] }, false, null)!;
  assert.equal(affectedSessions(w, full).blocked, true);
});

test('School email needs an enabled sample connector and never exposes private titles', () => {
  const w = openWeek();
  assert.equal(noticeCandidate(w, practice), undefined);
  const allowed = commitSample(w, 'admin', {
    kind: 'connector',
    connector: 'email',
    student: 's0',
    before: false,
    enabled: true,
  })!;
  const next = noticeCandidate(allowed, practice)!;
  assert.equal(student(next).journal.personal[0].subject, 'School email');
  assert.equal(noticeCandidate(next, practice), undefined);
  assert.equal(noticeCandidate(allowed, { ...practice, title: 'test@example.com' }), undefined);
  assert.ok(!JSON.stringify(teacherView(next)).includes(practice.title));
  for (const t of ['\r\n', '<script>', 'http://example.com', 'Write my essay for me'])
    assert.equal(privateTitle(t), undefined);
});

test('Study .ics exports saved focus only, with Dubai times converted to UTC and folded UTF-8', () => {
  const w = savedWeek();
  const moved = accept(w, eventPreview(w, event)!);
  const ics = studyCalendar(moved, false)!;
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 3);
  assert.match(ics, /DTSTART:20261228T150000Z\r\nDTEND:20261228T153000Z/);
  assert.doesNotMatch(ics, /Piano|Family time|Breakfast|School bus/);
  assert.match(studyCalendar(w, true)!, /تقرير مختبر الفيزياء/);
  const typed = taskPreview(w, { ...practice, title: 'قراءة سريعة '.repeat(6) + ', ; ' })!;
  const content = studyCalendar(accept(w, typed), true)!;
  assert.ok(content.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
  assert.match(content.replace(/\r\n /g, ''), /\\, \\;/);
});
