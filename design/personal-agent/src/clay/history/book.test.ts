import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accept, reportOffer, undo } from '../../plan';
import {
  emptyBook,
  saveRecord,
  newVisit,
  chartsFor,
  chatName,
  resume,
  repeatNumbers,
  type ConversationRecord,
} from './book';

const tabStore = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      m.set(k, v);
    },
    removeItem: (k: string) => {
      m.delete(k);
    },
    peek: () => Array.from(m.values()).join(''),
  };
};
const seed = () => {
  const book = emptyBook();
  const w = book.week,
    offer = reportOffer(w)!;
  const record: ConversationRecord = {
    id: 'hello',
    revision: w.revision,
    turns: [
      {
        messages: ['Answer one'],
        question: 'Chart my week',
        visual: { week: w, offer, spec: { kind: 'week', metric: 'free', day: -1 }, origin: 'model' },
      },
      { messages: ['Proof'], active: true },
    ],
    saved: false,
    estimate: 90,
    day: 1,
    work: 120,
    offer,
  };
  return { book, record, offer, w };
};
test('Chats stay with their role and charts during a single visit', () => {
  const { book, record } = seed();
  const s = tabStore();
  book.shelves.student = saveRecord(book.shelves.student, record);
  const read = book;
  assert.equal(read.shelves.teacher.chats.length, 0);
  assert.equal(read.shelves.admin.chats.length, 0);
  const chats = read.shelves.student.chats;
  assert.equal(
    chatName(chats[0], (en) => en),
    'Chart my week',
  );
  assert.equal(chartsFor(chats)[0].chart.week, read.week);
  assert.equal(chartsFor(chats)[0].chart.spec.metric, 'free');
  assert.equal(s.peek(), '');
});
test('Reload and re-entry never restore earlier visitors or retain Sam’s changes', () => {
  const s = tabStore();
  s.setItem('murshid:clay:tab:v3', '{"question":"hi"}');
  s.setItem('unrelated', 'keep');
  const first = newVisit(s);
  assert.equal(s.peek(), 'keep');
  const { record, offer } = seed();
  first.shelves.student = saveRecord(first.shelves.student, record);
  first.week = accept(first.week, offer);
  assert.notEqual(first.week.revision, 0);
  assert.deepEqual(newVisit(s), emptyBook());
  assert.deepEqual(
    newVisit({
      removeItem() {
        throw Error('private tab');
      },
    }),
    emptyBook(),
  );
});
test('Editing another conversation never revives a superseded proposal or alters old chart data', () => {
  const { record, offer, w } = seed();
  const next = accept(w, offer);
  assert.equal(resume(record, w), record);
  for (const week of [next, undo(next)]) {
    const opened = resume(record, week)!;
    assert.equal(opened.offer, undefined);
    assert.equal(opened.saved, false);
    assert.ok(!opened.turns.some((t) => t.active));
    assert.equal(opened.turns[0].visual!.week, w);
  }
});
test('Empty chats, pending requests and blocked data are never written as fake history', () => {
  const { book, record } = seed();
  const empty = saveRecord(book.shelves.student, { ...record, turns: [] });
  assert.deepEqual(empty, { chats: [] });
  const safe = saveRecord(empty, {
    ...record,
    turns: [
      ...record.turns,
      { messages: ['blocked'], question: 'private', blocked: true },
      { question: 'pending', pending: true, messages: [] },
    ],
  });
  assert.equal(safe.chats[0].turns.length, 2);
  const again = saveRecord(safe, record);
  assert.equal(again.chats.length, 1);
});

test('Identical charts have distinct indices while unique titles stay clean', () => {
  assert.deepEqual(
    repeatNumbers(['Monday', 'Calendar', 'Monday', 'Study', 'Calendar', 'Monday']),
    [3, 2, 2, 0, 1, 1],
  );
  const { record } = seed();
  record.turns[0].visual!.calendar = true;
  record.turns[0].question = 'Show me how my calendar time is split this week.';
  assert.equal(
    chatName(record, (en) => en),
    'My week in numbers',
  );
  assert.equal(
    chatName(record, (_, ar) => ar),
    'أسبوعي بالأرقام',
  );
});

test('Opening an older thread retains order until a new question is sent', () => {
  const { book, record } = seed();
  const first = saveRecord(book.shelves.student, record);
  const next = saveRecord(first, { ...record, id: 'later' });
  const old = saveRecord(next, record);
  assert.equal(old.selected, 'hello');
  assert.deepEqual(
    old.chats.map((x) => x.id),
    ['later', 'hello'],
  );
  const asked = saveRecord(old, {
    ...record,
    turns: [...record.turns, { messages: ['reply'], question: 'another question' }],
  });
  assert.deepEqual(
    asked.chats.map((x) => x.id),
    ['hello', 'later'],
  );
});
