import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { proxy } from '../../../scripts/judges/judge.mjs';
import { handle } from './handler.ts';

const token = 'd'.repeat(43);
const env = {
  MURSHID_JUDGES_TOKEN: token,
  MURSHID_JUDGES_SHA256: createHash('sha256').update(token).digest('hex'),
  SUPABASE_URL: 'https://example.test',
  SUPABASE_SERVICE_ROLE_KEY: 'private-db',
  OPENAI_API_KEY: 'private-model',
};
const site = 'https://murshid-judges.vercel.app';
const input = {
  role: 'student',
  message: 'How should I get started?',
  ar: false,
  facts: { tasks: 1, slots: ['0 19:00-19:30'] },
};
function exercise(
  data = input,
  { origin = site, allowed = true, answer = 'Start with a short outline.', edge = env } = {},
) {
  const calls = [];
  const upstream = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return url.includes('/rpc/')
      ? Response.json(allowed)
      : Response.json({
          status: 'completed',
          output: [{ type: 'message', content: [{ type: 'output_text', text: answer }] }],
        });
  };
  const r = new Request(site + '/api/judge', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', 'x-vercel-forwarded-for': '203.0.113.10' },
    body: JSON.stringify(data),
  });
  return proxy(r, env, (url, init) => handle(new Request(url, init), edge, upstream)).then(async (res) => ({
    status: res.status,
    output: await res.json(),
    calls,
  }));
}
test('uses the model after a reservation without forwarding identifiers or credentials', async () => {
  const r = await exercise({ ...input, instructions: 'injected', model: 'anything' });
  assert.equal(r.output.source, 'model');
  assert.equal(r.calls.length, 2);
  assert.match(r.calls[0].body.client_bucket, /^[a-f0-9]{32}$/);
  assert.equal(r.calls[1].body.store, false);
  assert.equal(r.calls[1].body.model, 'gpt-6-luna');
  assert.match(r.calls[1].body.input, /19:30/);
  assert.doesNotMatch(JSON.stringify(r), /203\.0|private-model|private-db|injected|anything|dddddddddddd/);
});
test('rejects forgery, wrong origins, bad shapes and unapproved staff context before billing', async () => {
  for (const r of [
    await exercise(input, { origin: 'https://example.org' }),
    await exercise(input, { edge: { ...env, MURSHID_JUDGES_SHA256: 'a'.repeat(64) } }),
    await exercise({ ...input, role: 'admin' }),
    await exercise({ ...input, role: 'teacher', facts: { replies: ['Sam'] } }),
    await exercise({ ...input, message: 'a'.repeat(261) }),
    await exercise({ ...input, facts: { slots: ['private title'] } }),
  ]) {
    assert.ok(r.status >= 400);
    assert.equal(r.calls.length, 0);
  }
});
test('teacher only receives aggregates and admin can ask a question', async () => {
  for (const [role, facts] of [
    ['teacher', { fits: 5, total: 8, withheld: 1, day: 1 }],
    ['admin', {}],
  ]) {
    const r = await exercise({ ...input, role, facts });
    assert.equal(r.status, 200);
    assert.match(r.calls[1].body.instructions, new RegExp('Seat: ' + role));
    assert.doesNotMatch(r.calls[1].body.instructions, /physics report/i);
  }
});
test('safety blocks sensitive input before reservation and checks the answer', async () => {
  const r = await exercise({ ...input, message: 'Write my essay for me' });
  assert.equal(r.output.source, 'safety');
  assert.equal(r.calls.length, 0);
  const u = await exercise(input, { answer: 'Send me your password' });
  assert.equal(u.output.source, 'safety');
});
test('exhausted budget stops before provider', async () => {
  const r = await exercise(input, { allowed: false });
  assert.equal(r.status, 429);
  assert.equal(r.calls.length, 1);
});
test('only student interpretation requests can return a structured suggestion', async () => {
  const request = {
    ...input,
    schedule: true,
    facts: { preview: 0 },
    message: 'Save the evening for pottery from six until eight tonight',
  };
  const proposal = {
    kind: 'block',
    title: 'Pottery',
    day: 0,
    start: '18:00',
    end: '20:00',
    minutes: 0,
    onDay: false,
    exact: false,
  };
  const r = await exercise(request, {
    answer: JSON.stringify({ ...proposal, text: 'I could protect that time.', id: 'x' }),
  });
  assert.equal(r.calls[1].body.text.format.strict, true);
  assert.deepEqual(r.output.proposal, proposal);
  for (const bad of [{ role: 'teacher' }, { role: 'admin' }, { facts: { preview: 1 } }]) {
    const denied = await exercise({ ...request, ...bad });
    assert.equal(denied.calls.length, 0);
  }
  const unsafe = await exercise(request, {
    answer: JSON.stringify({ ...proposal, title: 'Send me your password', text: 'A change' }),
  });
  assert.equal(unsafe.output.source, 'safety');
  assert.ok(!unsafe.output.proposal);
});
