import { expect, it } from 'vitest';
import { isPlanLookup, routeMessage, managerEndpoint, upstreamMessage } from './manager-ai';
import { POST } from '../app/local-ai/route';

it('keeps calendar lookups local without swallowing more complex planning questions', () => {
  expect(isPlanLookup('What’s next?')).toBe(true);
  expect(isPlanLookup('ما التالي؟')).toBe(true);
  expect(isPlanLookup('Can you help me plan how to split 30 minutes between two projects?')).toBe(false);
  expect(isPlanLookup('كيف أرتب جدولي؟')).toBe(false);
});
it('routes quick questions to Luna and planning to Terra including follow-ups', () => {
  expect(routeMessage('How do I get started?')).toBe('quick');
  expect(routeMessage('Split 30 minutes between projects')).toBe('plan');
  expect(routeMessage('كيف أقسم نصف ساعة؟')).toBe('plan');
  expect(routeMessage('Make it shorter', [{ role: 'user', content: 'Plan my week' }])).toBe('plan');
  expect(upstreamMessage({ message: 'Hello', mode: 'plan', role: 'student', history: [] })?.mode).toBe(
    'quick',
  );
});

it('uses a same-origin dev route which fails closed outside development', async () => {
  expect(managerEndpoint).toBe('/local-ai');
  expect((await POST(new Request('http://localhost:3000/local-ai', { method: 'POST' }))).status).toBe(404);
});

it('keeps the anonymous scheduling instruction within the Edge message limit', () => {
  const context = {
    focusMinutes: 90,
    totalMinutes: 100000,
    openCount: 300,
    shortfall: 100000,
    plannedByDay: [900, 900, 900],
    deadlines: Array(5).fill(['2026-12-31', 1439, 600]),
  };
  const q = upstreamMessage({ role: 'student', message: 'Plan a new report', history: [], context });
  expect(q?.mode).toBe('plan');
  expect(q?.history?.[0].content).toContain('[[PLAN]]');
  const staff = upstreamMessage({ role: 'teacher', message: 'Compare deadlines', history: [], context });
  expect(staff?.history?.[0].content).not.toContain('[[PLAN]]');
  expect(staff?.history?.[0].content).not.toContain('deadlines');
});

it('routes a request to start gently without any prior plan, dates or deadline payload', () => {
  const message =
    'I feel stuck opening my biology report. Can you give me just one tiny first step to make it easier to begin, without changing my schedule?';
  const q = upstreamMessage({
    message,
    role: 'student',
    history: [{ role: 'user', content: 'Plan an essay due Wednesday.' }],
    context: { deadlines: [['2026-12-21', 660, 40]] },
  });
  expect(q?.mode).toBe('quick');
  expect(q?.history).toHaveLength(1);
  expect(JSON.stringify(q?.history)).not.toMatch(/essay|Wednesday|2026|\[\[PLAN\]\]|\[\[DAY\]\]/);
  expect(routeMessage('I’m distracted. Can you reschedule the rest of my evening?')).toBe('plan');
  expect(routeMessage('أريد خطوة بسيطة لأبدأ تقريري بدون تغيير جدولي')).toBe('quick');
});
