/**
 * Sample school for the no-sign-up demo. Everything here is fictional and lives only in this
 * browser: visitors can change any of it, and "Clear demo data" brings this sample back.
 * Dates are relative to today (Gulf time) so the demo always looks current.
 */
import {
  newJournal,
  plusDay,
  type Campus,
  type Hold,
  type Imported,
  type Journal,
  type Moment,
  type Person,
  type Posting,
  type Seat,
  type Signal,
  type Work,
} from '@murshid/core/compass';

export type DemoBox = Campus & { selected?: Partial<Record<Seat, string>> };

const TEAMS = 'https://teams.microsoft.com/';
const at = (h: number, m = 0) => h * 60 + m;

const students: Person[] = [
  { id: 'demo-s-aisha', name: 'Aisha Rahman' },
  { id: 'demo-s-omar', name: 'Omar Khalid' },
  { id: 'demo-s-sara', name: 'Sara Al Mansoori' },
  { id: 'demo-s-yusuf', name: 'Yusuf Patel' },
  { id: 'demo-s-mariam', name: 'Mariam Saeed' },
  { id: 'demo-s-rayan', name: 'Rayan Fernandes' },
  { id: 'demo-s-noor', name: 'Noor Abdullah' },
  { id: 'demo-s-zayed', name: 'Zayed Al Hashimi' },
  { id: 'demo-s-hana', name: 'Hana Kim' },
  { id: 'demo-s-adam', name: 'Adam Mensah' },
  { id: 'demo-s-leila', name: 'Leila Nasser' },
  { id: 'demo-s-karim', name: 'Karim Youssef' },
  { id: 'demo-s-fatima', name: 'Fatima Ali' },
  { id: 'demo-s-ethan', name: 'Ethan Brooks' },
  { id: 'demo-s-dana', name: 'Dana Al Suwaidi' },
  { id: 'demo-s-ibrahim', name: 'Ibrahim Saleh' },
];
const teachers: Person[] = [
  { id: 'demo-t-haddad', name: 'Ms Rania Haddad' },
  { id: 'demo-t-qureshi', name: 'Mr Imran Qureshi' },
  { id: 'demo-t-bennett', name: 'Ms Claire Bennett' },
  { id: 'demo-t-amiri', name: 'Mr Tariq Al Amiri' },
  { id: 'demo-t-rao', name: 'Ms Ananya Rao' },
];

const grade10 = students.slice(0, 12).map((s) => s.id);
const grade11 = students.slice(12).map((s) => s.id);
const [aisha, omar, sara, yusuf, mariam, rayan, noor, zayed, hana, adam, leila, karim] = grade10;

/** The next date (today included) that falls on a weekday (0 = Sunday), so weekly activities start from here. */
function nextWeekday(day: string, weekday: number) {
  const d = new Date(day + 'T00:00Z').getUTCDay();
  return plusDay(day, (weekday - d + 7) % 7);
}

