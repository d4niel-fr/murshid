import { expect, it } from 'vitest';
import { isPlanLookup, routeMessage, managerEndpoint } from './manager-ai';
import { contentSecurityPolicy } from './security-headers';

it('keeps calendar lookups local without swallowing more complex planning questions', () => {
  expect(isPlanLookup('What’s next?')).toBe(true);
  expect(isPlanLookup('ما التالي؟')).toBe(true);
  expect(isPlanLookup('Can you help me plan how to split 30 minutes between two projects?')).toBe(false);
  expect(isPlanLookup('كيف أرتب جدولي؟')).toBe(false);
});
it('routes quick questions to Luna and planning to Terra with manual overrides', () => {
  expect(routeMessage('auto', 'How do I get started?')).toBe('quick');
  expect(routeMessage('auto', 'Split 30 minutes between projects')).toBe('plan');
  expect(routeMessage('auto', 'كيف أقسم نصف ساعة؟')).toBe('plan');
  expect(routeMessage('quick', 'Plan my week')).toBe('quick');
  expect(routeMessage('plan', 'Hello')).toBe('plan');
});
it('allows the one Edge endpoint and no browser access to OpenAI', () => {
  const csp = contentSecurityPolicy({
    dev: false,
    https: true,
    microphone: true,
    camera: false,
    managerEndpoint,
  });
  expect(csp).toContain("connect-src 'self' " + managerEndpoint + ';');
  expect(csp).not.toContain('api.openai.com');
});
