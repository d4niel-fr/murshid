import { describe, expect, it } from 'vitest';
import { createChatEngine, effortFor, modelsFor } from '../src/v1/chat';

describe('effort per ask', () => {
  it('sends quick asks to the fast model and planning or writing to the deep one', () => {
    const e = createChatEngine({ GATEWAY_MODE: 'openai', OPENAI_API_KEY: 'k', OPENAI_FAST_MODEL: 'fast-a', OPENAI_DEEP_MODEL: 'deep-b', MODEL_GUARD: 'off' });
    expect(e.models).toEqual(['fast-a', 'deep-b']);
    expect(effortFor('what is due tomorrow')).toBe('light');
    expect(modelsFor(e, 'what is due tomorrow')).toEqual({ models: ['fast-a', 'deep-b'], maxTokens: 450, effort: 'light' });
    expect(effortFor('make me a revision plan for my chemistry exam')).toBe('heavy');
    expect(modelsFor(e, 'Explain why my plan moved')).toMatchObject({ models: ['deep-b', 'fast-a'], effort: 'heavy' });
    expect(effortFor('اشرح لي الدرس')).toBe('heavy');
  });

  it('with only one named model, uses it for everything', () => {
    const e = createChatEngine({ GATEWAY_MODE: 'openai', OPENAI_API_KEY: 'k', OPENAI_FAST_MODEL: 'only', MODEL_GUARD: 'off' });
    expect(modelsFor(e, 'plan my week').models).toEqual(['only']);
  });
});
