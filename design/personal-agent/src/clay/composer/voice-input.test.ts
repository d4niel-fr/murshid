import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combineDraft, transcribe, limit, seconds } from './voice-input';

test('Dictation requests only a transcript and passes no conversation context', async () => {
  const clip = new ArrayBuffer(16000);
  const signal = new AbortController().signal;
  let requests = 0;
  const text = await transcribe(clip, signal, async (url, init) => {
    requests++;
    assert.equal(url, '/api/judge');
    assert.equal(init?.signal, signal);
    assert.equal(init?.body, clip);
    assert.deepEqual(init?.headers, { 'Content-Type': 'application/octet-stream' });
    assert.equal(init?.redirect, 'error');
    return Response.json({ source: 'transcript', text: '  بعد العشاء  ' });
  });
  assert.equal(text, 'بعد العشاء');
  assert.equal(requests, 1);
  assert.equal(combineDraft('تقرير الفيزياء ', text), 'تقرير الفيزياء بعد العشاء');
  assert.equal(combineDraft('', text), text);
});
test('A long draft stays editable without dropping time constraints', () => {
  const words = combineDraft('x'.repeat(limit - 5), 'after 7 pm');
  assert.ok(words.length > limit);
  assert.ok(words.endsWith('after 7 pm'));
});
test('Voice input rejects empty, malformed and oversized clips before network use', async () => {
  const signal = new AbortController().signal;
  let sent = 0;
  for (const size of [0, 6300, 6401, seconds * 32000 + 2]) {
    await assert.rejects(
      transcribe(new ArrayBuffer(size), signal, async () => {
        sent++;
        return Response.json({});
      }),
      /size|empty/,
    );
  }
  assert.equal(sent, 0);
});
test('Voice input rejects a chat reply and surfaces quota limits', async () => {
  const signal = new AbortController().signal;
  await assert.rejects(
    transcribe(new ArrayBuffer(6400), signal, async () => Response.json({ source: 'model', text: 'hello' })),
    /service/,
  );
  await assert.rejects(
    transcribe(new ArrayBuffer(6400), signal, async () => new Response('', { status: 429 })),
    /limit/,
  );
});
