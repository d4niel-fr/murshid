import { expect, it } from 'vitest';
import { buildApi } from '../src/app';
import { MockProvider, providerFromEnv } from '@murshid/agent-gateway';
const post = (app: ReturnType<typeof buildApi>['app'], data: object) =>
  app.request('/manager', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'student', today: '2026-12-16', ...data }),
  });
it('starts without a school or students when seeds are disabled', async () => {
  const api = buildApi({ seed: false });
  const res = await api.app.request('/demo/students');
  expect(await res.json()).toEqual({ default: null, items: [] });
  expect(api.schools.roster).toEqual([]);
  expect(api.schools.teachers).toEqual([]);
  expect(api.schools.accounts).toEqual([]);
});
it('uses NVIDIA only with a server credential', () => {
  expect(providerFromEnv({ GATEWAY_MODE: 'nvidia' })).toBeUndefined();
  expect(providerFromEnv({ GATEWAY_MODE: 'nvidia', NVIDIA_API_KEY: 'test' })?.name).toBe('nvidia');
});
it('can interview without passing personal data to the provider', async () => {
  const provider = new MockProvider([{ reply: 'Which class are you in?' }]);
  const { app } = buildApi({ seed: false, chatProvider: provider });
  const res = await post(app, { topic: 'class', message: 'Do not forward this' });
  expect((await res.json()).source).toBe('model');
  expect(JSON.stringify(provider.calls)).not.toContain('Do not forward');
  expect((await post(app, { message: 'x', profile: {} })).status).toBe(400);
});
it('accepts only valid proposed actions and fails into the planner on malformed output', async () => {
  const provider = new MockProvider([
    { match: /broken/, reply: '{"action":"administrator","text":"Posted"}' },
    { reply: '{"action":"add","draft":{"minutes":45,"title":"Essay"},"text":"Check the deadline."}' },
  ]);
  const { app } = buildApi({ seed: false, chatProvider: provider });
  expect((await (await post(app, { message: 'add work' })).json()).draft.minutes).toBe(45);
  expect((await (await post(app, { message: 'broken' })).json()).source).toBe('rules');
});
it('caps anonymous model calls so one visitor cannot spend the shared daily budget', async () => {
  const provider = new MockProvider([{ reply: '{"action":"plan","text":"Here is your week."}' }]);
  const keep = process.env.MANAGER_IP_DAILY_LIMIT;
  process.env.MANAGER_IP_DAILY_LIMIT = '2';
  try {
    const { app } = buildApi({ seed: false, chatProvider: provider, rateLimit: false });
    const sources = [];
    for (let i = 0; i < 3; i++) sources.push((await (await post(app, { message: 'show my week' })).json()).source);
    expect(sources).toEqual(['model', 'model', 'rules']);
    expect(provider.calls.length).toBe(2);
  } finally {
    if (keep === undefined) delete process.env.MANAGER_IP_DAILY_LIMIT;
    else process.env.MANAGER_IP_DAILY_LIMIT = keep;
  }
});
