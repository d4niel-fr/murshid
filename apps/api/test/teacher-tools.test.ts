import { describe, expect, it } from 'vitest';
import { createSeededApp } from '../src/app';
import { gradeFor, resultOf } from '../src/schools/marks';
import { NOW } from './helpers';

const THOMAS = { 'x-dev-role': 'teacher', 'x-dev-user-id': 't-thomas' };
const DESAI = { 'x-dev-role': 'teacher', 'x-dev-user-id': 't-desai' };
const AHAMED = { 'x-dev-user': 'demo-ideal' };
const CLASS = 'cls-eng-11ab';
const ME = 'dss-ahamed-mehta';

async function setup() {
  let clock = NOW.getTime();
  const built = await createSeededApp({ now: () => new Date(clock), config: { authMode: 'dev', jwtSecret: '' } });
  const req = async (method: string, path: string, headers: Record<string, string> = {}, body?: unknown) => {
    const res = await built.app.request(path, { method, headers: { ...headers, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
    const text = await res.text();
    let parsed: any = null; try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
    return { status: res.status, body: parsed, type: res.headers.get('content-type') };
  };
  return { req, built, tick: (ms = 60_000) => { clock += ms; } };
}

describe('points reset', () => {
  it('starts the class or picked students from zero, keeps the history, and can be undone', async () => {
    const { req, tick } = await setup();
    const total = async () => (await req('GET', `/teacher/classes/${CLASS}/points`, THOMAS)).body;
    expect((await req('POST', `/teacher/classes/${CLASS}/points`, THOMAS, { studentIds: [ME], reason: 'helping', points: 3 })).status).toBe(201);
    tick();
    const before = await total();
    expect(before.classTotal).not.toBe(0);
    expect(before.students.find((s: any) => s.id === ME).total).toBeGreaterThan(0);

    // just one student
    const one = await req('POST', `/teacher/classes/${CLASS}/points/reset`, THOMAS, { studentIds: [ME], note: 'fresh start' });
    expect(one.status).toBe(201);
    const afterOne = await total();
    expect(afterOne.students.find((s: any) => s.id === ME).total).toBe(0);
    expect(afterOne.students.some((s: any) => s.id !== ME && s.total !== 0)).toBe(true);
    expect(afterOne.recent.find((x: any) => x.studentId === ME).counts).toBe(false);
    expect((await req('GET', '/student/points', AHAMED)).body.byClass.find((c: any) => c.id === CLASS).n).toBe(0);

    // new points after the reset count
    tick();
    await req('POST', `/teacher/classes/${CLASS}/points`, THOMAS, { studentIds: [ME], reason: 'effort', points: 2 });
    expect((await total()).students.find((s: any) => s.id === ME).total).toBe(2);

    // whole class
    tick();
    const all = await req('POST', `/teacher/classes/${CLASS}/points/reset`, THOMAS, {});
    expect(all.body.reset.studentIds).toBeNull();
    const zero = await total();
    expect(zero.classTotal).toBe(0);
    expect(zero.resets.length).toBe(2);
    expect(zero.resets[0].names).toBeNull();

    // only the class's teacher
    expect((await req('POST', `/teacher/classes/${CLASS}/points/reset`, DESAI, {})).status).toBe(403);
    expect((await req('DELETE', `/teacher/classes/${CLASS}/points/reset/${all.body.reset.id}`, DESAI)).status).toBe(403);
    // undo the class reset: back to the single-student state
    expect((await req('DELETE', `/teacher/classes/${CLASS}/points/reset/${all.body.reset.id}`, THOMAS)).status).toBe(200);
    expect((await total()).students.find((s: any) => s.id === ME).total).toBe(2);
    expect((await req('DELETE', `/teacher/classes/${CLASS}/points/reset/nope`, THOMAS)).status).toBe(404);
    expect((await req('POST', `/teacher/classes/${CLASS}/points/reset`, THOMAS, { studentIds: ['not-here'] })).status).toBe(400);
  });
});

describe('student contacts', () => {
  it('shows a class’s student and parent details to its teacher only, and saves corrections', async () => {
    const { req, built } = await setup();
    const list = await req('GET', `/teacher/classes/${CLASS}/contacts`, THOMAS);
    expect(list.status).toBe(200);
    const me = list.body.students.find((s: any) => s.studentId === ME);
    expect(me.email).toMatch(/@/);
    expect(me.guardians.length).toBeGreaterThan(0);
    expect(me.guardians.every((g: any) => g.email.endsWith('.example'))).toBe(true);
    expect(me.guardians.filter((g: any) => g.primary).length).toBe(1);

    expect((await req('GET', `/teacher/classes/${CLASS}/contacts`, DESAI)).status).toBe(403);
    expect((await req('GET', `/teacher/students/${ME}/contact`, { 'x-dev-role': 'teacher', 'x-dev-user-id': 't-dbs-clarke' })).status).toBeGreaterThanOrEqual(403);

    const put = await req('PUT', `/teacher/students/${ME}/contact`, THOMAS, {
      email: 'ahamed@school.example', phone: '+971 50 555 0101', language: 'ar', notes: 'Prefers WhatsApp',
      guardians: [{ name: 'Sara Mehta', relation: 'mother', email: 'sara@family.example', phone: '+971 50 555 0102', primary: false }, { name: 'Omar Mehta', relation: 'father', email: '', phone: '+971 50 555 0103', primary: true }],
    });
    expect(put.status).toBe(200);
    expect(put.body.guardians.find((g: any) => g.primary).name).toBe('Omar Mehta');
    expect((await req('GET', `/teacher/students/${ME}/contact`, THOMAS)).body.notes).toBe('Prefers WhatsApp');
    expect(built.store.auditLog.some((a: any) => a.resource === 'contact')).toBe(true);
    expect((await req('PUT', `/teacher/students/${ME}/contact`, THOMAS, { email: 'not-an-email', phone: '', guardians: [] })).status).toBe(400);

    const csv = await req('GET', `/teacher/classes/${CLASS}/contacts?format=csv`, THOMAS);
    expect(csv.type).toMatch(/text\/csv/);
    expect(String(csv.body)).toContain('Sara Mehta');
  });
});

describe('marks book', () => {
  it('weights columns by their maximum and grades on the chosen scale', () => {
    const scheme = { columns: [{ id: 'a', label: 'A', max: 20, weight: 25, kind: 'test' as const, group: '' }, { id: 'b', label: 'B', max: 80, weight: 75, kind: 'exam' as const, group: '' }], assignments: { include: false, weight: 0 } };
    expect(resultOf(scheme, (c) => (c.id === 'a' ? 20 : 40), null)).toBe(62.5);
    expect(resultOf(scheme, (c) => (c.id === 'a' ? 10 : 'AB'), null)).toBe(50); // absent columns don't count
    expect(resultOf(scheme, () => null, null)).toBeNull();
    expect(resultOf({ ...scheme, assignments: { include: true, weight: 100 } }, () => null, 80)).toBe(80);
    expect(gradeFor(92, 'cbse')).toBe('A1');
    expect(gradeFor(32, 'cbse')).toBe('E');
    expect(gradeFor(75, 'ib')).toBe('6');
    expect(gradeFor(85, 'gcse')).toBe('8');
    expect(gradeFor(88, 'letter')).toBe('B+');
  });

  it('starts demo classes on CBSE, lets the teacher reshape the columns, type marks, and share with students', async () => {
    const { req } = await setup();
    const book = await req('GET', `/teacher/classes/${CLASS}/marks`, THOMAS);
    expect(book.status).toBe(200);
    expect(book.body.scheme.curriculum).toBe('cbse');
    expect(book.body.scheme.columns.map((c: any) => c.label)).toEqual(['Monthly Test 1', 'Monthly Test 2', 'PT 1', 'Half Yearly', 'Monthly Test 3', 'PT 2', 'Annual Exam']);
    const mine = book.body.students.find((s: any) => s.id === ME);
    expect(mine.values.mt1).not.toBeNull();
    expect(mine.values['half-yearly']).toBeNull();
    expect(book.body.presets.map((p: any) => p.id)).toContain('ib');

    // custom columns: keep PT 1, add a project, drop the rest
    const cols = [book.body.scheme.columns.find((c: any) => c.id === 'pt1'), { id: 'project', label: 'Science project', max: 10, weight: 20, kind: 'project', group: 'Term 1' }];
    const set = await req('PUT', `/teacher/classes/${CLASS}/marks/scheme`, THOMAS, { curriculum: 'custom', scale: 'percent', columns: cols, assignments: { include: true, weight: 10 }, shared: true });
    expect(set.status).toBe(200);
    expect(set.body.scheme.columns.length).toBe(2);
    const pt1 = set.body.students.find((s: any) => s.id === ME).values.pt1;
    expect(typeof pt1 === 'number' || pt1 === 'AB').toBe(true); // demo marks for a kept column stay

    const saved = await req('PUT', `/teacher/classes/${CLASS}/marks`, THOMAS, { cells: [{ studentId: ME, columnId: 'project', value: 9 }, { studentId: ME, columnId: 'pt1', value: 'AB' }] });
    expect(saved.status).toBe(200);
    const row = saved.body.students.find((s: any) => s.id === ME);
    expect(row.values.project).toBe(9);
    expect(row.values.pt1).toBe('AB');
    expect(row.result).not.toBeNull();
    expect(row.grade).toMatch(/%$/);

    expect((await req('PUT', `/teacher/classes/${CLASS}/marks`, THOMAS, { cells: [{ studentId: ME, columnId: 'project', value: 11 }] })).status).toBe(400);
    expect((await req('PUT', `/teacher/classes/${CLASS}/marks`, THOMAS, { cells: [{ studentId: ME, columnId: 'nope', value: 1 }] })).status).toBe(400);
    expect((await req('PUT', `/teacher/classes/${CLASS}/marks`, DESAI, { cells: [{ studentId: ME, columnId: 'project', value: 1 }] })).status).toBe(403);
    expect((await req('PUT', `/teacher/classes/${CLASS}/marks/scheme`, THOMAS, { curriculum: 'custom', scale: 'percent', columns: [cols[1], cols[1]] })).status).toBe(400);

    const student = await req('GET', '/student/marks', AHAMED);
    expect(student.status).toBe(200);
    const eng = student.body.classes.find((c: any) => c.id === CLASS);
    expect(eng.values.project).toBe(9);
    // what the student needs to work out a target: weights, the assignments share and the grade bands
    expect(eng.columns.find((c: any) => c.id === 'project').weight).toBe(20);
    expect(eng.assignments.include).toBe(true);
    expect(eng.assignments.weight).toBe(10);
    expect(eng.bands).toEqual([]); // percent scale has no bands
    const other = student.body.classes.find((c: any) => c.id !== CLASS && c.scale === 'cbse');
    if (other) expect(other.bands[0]).toEqual([91, 'A1']);

    // hide from students
    await req('PUT', `/teacher/classes/${CLASS}/marks/scheme`, THOMAS, { curriculum: 'custom', scale: 'percent', columns: cols, shared: false });
    expect((await req('GET', '/student/marks', AHAMED)).body.classes.find((c: any) => c.id === CLASS)).toBeUndefined();

    const csv = await req('GET', `/teacher/classes/${CLASS}/marks?format=csv`, THOMAS);
    expect(String(csv.body)).toContain('Science project (/10)');
  });
});
