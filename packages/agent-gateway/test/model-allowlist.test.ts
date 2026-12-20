import { describe, expect, it } from 'vitest';
import { OpenAICompatibleProvider, openaiModels, providerFromEnv } from '../src/provider';

const ok = (model: string) =>
  new Response(JSON.stringify({ id: 'x', model, choices: [{ index: 0, message: { role: 'assistant', content: 'hi' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }), { status: 200 });

describe('model allow-list', () => {
  it('never sends a model outside the allow-list, even when a caller asks for it', async () => {
    const sent: string[] = [];
    const p = new OpenAICompatibleProvider({
      baseUrl: 'https://x.test', allow: ['fast-a', 'deep-b'],
      fetchImpl: (async (_u: string, init: RequestInit) => { const m = JSON.parse(String(init.body)).model as string; sent.push(m); return m === 'fast-a' ? new Response('busy', { status: 503 }) : ok(m); }) as unknown as typeof fetch,
    });
    const r = await p.chat({ model: 'other', models: ['nvidia/free-thing', 'fast-a', 'google/x:free', 'deep-b'], messages: [{ role: 'user', content: 'x' }] });
    expect(sent).toEqual(['fast-a', 'deep-b']);
    expect(r.model).toBe('deep-b');
  });

  it('refuses outright when no allowed model is in the chain', async () => {
    let called = false;
    const p = new OpenAICompatibleProvider({ baseUrl: 'https://x.test', allow: ['fast-a'], fetchImpl: (async () => { called = true; return ok('z'); }) as unknown as typeof fetch });
    await expect(p.chat({ model: 'z', messages: [{ role: 'user', content: 'x' }] })).rejects.toThrow(/no allowed model/);
    expect(called).toBe(false);
  });

  it('GATEWAY_MODE=openai uses only the two named models, and needs a key and at least one model', () => {
    expect(providerFromEnv({ GATEWAY_MODE: 'openai', OPENAI_FAST_MODEL: 'fast-a' })).toBeUndefined();
    expect(providerFromEnv({ GATEWAY_MODE: 'openai', OPENAI_API_KEY: 'k' })).toBeUndefined();
    const p = providerFromEnv({ GATEWAY_MODE: 'openai', OPENAI_API_KEY: 'k', OPENAI_FAST_MODEL: 'fast-a', OPENAI_DEEP_MODEL: 'deep-b' });
    expect(p?.name).toBe('openai');
    expect(openaiModels({ OPENAI_FAST_MODEL: ' fast-a ', OPENAI_DEEP_MODEL: 'deep-b' }).all).toEqual(['fast-a', 'deep-b']);
  });

  it('MODEL_ALLOWLIST also locks OpenRouter mode and turns off its free-model extras', async () => {
    const sent: string[] = [];
    const p = providerFromEnv({ GATEWAY_MODE: 'openrouter', OPENROUTER_API_KEY: 'k', OPENROUTER_MODELS: 'openai/a,google/b:free', MODEL_ALLOWLIST: 'openai/a' }) as OpenAICompatibleProvider;
    (p as unknown as { opts: { fetchImpl: typeof fetch; minIntervalMs: number } }).opts.fetchImpl = (async (_u: string, init: RequestInit) => { sent.push(JSON.parse(String(init.body)).model); return ok('openai/a'); }) as unknown as typeof fetch;
    (p as unknown as { opts: { minIntervalMs: number } }).opts.minIntervalMs = 0;
    await p.chat({ model: 'x', messages: [{ role: 'user', content: 'x' }] });
    expect(sent).toEqual(['openai/a']);
  });
});
