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

describe('school event access with signed identities', () => {
  const value = {
    course: 'classeast',
    title: 'School cup',
    details: 'Team competition',
    place: 'Gym',
    topic: 'basketball',
    date: '2026-12-20',
    deadline: '2026-12-19',
    start: 990,
    end: 1100,
    seats: 1,
    url: '',
  };
  const cmd = (command: unknown) => ({ kind: 'discover', command });
  it('uses server membership, checks every command, persists opt-in and keeps personal records out of both staff roles', async () => {
    const { req, restart } = await setup();
    expect((await req('studentwest', cmd({ op: 'publish', value }))).status).toBe(403);
    expect((await req('teacherwest', cmd({ op: 'publish', value }))).status).toBe(403);
    expect((await req('teachereast', cmd({ op: 'publish', value: { ...value, course: null } }))).status).toBe(
      403,
    );
    expect((await req('school_adminwest', cmd({ op: 'publish', value }))).status).toBe(403);
    const created = await req('teachereast', cmd({ op: 'publish', value }));
    expect(created.status).toBe(200);
    const id = (await created.json()).view.events[0].id;
    for (const role of ['teacherwest', 'studentwest', 'school_adminwest']) {
      expect(await (await req(role)).text()).not.toContain(id);
      expect((await req(role, cmd({ op: 'join', id, reserve: true }))).status).toBe(403);
      expect((await req(role, cmd({ op: 'close', id, closed: true }))).status).toBe(403);
    }
    const prefs = cmd({ op: 'interests', value: { topics: ['mun'], goal: 'Personal ambition' } });
    expect((await req('teachereast', prefs)).status).toBe(403);
    expect((await req('studenteast', prefs)).status).toBe(200);
    const item = {
      id: 'public-123',
      source: 'guide',
      route: 'organizer',
      topic: 'mun',
      title: 'Private choice',
      details: 'Outside',
      place: 'Dubai',
      url: 'https://hmundubai.org/',
    };
    expect((await req('studenteast', cmd({ op: 'track', status: 'applied', item }))).status).toBe(200);
    expect(
      (
        await req(
          'studenteast',
          cmd({ op: 'experience', id: item.id, attendedOn: '2026-12-17', note: 'A private note' }),
        )
      ).status,
    ).toBe(200);
    const view = (await (await req('studenteast')).json()).view;
    expect(view.events[0].entries).toBeUndefined();
    expect(view.events[0].seatsLeft).toBe(1);
    expect((await req('studenteast', cmd({ op: 'join', id, reserve: true, student: 'forged' }))).status).toBe(
      400,
    );
    const results = await Promise.all(
      [true, false].map((reserve) => req('studenteast', cmd({ op: 'join', id, reserve }))),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 403]);
    await restart();
    for (const role of ['teachereast', 'school_admineast']) {
      const r = await req(role);
      expect(r.headers.get('cache-control')).toContain('no-store');
      const body = await r.json();
      expect(body.view.events[0].entries).toEqual([view.actor.id]);
      expect(JSON.stringify(body)).not.toMatch(
        /Personal ambition|Private choice|private note|hmundubai|interests|journal|profile|holdId/,
      );
    }
    const reloaded = (await (await req('studenteast')).json()).view;
    expect(reloaded.events[0].joined).toBe(true);
    expect(reloaded.journal.discovery.history.map((r: { status: string }) => r.status)).toEqual([
      'joined',
      'attended',
    ]);
    expect((await req('studenteast', cmd({ op: 'close', id, closed: true }))).status).toBe(403);
    expect((await req('school_admineast', cmd({ op: 'close', id, closed: true }))).status).toBe(200);
    expect((await req('studenteast', cmd({ op: 'withdraw', id }))).status).toBe(200);
    expect((await (await req('teachereast')).json()).view.events[0].entries).toEqual([]);
    expect((await req('studenteast', cmd({ op: 'join', id, reserve: false }))).status).toBe(403);
  });
  it('validates capacity, date order, external links, invalid payloads, and distinguishes external registration from school attendance', async () => {
    const { req } = await setup();
    for (const bad of [
      { url: 'data:text/plain,abc' },
      { url: 'https://localhost/' },
      { seats: 0 },
      { start: 1800 },
      { date: '2026-02-31' },
      { details: '   ' },
      { entries: ['test'] },
    ]) {
      expect((await req('teachereast', cmd({ op: 'publish', value: { ...value, ...bad } }))).status).toBe(
        400,
      );
    }
    for (const bad of [{ url: 'https://www.hmundubai.org/' }, { deadline: '2026-12-21' }, { end: 970 }]) {
      expect((await req('teachereast', cmd({ op: 'publish', value: { ...value, ...bad } }))).status).toBe(
        403,
      );
    }
    const listing = await req(
      'school_admineast',
      cmd({
        op: 'publish',
        value: { ...value, course: null, seats: null, url: 'https://www.hmundubai.org/' },
      }),
    );
    const id = (await listing.json()).view.events[0].id;
    expect((await req('studenteast', cmd({ op: 'join', id, reserve: false }))).status).toBe(403);
    const item = (await (await req('studenteast')).json()).view.events[0];
    delete item.seatsLeft;
    delete item.joined;
    delete item.closed;
    const res = await req(
      'studenteast',
      cmd({ op: 'track', status: 'saved', item: { ...item, title: 'tampered' } }),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).view.journal.discovery.history[0].item.title).toBe(value.title);
    expect(await (await req('teachereast')).text()).not.toContain(id);
    expect((await (await req('school_admineast')).json()).view.events[0].entries).toEqual([]);
  });
});

