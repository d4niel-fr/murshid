import { it, describe, expect } from 'vitest';
import {
  arrange,
  blankCampus,
  change,
  clock,
  ended,
  inferTopics,
  newJournal,
  organizerHost,
  preferences,
  projection,
  rankListings,
  unavailable,
  type Actor,
  type DiscoveryCommand,
  type Listing,
  type Moment,
  type SchoolEvent,
} from '../src/compass';

const now = { day: '2026-12-18', minute: 900 };
const student: Actor = { role: 'student', id: 's', name: 'A' };
const peer: Actor = { ...student, id: 'peer' };
const other: Actor = { ...student, id: 'other' };
const teacher: Actor = { role: 'teacher', id: 't', name: 'T' };
const admin: Actor = { role: 'admin', id: 'a', name: 'A' };
const school: SchoolEvent = {
  title: 'Our cup',
  place: 'Gym',
  details: 'Bring water',
  topic: 'basketball',
  course: 'class',
  url: '',
  date: now.day,
  deadline: now.day,
  start: 960,
  end: 1020,
  seats: 1,
};
const external: Listing = {
  id: 'mun-jan',
  title: 'Model UN',
  place: 'Dubai',
  details: 'Delegate',
  topic: 'mun',
  source: 'guide',
  route: 'organizer',
  date: '2027-01-03',
  deadline: '2026-12-21',
  url: 'https://www.hmundubai.org/apply-1',
};
function schoolSetup() {
  const c = blankCampus();
  c.students = [student, peer, other].map(({ id, name }) => ({ id, name }));
  c.courses.push({ id: 'class', name: 'Physics', teacher: teacher.id, members: [student.id, peer.id] });
  let serial = 0;
  const run = (actor: Actor, command: DiscoveryCommand, at: Moment = now) =>
    change(c, actor, { kind: 'discover', command }, at, String(++serial));
  const publish = (value = school, by = teacher) => {
    expect(run(by, { op: 'publish', value })).toBe(true);
    return c.postings![0]!.id;
  };
  return { c, run, publish };
}
describe('student choices and access', () => {
  it('requires a current assignment, scopes events, hides other entrants and reserves school-wide posts for supervisors', () => {
    const { c, run, publish } = schoolSetup();
    expect(run(teacher, { op: 'publish', value: { ...school, course: null } })).toBe(false);
    expect(run(student, { op: 'publish', value: school })).toBe(false);
    const id = publish();
    const all = publish({ ...school, course: null }, admin);
    expect(projection(c, teacher, now).events.map((x) => x.id)).toEqual([id]);
    expect(projection(c, other, now).events.map((x) => x.id)).toEqual([all]);
    expect(run(other, { op: 'join', id, reserve: false })).toBe(false);
    expect(run(peer, { op: 'join', id, reserve: false })).toBe(true);
    expect(JSON.stringify(projection(c, student, now))).not.toMatch(/peer|entries/);
    c.courses[0]!.teacher = 'new';
    expect(projection(c, teacher, now).events).toHaveLength(0);
    expect(run(teacher, { op: 'close', id, closed: true })).toBe(false);
    expect(run(admin, { op: 'close', id, closed: true })).toBe(true);
    expect(run(peer, { op: 'withdraw', id })).toBe(true);
    expect(run(student, { op: 'join', id, reserve: true })).toBe(false);
  });
  it('moves school work, protects capacity, rejects a duplicate and releases only the reserved time on withdrawal', () => {
    const { c, run, publish } = schoolSetup();
    const id = publish();
    c.work.push({
      id: 'lab',
      due: now.day,
      by: 1200,
      minutes: 30,
      course: 'class',
      title: 'Report',
      subject: 'Physics',
      url: '',
      recipients: null,
    });
    expect(
      change(
        c,
        student,
        { kind: 'hold', value: { date: now.day, label: 'Elsewhere', start: 1140, end: 1180, weekly: false } },
        now,
        'h',
      ),
    ).toBe(true);
    const j = c.journals.s!;
    expect(arrange(j, c.work, now).blocks[0]?.at).toBe(960);
    expect(run(student, { op: 'join', id, reserve: true })).toBe(true);
    expect(arrange(j, c.work, now).blocks[0]?.at).toBe(1020);
    expect(run(student, { op: 'join', id, reserve: true })).toBe(false);
    expect(run(student, { op: 'forget', id })).toBe(false);
    expect(run(peer, { op: 'join', id, reserve: false })).toBe(false);
    expect(c.postings![0]!.entries).toEqual(['s']);
    expect(run(student, { op: 'withdraw', id })).toBe(true);
    expect(j.holds.map((h) => h.id)).toEqual(['h']);
    expect(arrange(j, c.work, now).blocks[0]?.at).toBe(960);
    expect(run(peer, { op: 'join', id, reserve: false })).toBe(true);
  });
  it('honors recurring plans and never reserves a conflicting time silently', () => {
    const { c, run, publish } = schoolSetup();
    const id = publish();
    const j = newJournal();
    c.journals.s = j;
    j.holds.push({ id: 'h', label: 'Private', date: '2026-12-11', start: 950, end: 980, weekly: true });
    const order = rankListings(projection(c, student, now).events as Listing[], j, now);
    expect(order[0]?.conflict).toBe(true);
    expect(run(student, { op: 'join', id, reserve: true })).toBe(false);
    expect(c.postings![0]!.entries).toEqual([]);
    expect(run(student, { op: 'join', id, reserve: false })).toBe(true);
    expect(j.holds).toHaveLength(1);
    expect(run(student, { op: 'withdraw', id }, { ...now, minute: 961 })).toBe(false);
    expect(
      run(student, { op: 'experience', id, note: 'Defended', attendedOn: now.day }, { ...now, minute: 962 }),
    ).toBe(false);
    expect(
      run(student, { op: 'experience', id, note: 'Defended', attendedOn: now.day }, { ...now, minute: 1021 }),
    ).toBe(true);
    expect(projection(c, teacher, now)).not.toHaveProperty('journal');
    expect(JSON.stringify(projection(c, admin, now))).not.toMatch(/Private|Defended/);
  });
  it('re-reads school listings by ID, refuses fake school listings and keeps external applications private', () => {
    const { c, run, publish } = schoolSetup();
    const id = publish({ ...school, url: external.url, seats: null });
    expect(run(student, { op: 'join', id, reserve: true })).toBe(false);
    expect(run(student, { op: 'track', item: { ...external, id: 'school-missing' }, status: 'saved' })).toBe(
      false,
    );
    expect(run(student, { op: 'track', item: { ...external, id, title: 'Wrong' }, status: 'saved' })).toBe(
      true,
    );
    expect(c.journals.s!.discovery!.history[0]?.item.title).toBe('Our cup');
    expect(run(student, { op: 'track', item: external, status: 'applied' })).toBe(true);
    expect(c.postings![0]?.entries).toEqual([]);
    expect(JSON.stringify(projection(c, admin, now))).not.toContain('mun-jan');
    expect(
      run(student, { op: 'experience', id: external.id, attendedOn: now.day, note: 'Gave a speech' }),
    ).toBe(false);
    expect(
      run(
        student,
        { op: 'experience', id: external.id, attendedOn: '2027-01-03', note: 'Gave a speech' },
        { ...now, day: '2027-01-04' },
      ),
    ).toBe(true);
    expect(run(student, { op: 'forget', id: external.id })).toBe(true);
    expect(JSON.stringify(c)).not.toContain('Gave a speech');
  });
  it('removes expired events and blocks invalid rosters, dates, and instant registrations', () => {
    const { run, publish } = schoolSetup();
    for (const item of [
      { ...school, seats: 0 },
      { ...school, deadline: '2026-12-17' },
      { ...school, deadline: '2026-12-19' },
      { ...school, end: school.start },
      { ...school, url: 'javascript:1', seats: null },
    ])
      expect(run(teacher, { op: 'publish', value: item })).toBe(false);
    const id = publish();
    expect(run(student, { op: 'join', id, reserve: true }, { ...now, minute: school.start })).toBe(false);
    expect(run(student, { op: 'track', status: 'applied', item: { ...external, route: 'interest' } })).toBe(
      false,
    );
    expect(run(student, { op: 'track', status: 'applied', item: { ...external, route: 'coach' } })).toBe(
      false,
    );
    expect(
      run(student, { op: 'track', status: 'saved', item: { ...external, url: 'javascript:alert(0)' } }),
    ).toBe(false);
  });
});
describe('matching', () => {
  it('starts from prior preferences, recognizes English and Arabic, and respects an intentional reset', () => {
    const j = newJournal();
    const profile = { age: 15, grade: 10, goals: ['Public speaking'], interests: ['Robotics', 'basketball'] };
    expect(inferTopics('تطوير مهاراتي في البرمجة وكرة السلة')).toEqual(['basketball', 'hackathon']);
    expect(inferTopics('Improve public speaking')).toEqual(['mun']);
    expect(inferTopics('community service')).toEqual(['service']);
    expect(preferences(j, profile)).toEqual({ topics: ['basketball', 'hackathon'], goal: 'Public speaking' });
    expect(rankListings([external], j, now, profile)[0]).toMatchObject({ byGoal: true, byInterest: false });
    j.discovery = { interests: { topics: [], goal: '' }, history: [] };
    expect(rankListings([external], j, now, profile)[0]).toMatchObject({ byGoal: false, byInterest: false });
  });
  it('respects explicit interests over broad goal terms, age and grade limits, hidden choices, and deadlines', () => {
    const j = newJournal();
    j.discovery = {
      interests: { topics: ['basketball'], goal: 'Build a robotics portfolio' },
      history: [{ status: 'hidden', item: external }],
    };
    const items: Listing[] = [
      external,
      { ...external, id: 'wrong-grade', minGrade: 11 },
      { ...external, id: 'expired', deadline: '2026-12-17' },
      { ...external, id: 'old', until: '2026-12-13' },
      { ...external, id: 'adult', minAge: 18 },
      { ...external, id: 'younger', maxAge: 12 },
      { ...external, id: 'tech', topic: 'hackathon', deadline: undefined },
      { ...external, id: 'ball', topic: 'basketball', deadline: undefined, route: 'check' },
    ];
    expect(
      rankListings(items, j, now, { grade: 10, age: 15, interests: [], goals: [] }).map((r) => r.item.id),
    ).toEqual(['ball', 'tech']);
    expect(unavailable({ ...external, deadline: now.day, cutoff: 900 }, now)).toBe(true);
    expect(unavailable({ ...external, deadline: now.day, cutoff: 901 }, now)).toBe(false);
    expect(ended({ ...external, date: '2026-12-17', lastDay: '2026-12-19' }, now)).toBe(false);
    expect(clock(120)).toBe('02:00');
  });
  it('rejects credentials, non-web schemes and local destinations', () => {
    for (const link of [
      'javascript:alert(1)',
      'https://me:pw@domain.org/',
      'http://example.org',
      'https://localhost/private',
      'https://127.1/',
      'https://[::1]/',
      'https://host.local',
      'https://host.internal',
      'https://2130706433',
      'https://host.com\\@evil.com',
      'https://host.com\n.evil.com',
    ])
      expect(organizerHost(link), link).toBe('');
    expect(organizerHost('https://www.google.com/forms/abc?query=a%20b')).toBe('www.google.com');
  });
});

