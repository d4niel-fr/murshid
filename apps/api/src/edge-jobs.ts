import { createHmac } from 'node:crypto';
import { Durable, SupabaseBackend, type StateBackend } from './lib/durable';
import { safeEqual } from './lib/security';
import { dubaiDate } from './lib/time';
import { classroomUnit, demoUnit, notifyUnit, schoolsUnit } from './lib/units';
import { NotificationHub, notifyFromEnv } from './notify/hub';
import { dailyReminders } from './notify/reminders';
import { GraphConnector, graphFromEnv } from './schools/microsoft-graph';
import { SchoolStore } from './schools/store';
import { DemoStore } from './v1/store';

type Job = 'teams-sync' | 'daily-reminders';
type Env = Record<string, string | undefined>;

export async function runJob(job: Job, env: Env, backend: StateBackend, now: Date, graphFetch = fetch) {
  // Never seed the pilot store. Each invocation owns its mutable state, including failed transactions.
  const schools = new SchoolStore(false);
  if (job === 'teams-sync') {
    const db = new Durable(backend, [schoolsUnit(schools)]);
    await db.init();
    const config = graphFromEnv(env);
    const graph = config && new GraphConnector(config, graphFetch);
    return db.transaction(async () => {
      const connected = schools.orgs.filter(o => o.real && o.kind === 'school' && o.microsoft?.connected);
      if (!connected.length) return { ok: true, refreshed: 0, idle: 'no_connected_schools', configured: !!graph };
      if (!graph) return { ok: false, error: 'graph_not_configured' };
      for (const org of connected) {
        if (!org.microsoft?.tenantId) throw new Error('Missing tenant consent');
        org.microsoft.synced = await graph.sync(schools, org, dubaiDate(now));
        org.microsoft.lastSyncAt = now.toISOString();
      }
      return { ok: true, refreshed: connected.length };
    });
  }

  const students = new DemoStore({});
  const hub = new NotificationHub(notifyFromEnv(env), () => now);
  const db = new Durable(backend, [schoolsUnit(schools), classroomUnit(schools), demoUnit(students), notifyUnit(hub)]);
  // Wait for post-commit work before the Edge isolate can be suspended. Discard callbacks on a CAS retry.
  const sends: Array<() => Promise<void>> = [];
  hub.later = fn => { sends.push(fn); };
  await db.init();
  const result = await db.transaction(async () => {
    sends.length = 0;
    return dailyReminders(schools, students, hub, now);
  });
  for (const send of sends) await send();
  return { ...result, channels: hub.channels };
}

export async function handleJob(job: Job, req: Request, env: Env) {
  const reply = (status: number, data: unknown) =>
    Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
  if (req.method !== 'POST') return reply(405, { error: 'post_required' });
  // Never put a reusable secret in the pg_net queue. Bind each signature to one job and a short time window.
  const ts = req.headers.get('x-murshid-time') ?? '';
  const keyMaterial = env.MURSHID_CRON_SECRET;
  const validTime = /^\d{10}$/.test(ts) && Math.abs(Date.now() - Number(ts) * 1000) <= 90_000;
  const signature = keyMaterial && validTime
    ? createHmac('sha256', keyMaterial).update(job + ':' + ts).digest('hex') : null;
  if (!safeEqual(req.headers.get('x-murshid-signature'), signature))
    return reply(401, { error: 'cron_authorization_required' });
  const url = env.SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return reply(503, { error: 'storage_not_configured' });
  try {
    const result = await runJob(job, env, new SupabaseBackend(url, key), new Date());
    return reply(result.ok ? 200 : 503, result);
  } catch {
    return reply(502, { error: 'job_failed', job });
  }
}