it('applies private plans atomically with role, isolation and undo checks', async () => {
  const { req, restart } = await setup();
  const batch = 'b5653741-38f2-4f6b-a62e-a3daee8ba666';
  const task = { title: 'Private outline', minutes: 20, due: '2026-12-20', by: 1100 };
  const plan = { kind: 'plan', batch, tasks: [task, { ...task, title: 'Private slides' }] };
  const undo = { kind: 'undoPlan', batch };
  expect((await req('teachereast', plan)).status).toBe(403);
  expect((await req('school_admineast', plan)).status).toBe(403);
  expect((await req('studenteast', { ...plan, tasks: [task, { ...task, minutes: 0 }] })).status).toBe(400);
  expect((await req('studenteast', plan)).status).toBe(200);
  await restart();
  expect(await (await req('studenteast')).text()).toContain('Private slides');
  expect((await req('studenteast', plan)).status).toBe(403);
  expect(await (await req('teachereast')).text()).not.toContain('Private outline');
  expect((await req('studentwest', undo)).status).toBe(403);
  expect((await req('studenteast', undo)).status).toBe(200);
  expect(await (await req('studenteast')).text()).not.toContain('Private slides');
});

it('enforces a student-only, persistent, compare-and-swap boundary for day edits', async () => {
  const { req, restart } = await setup();
  const student = 'studenteast',
    date = '2026-12-18';
  const hold = { label: 'Private football', date, start: 1020, end: 1080, weekly: false };
  const before = (await (await req(student, { kind: 'hold', value: hold })).json()).view.journal.holds[0];
  const move = { kind: 'revise', before, value: { ...hold, start: 1050, end: 1110 } };
  const log = { kind: 'log', id: 'jobeast', from: 0, to: 17 };
  const shift = {
    kind: 'shift',
    id: 'jobeast',
    before: null,
    window: { date: '2026-12-19', from: 0, only: true },
  };
  const extra = { kind: 'extend', date, from: 1200, end: 1215 };
  for (const command of [move, log, shift, extra]) {
    for (const role of ['teachereast', 'school_admineast'])
      expect((await req(role, command)).status).toBe(403);
    expect((await req(student, command)).status).toBe(200);
    expect((await req(student, command)).status).toBe(403);
  }
  expect((await req('studentwest', log)).status).toBe(403);
  expect((await req(student, { ...log, to: 1.5 })).status).toBe(400);
  expect((await req(student, { ...shift, window: { ...shift.window, date: 'bad' } })).status).toBe(400);
  expect((await req(student, { ...move, value: { ...hold, recipients: ['x'] } })).status).toBe(400);
  await restart();
  const j = (await (await req(student)).json()).view.journal;
  expect(j.holds).toEqual([{ ...move.value, id: before.id }]);
  expect(j.progress.jobeast).toBe(17);
  expect(j.timing.jobeast).toEqual(shift.window);
  expect(j.tonight).toEqual({ date, end: 1215 });
  expect(j.prefs.end).toBe(1200);
  for (const role of ['teachereast', 'school_admineast', 'studentwest'])
    expect(await (await req(role)).text()).not.toMatch(/Private football|jobeast":17|"tonight"|"timing"/);
});

it('restores an attached study time only for its owner after cancellation', async () => {
  const { req, restart } = await setup();
  const student = 'studenteast';
  const value = { label: 'Sample piano lesson', date: '2026-12-19', start: 960, end: 1000, weekly: false };
  const before = (await (await req(student, { kind: 'hold', value })).json()).view.journal.holds[0];
  const link = { id: 'jobeast', date: value.date, only: false };
  const attach = {
    kind: 'shift',
    id: link.id,
    before: null,
    window: { date: value.date, from: value.end, only: false, afterId: before.id },
  };
  expect((await req(student, attach)).status).toBe(200);
  expect((await req(student, { kind: 'revise', before, value: null })).status).toBe(200);
  const restore = { kind: 'hold', value, restoreFor: [link] };
  expect((await req('teachereast', restore)).status).toBe(403);
  expect((await req(student, { ...restore, restoreFor: [{ ...link, from: 1000 }] })).status).toBe(400);
  expect((await req(student, restore)).status).toBe(200);
  expect((await req(student, restore)).status).toBe(403);
  await restart();
  const j = (await (await req(student)).json()).view.journal;
  expect(j.holds).toHaveLength(1);
  expect(j.holds[0].id).not.toBe(before.id);
  expect(j.timing.jobeast.afterId).toEqual(j.holds[0].id);
  expect(await (await req('teachereast')).text()).not.toContain('Sample piano lesson');
});
