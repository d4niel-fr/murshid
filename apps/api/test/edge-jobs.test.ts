import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { handleJob, runJob } from '../src/edge-jobs';
import { encode, MemoryBackend } from '../src/lib/durable';
import { schoolsUnit } from '../src/lib/units';
import { realRosterStudent } from '../src/schools/accounts';
import { SchoolStore } from '../src/schools/store';

const now = new Date('2026-12-20T13:00Z');
const env = { MURSHID_CRON_SECRET: 'test-only' };
function fixture() {
  const s = new SchoolStore(false);
  s.orgs.push({
    id: 's', name: 'Test', shortName: 'T', kind: 'school', real: true, parentOrgId: null,
    emirate: 'dubai', licence: null, joinCode: null,
    microsoft: { connected: true, tenantId: 'tenant', domain: 'example.test', connectedAt: null,
      connectedBy: null, lastSyncAt: null, synced: null },
  });
  return s;
}

describe('Edge jobs', () => {
  it('requires POST and a separate configured scheduler credential before storage access', async () => {
    const req = (method: string, job = '', secondsAgo = 0) => {
      const ts = String(Math.floor(Date.now() / 1000) - secondsAgo);
      const signature = createHmac('sha256', env.MURSHID_CRON_SECRET).update(job + ':' + ts).digest('hex');
      return new Request('https://example.test', { method, headers: {
        'x-murshid-time': ts, 'x-murshid-signature': signature,
      } });
    };
    for (const job of ['daily-reminders', 'teams-sync'] as const) {
      expect((await handleJob(job, req('GET'), env)).status).toBe(405);
      expect((await handleJob(job, req('POST'), {})).status).toBe(401);
      expect((await handleJob(job, req('POST', 'wrong'), env)).status).toBe(401);
      expect((await handleJob(job, req('POST', job, 120), env)).status).toBe(401);
      expect((await handleJob(job, req('POST', job), env)).status).toBe(503);
    }
  });

  it('is idle on an empty project and never seeds records', async () => {
    const db = new MemoryBackend();
    expect(await runJob('teams-sync', {}, db, now)).toMatchObject({ idle: 'no_connected_schools', refreshed: 0 });
    expect(await runJob('daily-reminders', {}, db, now)).toMatchObject({ reminders: 0, summaries: 0 });
    expect(await db.versions(['schools', 'notify', 'demo', 'classroom'])).toEqual({});
  });

  it('requires credentials for a connected school and saves a complete Graph refresh', async () => {
    const db = new MemoryBackend();
    await db.save('schools', encode(schoolsUnit(fixture()).dump()), 0);
    const graph = vi.fn(async (url: RequestInfo | URL) => Response.json(
      String(url).includes('/token') ? { access_token: 'mock' } : { value: [] }
    ));
    expect(await runJob('teams-sync', {}, db, now, graph)).toMatchObject({ ok: false, error: 'graph_not_configured' });
    expect(graph).not.toHaveBeenCalled();
    expect(await runJob('teams-sync', { MS_CLIENT_ID: 'test', MS_CLIENT_SECRET: 'mock' }, db, now, graph))
      .toEqual({ ok: true, refreshed: 1 });
    expect(graph).toHaveBeenCalledTimes(2);
    expect((await db.load(['schools'])).schools?.data).toMatchObject({ orgs: [{ microsoft: { lastSyncAt: now.toISOString() } }] });
  });

  it('persists one reminder only for the assigned recipient, including across cold starts', async () => {
    const db = new MemoryBackend();
    const s = fixture();
    for (const name of ['first', 'second']) s.roster.push(realRosterStudent(s, 's', { name, grade: 10, appId: name }));
    s.streams.push({ id: 'math', teamsClassId: 'math', name: 'Math', orgId: 's', subject: 'maths', teacherId: 't', setDays: [1], minutes: 30 });
    s.members.math = s.roster.map(r => r.id);
    for (const checked of [true, false]) s.posted.push({
      id: String(checked), subject: 'maths', posted: true, teacherId: 't', streamId: 'math', title: 'Work',
      dueDate: '2026-12-21', dueTime: '16:00', minutes: 30, setDate: '2026-12-12', instructions: null,
      source: 'teams', audienceChecked: checked, assignees: checked ? [s.roster[0]!.id] : null,
    });
    await db.save('schools', encode(schoolsUnit(s).dump()), 0);
    expect(await runJob('daily-reminders', {}, db, now)).toMatchObject({ reminders: 1 });
    expect(await runJob('daily-reminders', {}, db, now)).toMatchObject({ reminders: 0 });
    const data = (await db.load(['notify'])).notify?.data as { inbox: Record<string, unknown[]> };
    expect(Object.keys(data.inbox)).toEqual(['first']);
    expect(data.inbox.first).toHaveLength(1);
  });
});
