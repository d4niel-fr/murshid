import { createHash, timingSafeEqual } from 'node:crypto';
import { readBounded } from '../judges-ai/input.ts';
import { tidyEvents, validHandle, type CalendarData } from './calendar.ts';
import { ask } from './ask.ts';

type Env = Record<string, string | undefined>;
type AuthResult = {
  user?: { id: string; app_metadata?: { murshid_planner?: boolean } };
  access_token: string;
  refresh_token: string;
};
const pairPattern = /^[A-Za-z0-9._-]{40,3300}~[A-Za-z0-9._-]{8,300}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// No application secret, signup address, Supabase token or credential appears
// in the browser response. Only the same-origin proxy accepts the session header.
export async function handle(req: Request, env: Env, send: typeof fetch = fetch) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
  const fail = (status: number, error: string) => json({ error }, status);
  if (req.method !== 'POST') return fail(405, 'method');
  const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.get('authorization') || '')?.[1];
  const hash = env.MURSHID_PLANNER_SHA256;
  if (
    !token ||
    !hash ||
    !/^[a-f0-9]{64}$/.test(hash) ||
    !timingSafeEqual(
      createHash('sha256').update(token).digest(),
      Uint8Array.from(hash.match(/../g)!, (s) => parseInt(s, 16)),
    )
  )
    return fail(401, 'locked');
  const bucket = req.headers.get('x-client-bucket') || '';
  if (!/^[a-f0-9]{32}$/.test(bucket) || req.headers.get('content-type') !== 'application/json')
    return fail(400, 'input');
  const bytes = await readBounded(req, 65536);
  if (!bytes) return fail(413, 'size');
  let q;
  try {
    q = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return fail(400, 'input');
  }
  const op = q?.action;
  if (
    !['register', 'login', 'read', 'save', 'ask', 'logout'].includes(op) ||
    bytes.byteLength > (op === 'save' ? 65536 : 4096)
  )
    return fail(400, 'input');
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: admin } = env;
  if (!url || !admin || !anon) return fail(503, 'configuration');
  const call = (path: string, method: string, body: unknown, auth: string, asAdmin = false) =>
    send(url + path, {
      method,
      headers: {
        apikey: asAdmin ? admin : anon,
        Authorization: 'Bearer ' + auth,
        'Content-Type': 'application/json',
        ...(method === 'PATCH' ? { Prefer: 'return=representation' } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: 'error',
      signal: AbortSignal.timeout(4800),
    });
  const service = (path: string, method = 'GET', body?: unknown) => call(path, method, body, admin, true);
  async function checked(r: Response) {
    if (!r.ok) throw Error('upstream');
    return await r.json();
  }
  async function reserve(operation: string) {
    const isModel = operation === 'model';
    const path = '/rest/v1/rpc/' + (isModel ? 'reserve_judges_ai' : 'reserve_planner');
    const v = await checked(
      await service(path, 'POST', { client_bucket: bucket, ...(!isModel && { operation }) }),
    );
    return v === true;
  }
  const accountPath = '/rest/v1/planner_accounts';
  const publicFields = 'handle,revision,events';
  function session(pair: AuthResult) {
    const serial = pair.access_token + '~' + pair.refresh_token;
    if (!pairPattern.test(serial)) throw Error('session');
    headers.set('X-Planner-Session', serial);
  }
  try {
    if (op === 'register' || op === 'login') {
      const { handle, password } = q;
      if (
        !validHandle(handle) ||
        typeof password !== 'string' ||
        password.length < 10 ||
        !password.trim() ||
        new TextEncoder().encode(password).length > 72
      )
        return fail(400, 'credentials');
      if (!(await reserve(op))) return fail(429, 'limit');
      // Users choose a handle, never someone else's email address. Generate a
      // random non-deliverable Auth identifier, never a human's verified address.
      const rows = await checked(await service(accountPath + '?select=mailbox&handle=eq.' + handle));
      if (!Array.isArray(rows)) throw Error('account');
      if (op === 'register' && rows.length) return fail(409, 'taken');
      if (op === 'login' && !rows.length) return fail(401, 'credentials');
      const mailbox = op === 'register' ? crypto.randomUUID() : rows[0].mailbox;
      if (!uuid.test(mailbox)) throw Error('schema');
      const email = mailbox + '@id.murshid.invalid';
      if (op === 'register') {
        const created = await service('/auth/v1/admin/users', 'POST', {
          email,
          password,
          email_confirm: true,
          app_metadata: { murshid_planner: true },
        });
        if (created.status === 422) return fail(400, 'password');
        const { id } = await checked(created);
        if (!uuid.test(id)) throw Error('create');
        const inserted = await service(accountPath, 'POST', { owner: id, handle, mailbox });
        if (!inserted.ok) {
          // Roll back only this request’s just-created orphan on a username race.
          if (inserted.status === 409) {
            await service('/auth/v1/admin/users/' + id, 'DELETE');
            return fail(409, 'taken');
          }
          throw Error('insert');
        }
      }
      const result = await call('/auth/v1/token?grant_type=password', 'POST', { email, password }, anon);
      if (result.status === 429) return fail(429, 'limit');
      if ([400, 401, 422].includes(result.status)) return fail(401, 'credentials');
      const pair: AuthResult = await checked(result);
      if (pair.user?.app_metadata?.murshid_planner !== true) return fail(401, 'credentials');
      const [snapshot] = await checked(
        await call(accountPath + '?select=' + publicFields, 'GET', undefined, pair.access_token),
      );
      if (snapshot?.handle !== handle) throw Error('identity');
      session(pair);
      return json(snapshot);
    }
    const serial = req.headers.get('x-planner-session') || '';
    if (!pairPattern.test(serial)) return fail(401, 'signed_out');
    let [access, refresh] = serial.split('~');
    if (op !== 'logout' && !(await reserve(op === 'save' ? 'save' : 'read'))) return fail(429, 'limit');
    let auth = await call('/auth/v1/user', 'GET', undefined, access);
    if ([401, 403].includes(auth.status)) {
      const renewed = await call(
        '/auth/v1/token?grant_type=refresh_token',
        'POST',
        { refresh_token: refresh },
        anon,
      );
      if (renewed.status === 429) return fail(429, 'limit');
      if (renewed.status >= 400 && renewed.status < 500) return fail(401, 'signed_out');
      const next: AuthResult = await checked(renewed);
      if (op !== 'logout') session(next);
      access = next.access_token;
      auth = await call('/auth/v1/user', 'GET', undefined, access);
    }
    if ([401, 403].includes(auth.status)) return fail(401, 'signed_out');
    const user = await checked(auth);
    if (!uuid.test(user?.id) || user?.app_metadata?.murshid_planner !== true)
      return fail(401, 'signed_out');
    if (op === 'logout') {
      const out = await call('/auth/v1/logout?scope=local', 'POST', undefined, access);
      if (!out.ok && out.status !== 401) throw Error('logout');
      return json({ ok: true });
    }
    // Read under RLS using the verified user's access token. No role or user
    // identifier in the browser body can choose the affected row.
    const path = accountPath + '?select=' + publicFields + '&owner=eq.' + user.id;
    const [snapshot]: CalendarData[] = await checked(await call(path, 'GET', undefined, access));
    if (!snapshot) return fail(401, 'signed_out');
    if (op === 'read') return json(snapshot);
    if (q.handle !== snapshot.handle) return fail(403, 'changed');
    if (q.revision !== snapshot.revision) return fail(409, 'stale');
    if (op === 'save') {
      const events = tidyEvents(q.events);
      if (!events) return fail(400, 'events');
      const rows = await checked(
        await service(path + '&revision=eq.' + snapshot.revision, 'PATCH', {
          revision: snapshot.revision + 1,
          events,
        }),
      );
      return rows.length === 1 ? json(rows[0]) : fail(409, 'stale');
    }
    const generated = await ask(q, snapshot.events, env.OPENAI_API_KEY || '', send, () => reserve('model'));
    if ('error' in generated && generated.status) return fail(generated.status, generated.error!);
    return json(generated);
  } catch {
    return fail(503, 'unavailable');
  }
}
