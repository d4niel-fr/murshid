import { describe, expect, it } from 'vitest';
import { CASES, runAgentEval } from '../scripts/agent-eval';

/** The evidence run (docs/evidence/agent-eval.md) in rules mode: every scripted task must pass. */
describe('agent evaluation (rules mode)', () => {
  it('passes every case', async () => {
    const r = await runAgentEval(CASES);
    const failed = r.results.filter((x) => !x.pass).map((x) => `${x.id}: ${x.failures.join('; ')}`);
    expect(failed).toEqual([]);
    expect(r.cases).toBeGreaterThanOrEqual(30);
    // only safety and wellbeing cases send the student to a person
    expect(r.ordinaryHandoffs).toBe(0);
  }, 60_000);
});
