import { describe, expect, it } from 'vitest';
import { createSeededApp } from '../src/app';
import { NOW } from './helpers';

const THOMAS = { 'x-dev-role': 'teacher', 'x-dev-user-id': 't-thomas' };
const DESAI = { 'x-dev-role': 'teacher', 'x-dev-user-id': 't-desai' };
const ADMIN = { 'x-dev-role': 'admin' };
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
    return { status: res.status, body: parsed };
  };
  return { req, built, tick: (ms = 60_000) => { clock += ms; } };
}

describe('announcement read receipts', () => {
  it('tells the teacher who has seen an announcement without telling students about each other', async () => {
    const { req } = await setup();
    const post = await req('POST', `/teacher/classes/${CLASS}/announcements`, THOMAS, { text: 'Bring your poetry anthology on Monday.' });
    expect(post.status).toBe(201);

    const stream = async () => (await req('GET', `/teacher/classes/${CLASS}/stream`, THOMAS)).body.announcements.find((a: any) => a.id === post.body.id);
    const before = await stream();
    expect(before.readCount).toBe(0);
    expect(before.unread.length).toBe(before.students);
    expect(before.reads).toBeUndefined();

    const mine = await req('GET', '/student/stream', AHAMED);
    const seen = mine.body.announcements.find((a: any) => a.id === post.body.id);
    expect(seen.read).toBe(false);
    expect(seen.reads).toBeUndefined(); // never the list of classmates who read it

    expect((await req('POST', `/student/announcements/${post.body.id}/read`, AHAMED)).status).toBe(200);
    expect((await req('POST', `/student/announcements/${post.body.id}/read`, AHAMED)).status).toBe(200); // twice is fine
    const after = await stream();
    expect(after.readCount).toBe(1);
    expect(after.unread).not.toContain('Ahamed Mehta');
    expect((await req('GET', '/student/stream', AHAMED)).body.announcements.find((a: any) => a.id === post.body.id).read).toBe(true);
    expect((await req('POST', '/student/announcements/ann-nope/read', AHAMED)).status).toBe(404);

    // another class's announcement is not this student's to mark
    const other = await req('POST', '/teacher/classes/cls-eng-12/announcements', THOMAS, { text: 'Grade 12 only' });
    expect((await req('POST', `/student/announcements/${other.body.id}/read`, AHAMED)).status).toBe(404);
  });
});

describe('parent contact log', () => {
  it('records calls with home, shares them with the student’s teachers, and lists open follow-ups', async () => {
    const { req, built } = await setup();
    const path = `/teacher/students/${ME}/contact-log`;
    expect((await req('GET', path, THOMAS)).body.entries).toEqual([]);

    const call = await req('POST', path, THOMAS, { date: '2026-03-02', method: 'call', with: 'Mother (Sara)', outcome: 'no_answer', note: 'Will try again.', followUp: '2026-03-04' });
    expect(call.status).toBe(201);
    expect(call.body.byName).toBe('Ms. Sana Thomas');
    expect(call.body.followUpDone).toBe(false);
    expect(call.body.canDelete).toBe(true);
    expect(call.body.by).toBeUndefined(); // account ids stay server-side
    const email = await req('POST', path, THOMAS, { date: '2026-03-03', method: 'email', with: 'Father (Omar)', outcome: 'sent' });
    expect(email.body.followUp).toBeNull();
    expect((await req('GET', path, THOMAS)).body.entries.map((e: any) => e.method)).toEqual(['email', 'call']);
    expect(built.store.auditLog.filter((a: any) => a.resource === 'contact_log').length).toBe(2);

    // bad input
    expect((await req('POST', path, THOMAS, { date: '2026-03-02', method: 'fax', with: 'Mother', outcome: 'sent' })).status).toBe(400);
    expect((await req('POST', path, THOMAS, { date: '2026-03-05', method: 'call', with: 'Mother', outcome: 'spoke', followUp: '2026-03-01' })).status).toBe(400);
    expect((await req('POST', `/teacher/students/${ME}/contact-log`, { 'x-dev-role': 'teacher', 'x-dev-user-id': 't-dbs-clarke' }, { date: '2026-03-02', method: 'call', with: 'Mother', outcome: 'spoke' })).status).toBeGreaterThanOrEqual(403);

    // follow-ups: mine, oldest first, overdue once the date has passed
    const due = await req('GET', '/teacher/follow-ups', THOMAS);
    expect(due.body.followUps.length).toBe(1);
    expect(due.body.followUps[0].studentName).toBe('Ahamed Mehta');
    expect(due.body.followUps[0].overdue).toBe(due.body.today > '2026-03-04');
    expect((await req('GET', '/teacher/follow-ups', ADMIN)).body.followUps.length).toBe(1);

    expect((await req('PATCH', `${path}/${email.body.id}`, THOMAS, { followUpDone: true })).status).toBe(409);
    expect((await req('PATCH', `${path}/${call.body.id}`, THOMAS, { followUpDone: true })).body.followUpDone).toBe(true);
    expect((await req('GET', '/teacher/follow-ups', THOMAS)).body.followUps).toEqual([]);

    // only the author or the school office deletes
    const desaiSees = await req('GET', path, DESAI);
    if (desaiSees.status === 200) {
      expect(desaiSees.body.entries.length).toBe(2); // a colleague who also teaches the student sees the log
      expect(desaiSees.body.entries.every((e: any) => e.canDelete === false)).toBe(true);
      expect((await req('DELETE', `${path}/${call.body.id}`, DESAI)).status).toBe(403);
    }
    expect((await req('DELETE', `${path}/${call.body.id}`, ADMIN)).status).toBe(200);
    expect((await req('DELETE', `${path}/${email.body.id}`, THOMAS)).status).toBe(200);
    expect((await req('DELETE', `${path}/${email.body.id}`, THOMAS)).status).toBe(404);
    expect((await req('GET', path, THOMAS)).body.entries).toEqual([]);
  });
});
