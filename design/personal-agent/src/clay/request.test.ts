import test from 'node:test';
import assert from 'node:assert/strict';
import { askPreview } from './request';
import { askJudge, studentFacts } from '@/components/judges/cloud';
import { openWeek } from '@/components/judges/week';

test('A protected preview sends its own session only to the same origin. The judges client keeps its old default.', async () => {
  const previous = globalThis.fetch;
  const modes: (RequestCredentials | undefined)[] = [];
  try {
    globalThis.fetch = async (url, opts) => {
      assert.equal(url, '/api/judge');
      assert.equal(opts?.redirect, 'error');
      modes.push(opts?.credentials);
      return Response.json({ source: 'model', model: 'test', text: 'A short answer.' });
    };
    const query = {
      role: 'student' as const,
      message: 'What is due this week?',
      facts: studentFacts(openWeek(), false),
      ar: false,
    };
    for (const invoke of [askJudge, askPreview])
      assert.equal((await invoke(query, new AbortController().signal)).source, 'model');
    assert.deepEqual(modes, ['omit', 'same-origin']);
  } finally {
    globalThis.fetch = previous;
  }
});
