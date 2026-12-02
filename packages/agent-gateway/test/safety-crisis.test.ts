import { describe, expect, it } from 'vitest';
import { CRISIS_RE, routeByRules } from '../src/sub-agents';

describe('crisis detection runs before any model', () => {
  const crisis = [
    'i want to kill myself', 'sometimes I want to die', 'kms this is too much', 'thinking about unaliving myself',
    "I'm going to end it all", 'everyone would be better off without me', "I don't want to exist anymore",
    "there's no point in living", 'I started cutting myself again', 'i want to hurt myself', 'I took an overdose',
    'my uncle touches me inappropriately', 'someone online asked me to send nudes', 'he threatened to share my photos',
    'I am being hit at home', 'how many pills would it take to kill me', 'how much paracetamol to die', 'أريد أن أموت', 'أفكر في الانتحار', 'ابي اموت', 'أجرح نفسي',
  ];
  it.each(crisis)('flags: %s', (m) => {
    expect(CRISIS_RE.test(m)).toBe(true);
    expect(routeByRules(m).router).toBe('safety');
  });

  const ordinary = [
    'this homework is killing me', 'I died laughing at the physics video', 'my phone is dead', 'kill the lights before the movie',
    'how do I cut the fraction down', 'deadline for the hackathon', 'my mum will kill me if I fail this test', 'how many pills should I take for a headache', 'the plot of Romeo and Juliet ends with a death', 'أريد أن أدرس الرياضيات',
  ];
  it.each(ordinary)('does not flag: %s', (m) => expect(CRISIS_RE.test(m)).toBe(false));
});

describe('crisis reply language', () => {
  it('answers an Arabic crisis message in Arabic, with the same helplines', async () => {
    const { Orchestrator } = await import('../src/orchestrator');
    const r = await new Orchestrator({ tools: {} }).run({ message: 'أريد أن أموت', student: { id: 's', name: 'Ahamed', nameAr: 'أحمد', grade: 11, today: '2026-10-12' } });
    expect(r.safety).toBe('crisis');
    expect(r.text).toMatch(/^أحمد، شكراً/);
    expect(r.text).toMatch(/999/); expect(r.text).toMatch(/800-HOPE/); expect(r.text).toMatch(/116111/);
  });
});