it('saves and plans an application once, then clears only its unfinished prep on explicit confirmation', () => {
  const { c, run } = schoolSetup();
  change(
    c,
    student,
    {
      kind: 'own',
      value: {
        title: 'Personal',
        due: '2026-12-21',
        by: 1000,
        minutes: 30,
        subject: 'Other',
        url: external.url,
      },
    },
    now,
    'other',
  );
  const prepare: DiscoveryCommand = {
    op: 'prepare',
    item: { ...external, cutoff: 875 },
    minutes: 25,
    lang: 'ar',
  };
  expect(run(student, prepare)).toBe(true);
  const j = c.journals.s!;
  expect(j.personal).toHaveLength(2);
  expect(j.personal[1]).toMatchObject({ due: external.deadline, by: 875, minutes: 25, subject: 'الفرص' });
  expect(j.discovery!.history[0]?.taskId).toBe(j.personal[1]?.id);
  expect(run(student, prepare)).toBe(false);
  expect(run(student, { op: 'track', item: external, status: 'applied' })).toBe(true);
  expect(j.personal.map((t) => t.id)).toEqual(['other']);
  expect(j.finishes).toEqual([]);
  expect(run(student, { op: 'block', id: external.id, date: now.day, start: 960, end: 1080 })).toBe(false);
  expect(run(student, { op: 'block', id: external.id, date: external.date!, start: 960, end: 1080 })).toBe(
    true,
  );
  expect(run(student, { op: 'block', id: external.id, date: external.date!, start: 1100, end: 1200 })).toBe(
    false,
  );
  expect(JSON.stringify(projection(c, teacher, now))).not.toMatch(/Personal|hmundubai|Model UN/);
});
it('uses grade preferences only when the school profile has no verified grade', () => {
  const j = newJournal();
  j.discovery = { interests: { topics: ['mun'], goal: '', grade: 6 }, history: [] };
  const options = [{ ...external, minGrade: 9 }];
  expect(rankListings(options, j, now)).toHaveLength(0);
  expect(rankListings(options, j, now, { grade: 10, goals: [], interests: [] })).toHaveLength(1);
  j.discovery.interests!.grade = 11;
  expect(rankListings(options, j, now, { grade: 6, goals: [], interests: [] })).toHaveLength(0);
});

it('uses the same enrolled and imported busy times in Explore and when reserving a place', () => {
  const { c, run, publish } = schoolSetup();
  const id = publish();
  c.lessons = { class: [{ day: 5, start: 950, end: 990 }] };
  expect(run(student, { op: 'join', id, reserve: true })).toBe(false);
  c.lessons = {};
  const journal = newJournal();
  journal.sources = [
    {
      id: crypto.randomUUID(),
      name: 'Clubs',
      mode: 'busy',
      through: now.day,
      showNames: false,
      version: crypto.randomUUID(),
      linked: false,
      allDay: false,
      tasks: [],
      events: [{ key: 'e'.repeat(32), date: now.day, start: 1000, end: 1060, label: '' }],
    },
  ];
  c.journals.s = journal;
  const listing = {
    ...external,
    date: school.date,
    deadline: school.date,
    start: school.start,
    end: school.end,
  };
  expect(rankListings([listing], journal, now)[0]?.conflict).toBe(true);
  expect(run(student, { op: 'join', id, reserve: true })).toBe(false);
  journal.sources = [];
  expect(run(student, { op: 'join', id, reserve: true })).toBe(true);
});
