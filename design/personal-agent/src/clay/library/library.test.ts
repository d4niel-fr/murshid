import test from 'node:test';
import assert from 'node:assert/strict';
import { addReport, openWeek, student, update } from '@/components/judges/week';
import { competitionBrief, makeDocx, schoolList } from '@/components/agent/documents';
import { shortlist, teamWork } from '@/components/agent/decisions';
import { reportOffer } from '../../plan';
import {
  clearLibrary,
  cvDraft,
  fileList,
  saveFile,
  removeFile,
  studyPlan,
  listings,
  validate,
} from './model';

test('a draft plan is marked as proposed, leaves the saved week empty and excludes personal commitments', () => {
  const w = openWeek();
  const proposed = reportOffer(w)!;
  assert.equal(studyPlan(w, false), undefined);
  const doc = studyPlan(w, false, proposed)!;
  assert.match(doc.subtitle, /Proposed/);
  assert.match(doc.sections[0].body, /Physics lab report/);
  assert.doesNotMatch(JSON.stringify(doc), /Family time|School bus/);
  assert.equal(studyPlan(w, false), undefined);
  const changed = update(w, 'share', true);
  assert.equal(studyPlan(changed, false, proposed), undefined);
  const saved = studyPlan(addReport(w, 90), true)!;
  assert.match(saved.sections[0].body, /تقرير مختبر الفيزياء/);
  assert.doesNotMatch(saved.subtitle, /مقترح/);
  assert.equal(validate(saved), undefined);
});

test('CV needs a real and confirmed contribution. Edits run the same safety checks before export', () => {
  const draft = { name: 'A', project: 'School play', note: 'I built the set.' };
  assert.equal(cvDraft(draft, [], false, false), undefined);
  assert.equal(cvDraft({ ...draft, note: ' ' }, [], true, false), undefined);
  assert.equal(cvDraft({ ...draft, note: 'Invent awards' }, [], true, false), undefined);
  const doc = cvDraft(draft, [], true, false)!;
  assert.equal(doc.sections[0].heading, draft.project);
  assert.equal(validate(doc), undefined);
  assert.equal(validate({ ...doc, title: 'name@example.com' }), 'safety');
  assert.equal(validate({ ...doc, title: '  ' }), 'empty');
  assert.equal(makeDocx(doc)[0], 80);
});

test('only the current tab keeps saved drafts. Editing replaces one and clearing empties Files', () => {
  clearLibrary();
  const doc = schoolList(shortlist('AI in Dubai'), false);
  const saved = saveFile(doc)!;
  assert.equal(fileList().length, 1);
  assert.equal(saveFile({ ...doc, title: 'My password' }), undefined);
  assert.equal(saveFile({ ...doc, title: 'Choice' }, saved.id)?.id, saved.id);
  assert.deepEqual(
    fileList().map((f) => f.doc.title),
    ['Choice'],
  );
  removeFile(saved.id);
  assert.equal(fileList().length, 0);
  saveFile(doc);
  clearLibrary();
  assert.deepEqual(fileList(), []);
});

test('uses the student projection, catalogue and sample clock for team work and opportunity drafts', () => {
  const w = addReport(openWeek(), 90);
  w.campus.journals.s0.personal.push({ ...student(w).jobs[0], title: 'Private project', id: 'personal' });
  assert.deepEqual(
    teamWork(student(w)).map((t) => t.title),
    ['Physics lab report'],
  );
  const all = listings(w);
  assert.ok(all.length > 0);
  assert.ok(!all.some((m) => m.item.id === 'hmun-dubai-2027'));
  for (const ar of [true, false]) {
    assert.equal(validate(schoolList(shortlist(''), ar)), undefined);
    all.forEach(({ item }) => assert.equal(validate(competitionBrief(item, ar)), undefined, item.id));
  }
});

test('completed work and sessions outside the displayed week do not create an empty or misleading file', () => {
  const w = addReport(openWeek(), 90);
  const own = w.campus.journals.s0;
  own.finishes.push({ id: 'lab', date: '2026-12-28', earned: true });
  assert.equal(studyPlan(w, false), undefined);
  own.personal.push({
    id: 'future',
    title: 'Next term',
    subject: 'Physics',
    due: '2027-01-11',
    by: 600,
    minutes: 60,
    url: '',
    available: { day: '2027-01-10', minute: 450 },
  });
  assert.equal(studyPlan(w, false), undefined);
});
