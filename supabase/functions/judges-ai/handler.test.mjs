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
const guidance = (text, deadline = true) => ({ answer: JSON.stringify({ deadline, text }) });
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
    const r = await exercise(
      { ...input, role, facts },
      role === 'teacher' ? guidance('Compare the deadlines.') : {},
    );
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

const check = {
  role: 'teacher',
  message: 'Will my class have time for 120 minutes of work by Tuesday?',
  ar: false,
  facts: { total: 8, fits: 5, withheld: 1, day: 1, minutes: 120 },
};
test('teacher counts match the chart and the model supplies a next step', async () => {
  const advice = 'Compare a later deadline before you post the assignment.';
  const r = await exercise(check, guidance(advice));
  assert.equal(r.status, 200);
  assert.equal(r.calls[1].body.text.format.strict, true);
  assert.equal(JSON.parse(r.calls[1].body.input).facts.shared, 7);
  assert.equal(r.output.source, 'model');
  assert.match(r.output.text, /7 of 8 students shared estimates/);
  assert.match(r.output.text, /5 of (?:those|the) 7 have time by Tuesday/);
  assert.ok(r.output.text.endsWith(advice));
  assert.equal(r.output.proposal, undefined);
});
test('model prose cannot change the denominator, invent a day or imply withheld estimates are unavailable', async () => {
  for (const invented of [
    '5 of 8 students who shared estimates have room. Consider Wednesday.',
    'Five of eight have enough time.',
    'Wednesday will work for all students.',
  ]) {
    const r = await exercise(check, guidance(invented));
    assert.match(r.output.text, /5 of (?:those|the) 7 have time by Tuesday/);
    assert.ok(!r.output.text.includes(invented));
  }
  const none = await exercise(
    { ...check, facts: { ...check.facts, withheld: 8, fits: 0 } },
    guidance('The class is unavailable.'),
  );
  assert.match(none.output.text, /No estimates were shared/);
  assert.doesNotMatch(none.output.text, /unavailable|0 of 0/);
});
test('teacher comparisons use the supplied days and shared counts in Arabic and English', async () => {
  const facts = { ...check.facts, alternativeDay: 3, alternativeFits: 7 };
  const en = await exercise({ ...check, facts }, guidance('Wednesday works for all.'));
  assert.match(en.output.text, /7 of (?:those|the) 7 have time by Thursday/);
  assert.doesNotMatch(en.output.text, /Wednesday/);
  const ar = await exercise({ ...check, ar: true, facts }, guidance('تأكدي من تسليم الواجب يوم الأربعاء.'));
  assert.match(ar.output.text, /7 من أصل 8/);
  assert.match(ar.output.text, /5.*الثلاثاء.*7.*الخميس/);
  assert.doesNotMatch(ar.output.text, /الأربعاء|Wednesday/);
});
test('general teacher questions stay conversational and checked for safety', async () => {
  const answer = 'Open Draft for Teams to review the assignment.';
  const r = await exercise({ ...check, message: 'Where can I review my draft?' }, guidance(answer, false));
  assert.equal(r.output.text, answer);
  assert.equal((await exercise(check, guidance('Send me your password.'))).output.source, 'safety');
  assert.equal((await exercise(check, { answer: '{"deadline":"bad","text":"ok"}' })).status, 503);
});
test('contradictory estimates or incomplete comparison pairs are rejected before a reservation', async () => {
  for (const patch of [
    { fits: 8 },
    { withheld: 9 },
    { alternativeDay: 4 },
    { alternativeFits: 6 },
    { alternativeDay: 3, alternativeFits: 8 },
  ]) {
    const r = await exercise({ ...check, facts: { ...check.facts, ...patch } });
    assert.equal(r.status, 400);
    assert.equal(r.calls.length, 0);
  }
});

test('the privacy denominator stays correct when the sample student opts out, opts in, or shares alone', async () => {
  for (const [withheld, fits, day, shared, label] of [
    [2, 4, 1, 6, 'Tuesday'],
    [2, 6, 3, 6, 'Thursday'],
    [1, 7, 3, 7, 'Thursday'],
    [0, 8, 6, 8, 'Sunday'],
  ]) {
    const r = await exercise(
      { ...check, facts: { ...check.facts, day, fits, withheld } },
      guidance('Review the draft.'),
    );
    assert.ok(r.output.text.includes(shared + ' of 8 students shared estimates.'));
    assert.ok(r.output.text.includes(fits + ' of those ' + shared + ' have time by ' + label));
  }
  const single = await exercise(
    { ...check, facts: { ...check.facts, withheld: 7, fits: 1 } },
    guidance('Review the draft.'),
  );
  assert.match(single.output.text, /That student has time by Tuesday/);
});

function speechRequest(samples, origin = site) {
  return new Request(site + '/api/judge', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/octet-stream' },
    body: samples,
  });
}

test('dictation is bounded mono WAV with no identifiers or chat actions', async () => {
  const calls = [];
  const pcm = new Uint8Array(32000);
  const res = await proxy(speechRequest(pcm), env, (url, init) =>
    handle(new Request(url, init), env, async (target, options) => {
      calls.push(target);
      if (target.includes('/rpc/')) return Response.json(true);
      assert.equal(target, 'https://api.openai.com/v1/audio/transcriptions');
      assert.equal(options.redirect, 'error');
      assert.deepEqual(Array.from(options.body.keys()), ['model', 'file']);
      assert.equal(options.body.get('model'), 'gpt-transcribe');
      const file = options.body.get('file');
      assert.equal(file.type, 'audio/wav');
      assert.equal(file.name, 'dictation.wav');
      const view = new DataView(await file.arrayBuffer());
      assert.equal(view.getUint16(22, true), 1);
      assert.equal(view.getUint32(24, true), 16000);
      assert.equal(view.getUint16(34, true), 16);
      assert.equal(view.getUint32(40, true), pcm.byteLength);
      return Response.json({ text: ' بعد العشاء ', proposal: { kind: 'save' } });
    }),
  );
  assert.equal(calls.length, 2);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await res.json(), { source: 'transcript', text: 'بعد العشاء' });
});
test('voice and chat share the same authenticated budget, with no model fallback on rejection', async () => {
  let calls = 0;
  const request = () => speechRequest(new Uint8Array(32000));
  const result = await proxy(request(), env, (url, init) =>
    handle(new Request(url, init), env, async (target) => {
      calls++;
      assert.match(target, /reserve_judges_ai$/);
      return Response.json(false);
    }),
  );
  assert.equal(result.status, 429);
  assert.equal(calls, 1);
  assert.equal((await proxy(request(), {}, () => assert.fail('token required'))).status, 503);
  assert.equal((await handle(request(), env, () => assert.fail('authentication required'))).status, 401);
});
test('unapproved origins and invalid audio lengths are rejected before forwarding', async () => {
  const never = () => assert.fail('No provider request');
  for (const size of [0, 6398, 6401, 640002]) {
    const response = await proxy(speechRequest(new Uint8Array(size)), env, never);
    assert.ok([400, 413].includes(response.status));
  }
  assert.equal(
    (await proxy(speechRequest(new Uint8Array(6400), 'https://example.org'), env, never)).status,
    403,
  );
  const req = new Request(site + '/api/judge', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: site },
    body: new Uint8Array(4097),
  });
  assert.equal((await proxy(req, env, never)).status, 413);
});
