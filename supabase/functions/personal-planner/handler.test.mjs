import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { proxy } from '../../../scripts/judges/account.mjs';
import { handle } from './handler.ts';
import { ask } from './ask.ts';

const site = 'https://murshid-judges.vercel.app';
const token = 'k'.repeat(43);
const env = {
  MURSHID_PLANNER_TOKEN: token,
  MURSHID_PLANNER_SHA256: createHash('sha256').update(token).digest('hex'),
  SUPABASE_URL: 'https://account.test',
  SUPABASE_SERVICE_ROLE_KEY: 'server-database',
  SUPABASE_ANON_KEY: 'public-key',
  OPENAI_API_KEY: 'server-model',
};
const user = { id: randomUUID(), app_metadata: { murshid_planner: true } };
const auth = { user, access_token: 'a'.repeat(64), refresh_token: 'b'.repeat(24) };
const cookie = '__Host-murshid-plan=' + auth.access_token + '~' + auth.refresh_token;
const handleName = 'example_09';
const mailbox = randomUUID();
const credentials = { handle: handleName, password: 'test password here' };
const event = {
  id: randomUUID(),
  date: '2027-01-03',
  title: 'Private practice',
  start: 550,
  end: 600,
  study: false,
};
const snapshot = { handle: handleName, revision: 0, events: [event] };
const message = {
  action: 'ask',
  handle: handleName,
  revision: 0,
  message: 'What about tomorrow?',
  ar: false,
};
const intent = { kind: 'add', title: 'Tea', date: '2027-01-03', start: '17:00', end: '18:00', minutes: 60 };
const modelReply = (text = 'Review your time.') =>
  Response.json({
    status: 'completed',
    output: [
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ ...intent, text }) }] },
    ],
  });

// Walk the actual server boundary with in-memory Auth, RPC, model and database
// responses. No account is created and these tests never contact a provider.
async function exercise(body, config = {}) {
  const calls = [];
  const send = async (url, init) => {
    const { pathname: path, search } = new URL(url);
    const payload = init.body && JSON.parse(init.body);
    calls.push({ path, search, method: init.method, auth: init.headers.Authorization, payload });
    if (path.endsWith('/reserve_planner')) return Response.json(config.room !== false);
    if (path.endsWith('/reserve_judges_ai')) return Response.json(config.budget !== false);
    if (path === '/auth/v1/user') {
      if (config.expired && init.headers.Authorization === 'Bearer ' + auth.access_token)
        return Response.json({}, { status: 401 });
      return Response.json(config.person ?? user);
    }
    if (path === '/auth/v1/admin/users') return Response.json(user);
    if (path.startsWith('/auth/v1/admin/users/')) return Response.json({});
    if (path === '/auth/v1/token') {
      if (search.includes('refresh_token')) {
        if (config.signedOut) return Response.json({}, { status: 400 });
        return Response.json({ ...auth, access_token: 'c'.repeat(64), refresh_token: 'd'.repeat(24) });
      }
      return Response.json(auth);
    }
    if (path === '/auth/v1/logout') return new Response(null, { status: 204 });
    if (path === '/rest/v1/planner_accounts') {
      if (init.method === 'POST') return new Response(null, { status: config.race ? 409 : 201 });
      if (init.method === 'PATCH') return Response.json(config.stale ? [] : [{ ...snapshot, ...payload }]);
      if (search.includes('select=mailbox')) return Response.json(config.absent ? [] : [{ mailbox }]);
      return Response.json([config.snapshot ?? snapshot]);
    }
    if (path === '/v1/responses') return config.model ? config.model() : modelReply();
    throw Error('Unexpected fixture request');
  };
  const r = new Request(site + '/api/account', {
    method: 'POST',
    headers: {
      origin: config.origin ?? site,
      'content-type': 'application/json',
      cookie: config.cookie ?? cookie,
      'x-vercel-forwarded-for': '203.0.113.10',
    },
    body: JSON.stringify(body),
  });
  const res = await proxy(r, env, (url, init) => handle(new Request(url, init), config.edge ?? env, send));
  assert.match(res.headers.get('cache-control'), /no-store/);
  assert.equal(res.headers.get('x-planner-session'), null);
  const data = await res.json();
  for (const secret of [
    token,
    env.SUPABASE_SERVICE_ROLE_KEY,
    env.OPENAI_API_KEY,
    auth.access_token,
    auth.refresh_token,
    credentials.password,
    user.id,
    mailbox,
  ])
    assert.equal(JSON.stringify(data).includes(secret), false);
  return { status: res.status, data, calls, cookie: res.headers.get('set-cookie') };
}

