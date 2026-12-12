import { sign } from 'hono/jwt';
import { describe, expect, it } from 'vitest';
import { createSeededApp } from '../src/app';
import { NOW } from './helpers';

const SECRET = 'test-secret-for-signing';
const token = (sub: string, email: string) =>
  sign({ sub, email, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }, SECRET, 'HS256');

async function setup() {
  const built = await createSeededApp({ now: () => NOW, config: { authMode: 'jwt', jwtSecret: SECRET, platformAdmins: ['boss@murshid.ae'] }, rateLimit: false });
  const as = async (sub: string, email: string) => {
    const tok = await token(sub, email);
    return async (method: string, path: string, body?: unknown) => {
      const res = await built.app.request(path, { method, headers: { authorization: `Bearer ${tok}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
      const text = await res.text();
      let parsed: any = null; try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
      return { status: res.status, body: parsed };
    };
  };
  /** A student who signed up on their own, and a parent linked with the child's code. */
  const family = async (grade: number, tag = 'a') => {
    const kid = await as(`u-kid-${tag}`, `kid-${tag}@example.com`);
    expect((await kid('POST', '/account/setup', { role: 'student', name: `Kid ${tag}`, grade })).status).toBe(201);
    const code = (await kid('POST', '/account/parent-code')).body.code;
    const mum = await as(`u-mum-${tag}`, `mum-${tag}@example.com`);
    await mum('POST', '/account/setup', { role: 'parent', name: `Mum ${tag}`, childCode: code });
    const id = (await kid('GET', '/account')).body.me.studentId as string;
    return { kid, mum, id };
  };
  return { built, as, family };
}

describe('parent approval for Grade 7 and below', () => {
  it('a Grade 7 student who signs up alone waits for a parent; only the account routes work', async () => {
    const { as } = await setup();
    const kid = await as('u-kid', 'kid@example.com');
    const made = await kid('POST', '/account/setup', { role: 'student', name: 'Adam', grade: 7 });
    expect(made.status).toBe(201);
    expect(made.body.needsParent).toBe(true);
    expect(made.body.guardian).toMatchObject({ required: true, status: 'pending', health: false });
    for (const path of ['/dashboard', '/academics', '/student/tasks', '/buddy', '/me/health']) {
      const r = await kid('GET', path);
      expect(r.status, path).toBe(403);
      expect(r.body.code, path).toBe('needs_guardian');
    }
    expect((await kid('POST', '/student/me/subjects', { name: 'Maths', teacher: 'Ms K', target: 80 })).body.code).toBe('needs_guardian');
    // still open: who am I, the parent code, my data, delete
    expect((await kid('GET', '/account')).status).toBe(200);
    expect((await kid('POST', '/account/parent-code')).body.code).toMatch(/^[A-Z2-9]{6}$/);
    expect((await kid('GET', '/account/export')).status).toBe(200);
  });

  it('linking alone is not a yes: the parent sees what Murshid keeps, approves, and the app opens; withdrawing pauses it', async () => {
    const { family } = await setup();
    const { kid, mum, id } = await family(6);
    expect((await kid('GET', '/dashboard')).body.code).toBe('needs_guardian');
    const seen = await mum('GET', '/account');
    expect(seen.body.consents).toEqual([expect.objectContaining({ id, grade: 6, required: true, status: 'pending' })]);
    expect(seen.body.whatWeKeep.length).toBeGreaterThan(0);

    const ok = await mum('POST', '/account/consent', { studentId: id, decision: 'approve' });
    expect(ok.status).toBe(200);
    expect(ok.body.consents[0]).toMatchObject({ status: 'granted', via: 'parent' });
    expect((await kid('GET', '/dashboard')).status).toBe(200);
    // the decision is in the student's audit trail, with the parent as the actor
    const audit = (await kid('GET', '/account/export')).body.audit as { actorRole: string; resource: string }[];
    expect(audit.some((e) => e.actorRole === 'guardian' && e.resource === 'guardian_consent')).toBe(true);

    const paused = await mum('POST', '/account/consent', { studentId: id, decision: 'withdraw' });
    expect(paused.body.consents[0]).toMatchObject({ status: 'withdrawn' });
    const blocked = await kid('GET', '/dashboard');
    expect(blocked.body).toMatchObject({ code: 'needs_guardian', details: { status: 'withdrawn' } });
  });

  it('only a linked parent can decide; students and other parents cannot', async () => {
    const { family, as } = await setup();
    const { kid, id } = await family(5);
    const other = await as('u-other', 'other@example.com');
    await other('POST', '/account/setup', { role: 'parent', name: 'Other' });
    expect((await other('POST', '/account/consent', { studentId: id, decision: 'approve' })).body.code).toBe('no_child');
    expect((await kid('POST', '/account/consent', { studentId: id, decision: 'approve' })).body.code).toBe('not_parent');
    expect((await kid('GET', '/dashboard')).body.code).toBe('needs_guardian');
    // unknown fields are refused
    expect((await other('POST', '/account/consent', { studentId: id, decision: 'approve', status: 'granted' })).status).toBe(400);
  });

  it('a school code counts only after the school admin confirms it holds parents\' agreement', async () => {
    const { as } = await setup();
    const boss = await as('u-boss', 'boss@murshid.ae');
    const school = await boss('POST', '/platform/schools', { name: 'Bright Future School', shortName: 'BFS', adminName: 'A', adminEmail: 'admin@bfs.ae' });
    const admin = await as('u-a', 'admin@bfs.ae');
    const kid = await as('u-kid', 'kid@example.com');
    await kid('POST', '/account/setup', { role: 'student', name: 'Lina', grade: 6, joinCode: school.body.joinCode });
    expect((await kid('GET', '/dashboard')).body.code).toBe('needs_guardian');
    // students cannot confirm for the school
    expect((await kid('POST', '/school/parental-consent', { onFile: true })).status).toBe(403);
    const confirmed = await admin('POST', '/school/parental-consent', { onFile: true });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.parentalConsent).toMatchObject({ confirmedAt: NOW.toISOString() });
    expect((await kid('GET', '/dashboard')).status).toBe(200);
    expect((await kid('GET', '/account')).body.guardian).toMatchObject({ status: 'granted', via: 'school' });
    // taken back: the student waits for a parent again
    await admin('POST', '/school/parental-consent', { onFile: false });
    expect((await kid('GET', '/dashboard')).body.code).toBe('needs_guardian');
  });

  it('a parent\'s withdrawal wins over the school', async () => {
    const { as } = await setup();
    const boss = await as('u-boss', 'boss@murshid.ae');
    const school = await boss('POST', '/platform/schools', { name: 'Bright Future School', shortName: 'BFS', adminName: 'A', adminEmail: 'admin@bfs.ae' });
    const admin = await as('u-a', 'admin@bfs.ae');
    await admin('POST', '/school/parental-consent', { onFile: true });
    const kid = await as('u-kid', 'kid@example.com');
    await kid('POST', '/account/setup', { role: 'student', name: 'Lina', grade: 7, joinCode: school.body.joinCode });
    expect((await kid('GET', '/dashboard')).status).toBe(200);
    const code = (await kid('POST', '/account/parent-code')).body.code;
    const mum = await as('u-mum', 'mum@example.com');
    await mum('POST', '/account/setup', { role: 'parent', name: 'Mum', childCode: code });
    const id = (await kid('GET', '/account')).body.me.studentId;
    await mum('POST', '/account/consent', { studentId: id, decision: 'withdraw' });
    expect((await kid('GET', '/dashboard')).body.code).toBe('needs_guardian');
  });

  it('Grade 8 and up open straight away', async () => {
    const { as } = await setup();
    for (const grade of [8, 9, 12]) {
      const kid = await as(`u-${grade}`, `k${grade}@example.com`);
      const made = await kid('POST', '/account/setup', { role: 'student', name: 'Sam', grade });
      expect(made.body.needsParent).toBe(false);
      expect(made.body.guardian).toMatchObject({ required: false, status: 'not_needed' });
      expect((await kid('GET', '/dashboard')).status).toBe(200);
    }
  });
});

describe('Health & fitness for Grade 8 and below', () => {
  it('stays off until a parent turns it on, and goes off again when they turn it off', async () => {
    const { family } = await setup();
    const { kid, mum, id } = await family(8);
    expect((await kid('GET', '/dashboard')).status).toBe(200);
    expect((await kid('GET', '/me/health')).body.code).toBe('health_needs_guardian');
    const on = await mum('POST', '/account/consent/health', { studentId: id, on: true });
    expect(on.status).toBe(200);
    expect(on.body.consents[0]).toMatchObject({ healthRequired: true, health: true });
    expect((await kid('GET', '/me/health')).status).toBe(200);
    await mum('POST', '/account/consent/health', { studentId: id, on: false });
    expect((await kid('GET', '/me/health')).body.code).toBe('health_needs_guardian');
  });

  it('for Grade 7 and below the account comes first, and withdrawing turns health off too', async () => {
    const { family } = await setup();
    const { kid, mum, id } = await family(7);
    expect((await mum('POST', '/account/consent/health', { studentId: id, on: true })).body.code).toBe('needs_guardian');
    await mum('POST', '/account/consent', { studentId: id, decision: 'approve' });
    expect((await kid('GET', '/me/health')).body.code).toBe('health_needs_guardian');
    await mum('POST', '/account/consent/health', { studentId: id, on: true });
    expect((await kid('GET', '/me/health')).status).toBe(200);
    await mum('POST', '/account/consent', { studentId: id, decision: 'withdraw' });
    await mum('POST', '/account/consent', { studentId: id, decision: 'approve' });
    expect((await kid('GET', '/me/health')).body.code).toBe('health_needs_guardian');
  });

  it('Grade 9 and up have it without asking', async () => {
    const { family } = await setup();
    const { kid, mum, id } = await family(9);
    expect((await kid('GET', '/me/health')).status).toBe(200);
    expect((await mum('POST', '/account/consent/health', { studentId: id, on: true })).body.code).toBe('not_needed');
  });
});

describe('the public demo is unchanged', () => {
  it('the fictional Grade 5 and Grade 7 students still open, health included', async () => {
    const built = await createSeededApp({ now: () => NOW, config: { authMode: 'dev', jwtSecret: '' } });
    for (const id of ['demo-g5', 'demo-g7']) {
      const d = await built.app.request('/dashboard', { headers: { 'x-dev-user': id } });
      expect(d.status, id).toBe(200);
      const h = await built.app.request('/me/health', { headers: { 'x-dev-user': id } });
      expect(h.status, id).toBe(200);
    }
  });
});