export function demoCampus(now: Moment): DemoBox {
  const today = now.day,
    d = (n: number) => plusDay(today, n);

  const courses = [
    { id: 'demo-c-phys10', name: '10B · Physics', teacher: 'demo-t-haddad', members: grade10 },
    { id: 'demo-c-math10', name: '10B · Mathematics', teacher: 'demo-t-qureshi', members: grade10 },
    { id: 'demo-c-eng10', name: '10B · English', teacher: 'demo-t-bennett', members: grade10 },
    { id: 'demo-c-ara10', name: '10B · Arabic', teacher: 'demo-t-amiri', members: grade10 },
    {
      id: 'demo-c-chem10',
      name: '10B · Chemistry',
      teacher: 'demo-t-rao',
      members: [aisha, omar, sara, mariam, noor, hana, leila, karim],
    },
    {
      id: 'demo-c-phys11',
      name: '11A · Physics',
      teacher: 'demo-t-haddad',
      members: [...grade11, yusuf, zayed],
    },
  ];
  const subject = (course: string) => courses.find((k) => k.id === course)!.name;
  const task = (
    id: string,
    course: string,
    title: string,
    due: number,
    by: number,
    minutes: number,
    recipients: string[] | null = null,
  ): Imported => ({ id, course, title, due: d(due), by, minutes, url: TEAMS, subject: subject(course), recipients });

  const work: Imported[] = [
    task('demo-w-quad', 'demo-c-math10', 'Quadratics problem set', 1, at(8), 45),
    task('demo-w-kin', 'demo-c-phys10', 'Kinematics recap quiz', 1, at(8), 20),
    task('demo-w-lab', 'demo-c-phys10', 'Lab report: pendulum timing', 2, at(9), 60),
    task('demo-w-read', 'demo-c-ara10', 'Reading summary: lesson 5', 3, at(8), 30),
    task('demo-w-circ', 'demo-c-phys11', 'Circuits practical write-up', 3, at(8), 50),
    task('demo-w-essay', 'demo-c-eng10', 'Persuasive essay: first draft', 4, at(20), 75),
    task('demo-w-forces', 'demo-c-phys10', 'Forces worksheet 3', 5, at(8), 30),
    task('demo-w-period', 'demo-c-chem10', 'Periodic table quiz prep', 6, at(8), 40),
    task('demo-w-unit4', 'demo-c-math10', 'Unit 4 test revision', 7, at(8), 90),
    task('demo-w-proof', 'demo-c-math10', 'Extension: proof challenge', 9, at(8), 40, [aisha, omar, hana]),
    task('demo-w-poem', 'demo-c-eng10', 'Poetry annotations', 10, at(8), 35),
    task('demo-w-ohm', 'demo-c-phys11', 'Ohm’s law test prep', 8, at(8), 60),
  ];

  const hold = (id: string, label: string, date: string, start: number, end: number, weekly = false): Hold => ({
    id,
    label,
    date,
    start,
    end,
    weekly,
  });
  const history = (n: number, ids: string[]) =>
    ids.map((id, i) => ({ id, date: d(-(n - i)), earned: true }));

  function journal(p: {
    start?: number;
    end?: number;
    focus?: number;
    share?: boolean;
    race?: boolean;
    place?: string;
    holds?: Hold[];
    personal?: Work[];
    finishes?: Journal['finishes'];
    progress?: Record<string, number>;
    signal?: Signal;
  }): Journal {
    const j = newJournal();
    j.prefs = {
      start: p.start ?? at(15, 30),
      end: p.end ?? at(21),
      focus: p.focus ?? 30,
      place: p.place ?? '',
      share: p.share ?? true,
      race: p.race ?? false,
    };
    j.holds = p.holds ?? [];
    j.personal = p.personal ?? [];
    j.finishes = p.finishes ?? [];
    j.progress = p.progress ?? {};
    if (p.signal) {
      j.signal = p.signal;
      j.signalDate = today;
    }
    return j;
  }

  const tue = nextWeekday(today, 2),
    thu = nextWeekday(today, 4),
    sat = nextWeekday(today, 6),
    mon = nextWeekday(today, 1),
    wed = nextWeekday(today, 3);
  // Assignments a student already handed in, a day or two ago, so progress bars show real movement.
  const done = (...ids: string[]) => ids.map((id, i) => ({ id, date: d(-1 - (i % 2)), earned: true }));

  const journals: Record<string, Journal> = {
    [aisha]: {
      ...journal({
        focus: 30,
        race: true,
        place: 'Desk in my room',
        holds: [
          hold('demo-h-a1', 'Football practice', tue, at(17), at(18, 30), true),
          hold('demo-h-a2', 'Football practice', thu, at(17), at(18, 30), true),
          hold('demo-h-a3', 'Swimming', sat, at(16), at(17), true),
          hold('demo-h-a4', 'Family dinner out', today, at(19), at(20, 30)),
        ],
        personal: [
          { id: 'demo-p-a1', title: 'Pack kit for Saturday’s match', due: d(2), by: at(21), minutes: 15, url: '', subject: 'Personal' },
          { id: 'demo-p-a2', title: 'Read 20 pages of my novel', due: d(3), by: at(21), minutes: 30, url: '', subject: 'Personal' },
        ],
        finishes: [
          ...history(5, ['demo-past-a1', 'demo-past-a2', 'demo-past-a3', 'demo-past-a4', 'demo-past-a5']),
          { id: 'demo-w-kin', date: today, earned: true },
        ],
        progress: { 'demo-w-lab': 20, 'demo-w-essay': 25 },
        signal: 'okay',
      }),
      discovery: {
        interests: { topics: ['science', 'mun'], goal: 'Speak up more in class', grade: 10 },
        history: [],
      },
    },
    [omar]: journal({
      race: true,
      holds: [hold('demo-h-o1', 'Basketball club', mon, at(16), at(17, 30), true)],
      finishes: [...history(3, ['demo-past-o1', 'demo-past-o2', 'demo-past-o3']), ...done('demo-w-kin', 'demo-w-read')],
      progress: { 'demo-w-quad': 30 },
      signal: 'okay',
    }),
    [sara]: journal({
      race: true,
      focus: 40,
      holds: [hold('demo-h-s1', 'Art class', wed, at(16), at(18), true)],
      finishes: [
        ...history(4, ['demo-past-s1', 'demo-past-s2', 'demo-past-s3', 'demo-past-s4']),
        ...done('demo-w-kin', 'demo-w-quad', 'demo-w-read', 'demo-w-period'),
      ],
      signal: 'okay',
    }),
    [yusuf]: journal({
      start: at(17),
      end: at(20),
      holds: [
        hold('demo-h-y1', 'Cricket training', tue, at(17), at(19), true),
        hold('demo-h-y2', 'Cricket training', thu, at(17), at(19), true),
        hold('demo-h-y3', 'Tutoring', today, at(19), at(20)),
      ],
      signal: 'busy',
    }),
    [mariam]: journal({
      race: true,
      finishes: [
        ...history(2, ['demo-past-m1', 'demo-past-m2']),
        { id: 'demo-w-quad', date: today, earned: true },
        { id: 'demo-w-kin', date: today, earned: true },
        ...done('demo-w-read'),
      ],
      signal: 'okay',
    }),
    [rayan]: journal({ share: false, finishes: done('demo-w-kin') }),
    [noor]: journal({
      end: at(19, 30),
      holds: [hold('demo-h-n1', 'Volunteering', today, at(15, 30), at(18))],
      signal: 'support',
    }),
    [zayed]: journal({
      race: true,
      holds: [hold('demo-h-z1', 'Robotics club', wed, at(15, 30), at(17), true)],
      finishes: [...history(1, ['demo-past-z1']), ...done('demo-w-kin', 'demo-w-quad')],
    }),
    [hana]: journal({
      race: true,
      focus: 45,
      finishes: [
        ...history(6, ['demo-past-h1', 'demo-past-h2', 'demo-past-h3', 'demo-past-h4', 'demo-past-h5', 'demo-past-h6']),
        { id: 'demo-w-kin', date: today, earned: true },
        ...done('demo-w-quad', 'demo-w-read', 'demo-w-lab', 'demo-w-forces'),
      ],
      progress: { 'demo-w-proof': 15 },
      signal: 'okay',
    }),
    [adam]: journal({
      holds: [hold('demo-h-ad1', 'Football practice', tue, at(17), at(18, 30), true)],
      finishes: done('demo-w-kin'),
    }),
    [leila]: journal({
      share: false,
      race: true,
      finishes: [...history(2, ['demo-past-l1', 'demo-past-l2']), ...done('demo-w-kin', 'demo-w-quad', 'demo-w-read')],
      signal: 'okay',
    }),
    [karim]: journal({ signal: 'busy', progress: { 'demo-w-essay': 40 } }),
  };
  for (const [i, id] of grade11.entries())
    journals[id] = journal({ race: i === 0, finishes: i % 2 ? [] : done('demo-w-circ'), signal: i === 1 ? 'okay' : undefined });

  const postings: Posting[] = [
    {
      id: 'school-demo-mun',
      title: 'Model UN club trials',
      topic: 'mun',
      details: 'Two-minute speech on any topic. New speakers welcome.',
      place: 'Hall B',
      url: '',
      course: null,
      date: d(6),
      start: at(15, 30),
      end: at(17),
      deadline: d(4),
      seats: 20,
      closed: false,
      entries: [omar, sara, leila],
    },
    {
      id: 'school-demo-olympiad',
      title: 'Physics Olympiad practice round',
      topic: 'science',
      details: 'A practice paper with past Olympiad questions, then a short debrief.',
      place: 'Science lab 2',
      url: '',
      course: 'demo-c-phys10',
      date: d(8),
      start: at(15, 30),
      end: at(17),
      deadline: d(5),
      seats: 10,
      closed: false,
      entries: [hana, zayed],
    },
    {
      id: 'school-demo-hoops',
      title: 'Inter-house basketball',
      topic: 'basketball',
      details: 'Sign up as a player or a scorer. Matches after school.',
      place: 'Sports hall',
      url: '',
      course: null,
      date: d(10),
      start: at(15, 30),
      end: at(17, 30),
      deadline: d(7),
      seats: null,
      closed: false,
      entries: [omar, adam, yusuf],
    },
  ];

  return {
    students,
    teachers,
    courses,
    rooms: [
      { id: 'demo-r-laba', course: 'demo-c-phys10', name: 'Lab group A', members: [aisha, omar, sara, hana, adam] },
      { id: 'demo-r-prep', course: 'demo-c-phys10', name: 'Exam prep', members: [yusuf, noor, karim, rayan] },
      { id: 'demo-r-ext', course: 'demo-c-math10', name: 'Extension set', members: [aisha, omar, hana] },
    ],
    journals,
    reviews: [{ student: karim, date: d(-2), admin: 'admin' }],
    postings,
    work,
    selected: { student: aisha, teacher: 'demo-t-haddad' },
  };
}