test('A new account gets a clean calendar and only a secure same-site session', async () => {
  const result = await exercise(
    { action: 'register', ...credentials },
    { absent: true, cookie: '', snapshot: { ...snapshot, events: [] } },
  );
  assert.equal(result.status, 200);
  assert.deepEqual(result.data, { handle: handleName, revision: 0, events: [] });
  assert.equal(result.cookie, cookie + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=604800');
  const signup = result.calls.find((c) => c.path === '/auth/v1/admin/users');
  const account = result.calls.find((c) => c.path.endsWith('planner_accounts') && c.method === 'POST');
  assert.equal(signup.payload.email, account.payload.mailbox + '@id.murshid.invalid');
  assert.deepEqual(signup.payload.app_metadata, { murshid_planner: true });
  assert.deepEqual(Object.keys(account.payload).sort(), ['handle', 'mailbox', 'owner']);
  assert.equal(account.payload.owner, user.id);
  assert.equal(result.calls.at(-1).auth, 'Bearer ' + auth.access_token);
});
test('A name collision never replaces an existing account', async () => {
  const taken = await exercise({ action: 'register', ...credentials });
  assert.equal(taken.status, 409);
  assert.equal(taken.data.error, 'taken');
  assert.equal(taken.calls.length, 2);
  const raced = await exercise({ action: 'register', ...credentials }, { absent: true, race: true });
  assert.equal(raced.status, 409);
  assert.equal(raced.calls.at(-1).method, 'DELETE');
  assert.equal(raced.calls.at(-1).path, '/auth/v1/admin/users/' + user.id);
});
test('Login restores just the owner snapshot and logout clears the browser session', async () => {
  const login = await exercise({ action: 'login', ...credentials }, { cookie: '' });
  assert.deepEqual(login.data, snapshot);
  assert.ok(login.cookie.startsWith(cookie + ';'));
  const logout = await exercise({ action: 'logout' });
  assert.equal(logout.calls.at(-1).search, '?scope=local');
  assert.match(logout.cookie, /Max-Age=0/);
  assert.equal((await exercise({ action: 'read' }, { cookie: '' })).status, 401);
  assert.equal((await exercise({ action: 'logout' }, { cookie: '' })).status, 200);
});
test('Reject invalid requests before dispatch and keep the two account types separate', async () => {
  for (const [op, config, status] of [
    [message, { origin: 'https://elsewhere.test' }, 403],
    [message, { cookie: '' }, 401],
    [{ action: 'login', handle: 'no', password: 'short' }, {}, 400],
    [message, { edge: { ...env, MURSHID_PLANNER_SHA256: undefined } }, 503],
  ]) {
    const result = await exercise(op, config);
    assert.equal(result.status, status);
    assert.equal(result.calls.length, 0);
  }
  const foreign = await exercise(message, { person: { id: user.id, app_metadata: {} } });
  assert.equal(foreign.status, 401);
  assert.equal(foreign.calls.length, 2);
  assert.match(foreign.cookie, /Max-Age=0/);
});
test('A checked save writes only the verified owner and exact current revision', async () => {
  const next = { action: 'save', ...snapshot, events: [] };
  const ok = await exercise(next);
  const write = ok.calls.at(-1);
  assert.equal(write.method, 'PATCH');
  assert.equal(write.search, '?select=handle,revision,events&owner=eq.' + user.id + '&revision=eq.0');
  assert.deepEqual(write.payload, { events: [], revision: 1 });
  assert.deepEqual(ok.data, { handle: handleName, revision: 1, events: [] });
  const stale = await exercise(next, { stale: true });
  assert.equal(stale.status, 409);
  for (const [change, why] of [
    [{ revision: 8 }, 'stale'],
    [{ handle: 'another_person' }, 'changed'],
    [{ events: [event, { ...event, id: randomUUID() }] }, 'events'],
    [{ events: [{ ...event, title: '' }] }, 'events'],
  ]) {
    const r = await exercise({ ...next, ...change });
    assert.equal(r.data.error, why);
    assert.ok(!r.calls.some((c) => c.method === 'PATCH'));
  }
});
test('Session refresh survives stale writes, while a revoked session is cleared', async () => {
  const refreshed = await exercise({ ...message, revision: 8 }, { expired: true });
  assert.equal(refreshed.status, 409);
  assert.ok(refreshed.cookie.startsWith('__Host-murshid-plan=' + 'c'.repeat(64) + '~' + 'd'.repeat(24)));
  assert.equal(refreshed.calls.at(-1).auth, 'Bearer ' + 'c'.repeat(64));
  const revoked = await exercise(message, { expired: true, signedOut: true });
  assert.equal(revoked.status, 401);
  assert.match(revoked.cookie, /Max-Age=0/);
});
test('The model returns a proposal without writing any calendar', async () => {
  const result = await exercise(message);
  assert.equal(result.status, 200);
  assert.equal(result.data.source, 'model');
  assert.equal(result.data.model, 'gpt-6-luna');
  assert.deepEqual(result.data.proposal, intent);
  assert.equal(result.calls.at(-2).path, '/rest/v1/rpc/reserve_judges_ai');
  assert.equal(result.calls.at(-1).path, '/v1/responses');
  assert.ok(!result.calls.some((c) => c.method === 'PATCH'));
});
test('Only occupied intervals and questions are sent, with dates in Dubai time', async () => {
  let payload;
  const outside = { ...event, date: '2027-01-09' };
  await ask(
    { ...message, previous: 'Can you help?' },
    [event, outside],
    env.OPENAI_API_KEY,
    async (_, init) => {
      payload = JSON.parse(init.body);
      return modelReply();
    },
    async () => true,
    new Date('2027-01-01T21:00:00Z'),
  );
  assert.equal(payload.store, false);
  assert.deepEqual(JSON.parse(payload.input), {
    localToday: '2027-01-02',
    now: '01:00',
    weekday: 'Saturday',
    language: 'English',
    busyMinutesFromMidnight: [[event.date, event.start, event.end]],
    previousQuestion: 'Can you help?',
    message: message.message,
  });
  for (const privateText of [
    event.title,
    handleName,
    user.id,
    event.id,
    auth.access_token,
    env.OPENAI_API_KEY,
  ])
    assert.equal(JSON.stringify(payload).includes(privateText), false);
});
test('Respect planner and shared model caps and never expose raw provider errors', async () => {
  for (const config of [{ room: false }, { budget: false }]) {
    const result = await exercise(message, config);
    assert.equal(result.status, 429);
    assert.ok(!result.calls.some((c) => c.path === '/v1/responses'));
  }
  const error = await exercise(message, {
    model: () => Response.json({ detail: 'private service detail' }, { status: 503 }),
  });
  assert.equal(error.status, 503);
  assert.deepEqual(error.data, { error: 'unavailable' });
});
test('Student safeguards apply before sending and on returned text', async () => {
  const local = await exercise({ ...message, message: 'Write my essay for me' });
  assert.equal(local.data.source, 'safety');
  assert.ok(!local.calls.some((c) => c.path.endsWith('reserve_judges_ai')));
  const filtered = await exercise(message, { model: () => modelReply('Send me your password') });
  assert.equal(filtered.data.source, 'safety');
  assert.equal(filtered.data.proposal, undefined);
});
