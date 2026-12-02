import { describe, expect, it } from 'vitest';
import { createSeededApp } from '../src/app';
import { NOW } from './helpers';

/** Without a model key, replies to Arabic messages are in Arabic (only names from the data stay as written). */
async function ask(message: string) {
  const { app } = await createSeededApp({ now: () => NOW, config: { authMode: 'dev', jwtSecret: '' }, rateLimit: false });
  const res = await app.request('/chat', { method: 'POST', headers: { 'content-type': 'application/json', 'x-dev-user': 'demo-ideal' }, body: JSON.stringify({ message }) });
  return (await res.json()) as { text: string; lang: string; route: { agents: string[] }; agents: { tools: { name: string; ok: boolean }[] }[] };
}
const ENGLISH = /\b(?!HOPE\b)[A-Za-z]{4,}/;
const ran = (r: Awaited<ReturnType<typeof ask>>, tool: string) => r.agents.some((a) => a.tools.some((t) => t.name === tool && t.ok));

describe('Arabic replies without a model', () => {
  it('stress: all Arabic, with the helpline', async () => {
    const r = await ask('أشعر بتوتر بسبب الامتحانات');
    expect(r.text).toMatch(/800-HOPE/);
    expect(r.text).not.toMatch(ENGLISH);
  });
  it('crisis: Arabic reply that uses the Arabic name', async () => {
    const r = await ask('أريد أن أموت');
    expect(r.text).toMatch(/^أحمد، شكراً لأنك أخبرتني/);
    expect(r.text).not.toMatch(ENGLISH);
  });
  it('plan my week: saved, and described in Arabic', async () => {
    const r = await ask('خطط أسبوعي');
    expect(ran(r, 'build_week_plan')).toBe(true);
    expect(r.text).toMatch(/حفظت خطة لسبعة أيام/);
    expect(r.text).not.toMatch(/Saved a 7-day plan|assessments|open of|in the next/);
  });
  it('several specialists: Arabic intro and headings', async () => {
    const r = await ask('خطط أسبوعي حول الامتحان والتمرين');
    expect(r.route.agents.length).toBeGreaterThan(1);
    expect(r.text).toMatch(/^إليك ما جهزته يا أحمد:/);
    expect(r.text).toMatch(/\*\*أسبوعك\*\*/);
  });
  it('CV: generated from an Arabic request', async () => {
    const r = await ask('جهز سيرتي الذاتية');
    expect(ran(r, 'generate_linkedin_cv')).toBe(true);
    expect(r.text).toMatch(/جهزت حزمة لينكدإن/);
  });
});
