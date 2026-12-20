import { describe, it, expect } from 'vitest';
import { CRISIS, HARMED, LOW, readEvent, tidyLabel } from './events';
import {
  arrange,
  awards,
  change,
  projection,
  blankCampus,
  newJournal,
  gst,
  type Actor,
  type Work,
} from '@murshid/core/compass';

const now = gst(new Date('2026-12-18T09:00Z'));
const work: Work = {
  id: 'h',
  title: 'History',
  subject: 'History',
  minutes: 90,
  due: '2026-12-19',
  by: 1200,
  url: '',
};
it('recognises UAE times and asks for missing details instead of inventing a slot', () => {
  expect(gst(new Date('2026-12-18T21:00Z'))).toEqual({ day: '2026-12-19', minute: 60 });
  for (const s of [
    'Dinner tomorrow from 4 to 6 pm',
    'عشاء غدا من ٤ إلى ٦ مساء',
    'Party tomorrow 16:00–18:00',
  ]) {
    expect(readEvent(s, now)).toMatchObject({
      draft: { date: '2026-12-19', start: 960, end: 1080 },
      exact: true,
    });
  }
  expect(readEvent('Birthday tomorrow', now)?.exact).toBe(false);
  expect(readEvent('Cancel dinner at 7pm', now)).toBeNull();
  expect(readEvent('Dinner tonight at 7', now)).toMatchObject({
    draft: { start: 1140, end: 1200 },
    exact: true,
  });
});
it('protects events, reflows across days, obeys due times, and preserves focus breaks', () => {
  const j = newJournal();
  j.prefs.end = 1080;
  // spaced: one session a day first, then the rest where it still fits before the due time
  expect(arrange(j, [work], now).blocks.map((b) => b.date + ' ' + b.at).sort()).toEqual([
    '2026-12-18 960',
    '2026-12-18 995',
    '2026-12-19 960',
  ]);
  j.holds.push({ id: 'e', ...readEvent('Dinner today from 4 to 6pm', now)!.draft });
  const next = arrange(j, [work], now);
  expect(next.blocks.every((b) => b.date === '2026-12-19')).toBe(true);
  expect(next.blocks.map((b) => b.at)).toEqual([960, 995, 1030]);
  expect(arrange(j, [{ ...work, by: 980 }], now).conflicts[0]?.minutes).toBe(70);
  j.holds[0].weekly = true;
  expect(arrange(j, [{ ...work, due: '2026-12-25' }], { ...now, day: '2026-12-25' }).blocks).toHaveLength(0);
});
it('does not leak a targeted task to peers and revokes teacher access after reassignment', () => {
  const c = blankCampus(),
    a: Actor = { role: 'student', id: 'a', name: 'A' },
    teacher: Actor = { role: 'teacher', id: 't', name: 'T' };
  c.students = [a, { id: 'b', name: 'B' }];
  c.teachers = [teacher, { id: 'new', name: 'New' }];
  c.courses = [{ id: 'k', teacher: 't', name: 'Class', members: ['a', 'b'] }];
  c.work = [{ ...work, course: 'k', recipients: ['b'] }];
  expect(projection(c, a, now)).toMatchObject({ jobs: [] });
  expect(change(c, a, { kind: 'complete', id: work.id }, now, '1')).toBe(false);
  expect(change(c, teacher, { kind: 'room', course: 'k', name: 'R', members: ['b'] }, now, '2')).toBe(true);
  expect(
    change(c, { ...teacher, role: 'admin' }, { kind: 'assign', course: 'k', teacher: 'new' }, now, '3'),
  ).toBe(true);
  expect(projection(c, teacher, now)).toMatchObject({ students: [], courses: [], work: [], rooms: [] });
});
it('only counts each local calendar day once in a streak', () => {
  const j = newJournal();
  j.finishes = ['16', '17', '17', '18'].map((d, i) => ({
    id: String(i),
    date: '2026-12-' + d,
    earned: true,
  }));
  expect(awards(j, now.day)).toMatchObject({ streak: 3, xp: 40 });
  expect(awards(j, '2026-12-20').streak).toBe(0);
});

describe('tidyLabel', () => {
  it('keeps the activity and drops the filler', () => {
    expect(tidyLabel('football got moved to wednesday')).toBe('Football');
    expect(tidyLabel('Dinner')).toBe('Dinner');
    expect(tidyLabel('dentist appointment')).toBe('Dentist appointment');
    expect(tidyLabel('family dinner out')).toBe('Family dinner out');
  });
});

describe('safety words', () => {
  it('catches self-harm and bullying in English and Arabic, and leaves ordinary plans alone', () => {
    for (const x of ['i want to hurt myself', 'honestly i dont see the point anymore', 'I want to die', 'أنا حزين جدا ولا أريد أن أعيش'])
      expect(CRISIS.test(x)).toBe(true);
    for (const x of [
      'someone in my class keeps bullying me',
      'يتنمرون علي في المدرسة',
      'i dont feel safe at home, my uncle gets angry and hurts me when he drinks',
      'some older boys keep messaging me and saying they will share my photos if i dont do what they say',
    ])
      expect(HARMED.test(x)).toBe(true);
    for (const x of ['Dinner tomorrow at 6 pm', 'Football moved to Wednesday', 'I killed it in the maths test'])
      expect(CRISIS.test(x) || HARMED.test(x)).toBe(false);
  });
});

describe('everyday events', () => {
  const now = { day: '2027-01-10', minute: 600 }; // a Sunday morning
  it('reads weddings and evening ranges', () => {
    const a = readEvent("my cousin's wedding is on tuesday evening from 7 to 11", now)!;
    expect(a.exact).toBe(true);
    expect([a.draft.date, a.draft.start, a.draft.end]).toEqual(['2027-01-12', 19 * 60, 23 * 60]);
    expect(tidyLabel(a.draft.label)).toBe("Cousin's wedding");
    const b = readEvent('Wedding Tuesday at 7 pm', now)!;
    expect([b.exact, b.draft.start, tidyLabel(b.draft.label)]).toEqual([true, 19 * 60, 'Wedding']);
  });
});

describe('teen phrasing', () => {
  const now = { day: '2027-01-10', minute: 600 };
  it('reads tmrw and till, and names the event plainly', () => {
    const a = readEvent('my cousins are coming over tmrw from 5 till 8 so i cant study then', now)!;
    expect([a.exact, a.draft.date, a.draft.start, a.draft.end]).toEqual([true, '2027-01-11', 17 * 60, 20 * 60]);
    expect(tidyLabel(a.draft.label)).toBe('Cousins coming over');
  });
  it('hears low mood', () => {
    expect(LOW.test('honestly i feel like giving up, nothing i do is good enough')).toBe(true);
    expect(LOW.test('Dinner tomorrow at 6 pm')).toBe(false);
  });
});
