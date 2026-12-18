import { sign } from 'hono/jwt';
import { describe, it, expect } from 'vitest';
import { createSeededApp } from '../src/app';
import { MemoryBackend } from '../src/lib/durable';
import { SchoolStore } from '../src/schools/store';
import { realRosterStudent } from '../src/schools/accounts';

const secret = 'workspace-signature-for-tests-only';
async function setup() {
  const backend = new MemoryBackend();
  const s = new SchoolStore(false);
  for (const id of ['east', 'west']) {
    s.orgs.push({
      id,
      real: true,
      name: id,
      shortName: id,
      kind: 'school',
      parentOrgId: null,
      emirate: 'dubai',
      licence: null,
      joinCode: null,
      microsoft: null,
    });
    const pupil = realRosterStudent(s, id, { name: 'Pupil ' + id, grade: 10, appId: 'app-' + id });
    s.roster.push(pupil);
    for (const role of ['student', 'teacher', 'school_admin'] as const) {
      const account = role + id;
      s.addAccount({
        orgId: id,
        role,
        authUserId: account,
        email: account + '@example.test',
        name: account,
        teacherId: role === 'teacher' ? account : undefined,
        studentIds: role === 'student' ? ['app-' + id] : [],
        via: 'email',
        createdAt: '2026-12-01',
      });
    }
    s.teachers.push({
      id: 'teacher' + id,
      orgId: id,
      portal: true,
      name: 'Teacher ' + id,
      email: id + '@example.test',
      subject: 'maths',
    });
    s.streams.push({
      id: 'class' + id,
      orgId: id,
      teacherId: 'teacher' + id,
      subject: 'maths',
      name: 'Maths ' + id,
      setDays: [1],
      minutes: 30,
      teamsClassId: id,
    });
    s.members['class' + id] = [pupil.id];
    s.posted.push({
      id: 'job' + id,
      subject: 'maths',
      posted: true,
      teacherId: 'teacher' + id,
      streamId: 'class' + id,
      title: 'Task ' + id,
      dueDate: '2026-12-21',
      dueTime: '16:00',
      minutes: 30,
      setDate: '2026-12-12',
      instructions: null,
      source: 'teams',
      audienceChecked: true,
    });
  }
  const base = {
    seed: false,
    now: () => new Date('2026-12-18T10:00Z'),
    config: { authMode: 'jwt' as const, jwtSecret: secret },
    rateLimit: false as const,
  };
  const boot = (schools: SchoolStore, storage = true) =>
    createSeededApp({ ...base, schools, stateBackend: storage ? backend : undefined });
  let built = await boot(s);
  async function req(sub: string, body?: unknown, path = '/workspace') {
    const token = await sign(
      {
        sub,
        aud: 'authenticated',
        role: 'authenticated',
        email: sub + '@example.test',
        exp: Math.floor(Date.now() / 1000) + 300,
      },
      secret,
      'HS256',
    );
    return built.app.request(path, {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: 'Bearer ' + token,
        'content-type': 'application/json',
        'x-dev-role': 'admin',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  return {
    s,
    req,
    app: built.app,
    restart: async (storage = true) => {
      built = await boot(new SchoolStore(false), storage);
    },
  };
}
describe('role and data boundaries', () => {
  it('hides private work, labels and times even when capacity is shared. Reopens persisted state.', async () => {
    const { req, restart } = await setup();
    const student = 'studenteast';
    const h = await req(student, {
      kind: 'hold',
      value: { date: '2026-12-18', label: 'Private trip', start: 990, end: 1171, weekly: false },
    });
    expect(h.status).toBe(200);
    expect(
      (
        await req(student, {
          kind: 'own',
          value: {
            title: 'Personal errand',
            subject: 'Private',
            due: '2026-12-20',
            by: 1000,
            minutes: 20,
            url: '',
          },
        })
      ).status,
    ).toBe(200);
    expect(await (await req('teachereast')).text()).toContain('"capacity":null');
    expect(
      (
        await req(student, {
          kind: 'settings',
          prefs: { start: 850, end: 1280, share: true, race: false, focus: 25, place: 'Private library' },
        })
      ).status,
    ).toBe(200);
    await restart();
    expect(await (await req(student)).text()).toContain('Private trip');
    for (const role of ['teachereast', 'school_admineast']) {
      const r = await req(role);
      expect(r.headers.get('cache-control')).toContain('no-store');
      const text = await r.text();
      expect(text).toContain('"capacity":[');
      expect(text).not.toMatch(/Private|Personal errand|west|1171|journal|prefs|holds|place|start":/);
    }
  });
  it('rejects unverified calls, role spoofing, other classes, private recipients and replayed XP', async () => {
    const { s, req, app, restart } = await setup();
    expect((await app.request('/workspace', { headers: { 'x-dev-role': 'admin' } })).status).toBe(401);
    expect((await req('unlinked')).status).toBe(403);
    expect(
      (
        await req('teachereast', {
          kind: 'room',
          course: 'classeast',
          name: 'Group',
          members: [s.roster[1]!.id],
        })
      ).status,
    ).toBe(403);
    expect(
      (await req('school_admineast', { kind: 'assign', course: 'classeast', teacher: 'teacherwest' })).status,
    ).toBe(403);
    expect((await req('studenteast', { kind: 'settings', role: 'admin' })).status).toBe(400);
    expect((await req('studenteast', { kind: 'complete', id: 'jobwest' })).status).toBe(403);
    const results = await Promise.all(
      [1, 2].map(() => req('studenteast', { kind: 'complete', id: 'jobeast' })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 403]);
    expect(await (await req('studenteast')).text()).toContain('"xp":10');
    expect((await req('teachereast', undefined, '/cron/teams')).status).toBe(401);
    await restart(false);
    expect((await req('studenteast')).status).toBe(503);
  });
});
describe('daily Teams refresh', () => {
  it('keeps going when one school fails and reports which ones did', async () => {
    const keep = { ...process.env };
    Object.assign(process.env, { MS_CLIENT_ID: 'id', MS_CLIENT_SECRET: 'secret', CRON_SECRET: 'cron-test' });
    const fetchBefore = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error('graph unreachable');
    }) as typeof fetch;
    try {
      const { s, app } = await setup();
      for (const o of s.orgs)
        o.microsoft = {
          connected: true,
          tenantId: 'tenant-' + o.id,
          domain: o.id + '.example',
          connectedAt: null,
          connectedBy: null,
          lastSyncAt: null,
          synced: null,
        };
      const r = await app.request('/cron/teams', { headers: { authorization: 'Bearer cron-test' } });
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ refreshed: 0, failed: ['east', 'west'] });
    } finally {
      globalThis.fetch = fetchBefore;
      process.env = keep;
    }
  });
});
