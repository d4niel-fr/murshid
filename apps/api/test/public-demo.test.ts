import { sign } from 'hono/jwt';
import { describe, expect, it } from 'vitest';
import { createSeededApp } from '../src/app';
import { NOW } from './helpers';

const SECRET = 'test-secret-for-signing';
const token = (sub: string, email: string) => sign({ sub, email, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }, SECRET, 'HS256');
const DEMO = { 'x-murshid-demo': '1' };

/** Production sign-in (jwt) with the public judge demo next to it. */
async function setup(publicDemo = true) {
  const built = await createSeededApp({ now: () => NOW, config: { authMode: 'jwt', jwtSecret: SECRET, platformAdmins: ['boss@murshid.ae'], publicDemo }, rateLimit: false });
  const req = async (method: string, path: string, headers: Record<string, string> = {}, body?: unknown) => {
    const res = await built.app.request(path, { method, headers: { ...headers, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
    const text = await res.text(); let parsed: any = null; try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
    return { status: res.status, body: parsed };
  };
  return { req, built };
}

describe('public judge demo next to real accounts', () => {
  it('opens the demo student, teacher and school admin with no sign-up', async () => {
    const { req } = await setup();
    expect((await req('GET', '/dashboard', { ...DEMO, 'x-dev-user': 'demo-ideal' })).status).toBe(200);
    const chat = await req('POST', '/chat', { ...DEMO, 'x-dev-user': 'demo-ideal' }, { message: 'Plan my week' });
    expect(chat.status).toBe(200);
    expect(chat.body.text).toMatch(/7-day plan/);
    expect((await req('GET', '/teacher/me', { ...DEMO, 'x-dev-role': 'teacher', 'x-dev-user-id': 't-thomas' })).body.classes.length).toBeGreaterThan(0);
    const sa = await req('GET', '/teacher/me', { ...DEMO, 'x-dev-role': 'admin' });
    expect(sa.body.role, JSON.stringify(sa.body)).toBe('school_admin');
    const accounts = await req('GET', '/auth/microsoft/accounts?org=demo-school&role=teacher', DEMO);
    expect(accounts.body.items.length).toBeGreaterThan(0);
  });

  it('without the demo header, demo identity headers are not accepted', async () => {
    const { req } = await setup();
    expect((await req('GET', '/dashboard', { 'x-dev-user': 'demo-ideal' })).status).toBe(401);
  });

  it('never opens a signed-up student, a real school, or Murshid admin', async () => {
    const { req } = await setup();
    const boss = async (m: string, p: string, b?: unknown) => req(m, p, { authorization: `Bearer ${await token('u-boss', 'boss@murshid.ae')}` }, b);
    const school = await boss('POST', '/platform/schools', { name: 'Real Academy', shortName: 'RA', adminName: 'Huda', adminEmail: 'huda@real.ae', seats: 20 });
    const admin = async (m: string, p: string, b?: unknown) => req(m, p, { authorization: `Bearer ${await token('u-huda', 'huda@real.ae')}` }, b);
    const t = await admin('POST', '/school/teachers', { name: 'Ms Rao', email: 'rao@real.ae', subject: 'science' });
    const kid = async (m: string, p: string, b?: unknown) => req(m, p, { authorization: `Bearer ${await token('u-kid', 'kid@example.com')}` }, b);
    const made = await kid('POST', '/account/setup', { role: 'student', name: 'Real Kid', grade: 9 });
    const realId = made.body.me.studentId as string;

    // a signed-up student
    expect((await req('GET', '/dashboard', { ...DEMO, 'x-dev-user': realId })).body.code).toBe('demo_fictional_only');
    expect((await req('GET', `/admin/students/${realId}`, { ...DEMO, 'x-dev-role': 'admin' })).body.code).toBe('demo_fictional_only');
    const list = await req('GET', '/admin/students', { ...DEMO, 'x-dev-role': 'admin' });
    expect(list.body.items.some((s: any) => s.id === realId)).toBe(false);
    // a real school's teacher, admin and sign-in page
    expect((await req('GET', '/teacher/me', { ...DEMO, 'x-dev-role': 'teacher', 'x-dev-user-id': t.body.id })).body.code).toBe('demo_fictional_only');
    expect((await req('GET', '/teacher/me', { ...DEMO, 'x-dev-role': 'admin', 'x-dev-school-id': school.body.id })).body.code).toBe('demo_fictional_only');
    expect((await req('GET', `/auth/microsoft/accounts?org=${school.body.id}`, DEMO)).body.code).toBe('demo_fictional_only');
    // Murshid's own admin
    expect((await req('GET', '/platform/schools', { ...DEMO, 'x-dev-role': 'admin' })).status).toBe(403);
  });

  it('PUBLIC_DEMO=off turns the demo off', async () => {
    const { req } = await setup(false);
    expect((await req('GET', '/dashboard', { ...DEMO, 'x-dev-user': 'demo-ideal' })).status).toBe(401);
  });
});
