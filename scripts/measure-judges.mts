// Run with apps/api/node_modules/.bin/tsx scripts/measure-judges.mts.
// Local compute only. No UI, network, provider billing, real people or stored results.
import { performance } from 'node:perf_hooks';
import { cpus } from 'node:os';
import { strict as assert } from 'node:assert';
import {
  openWeek,
  addReport,
  propose,
  tryChange,
  editedWeek,
  update,
  teacherView,
  now,
} from '../apps/web/src/components/judges/week.ts';
import { sampleCheck } from '../apps/web/src/components/agent/class-check.ts';

const week = addReport(openWeek(), 90);
function replan() {
  const proposal = propose(week, 'Family dinner tonight from 6 to 7 pm', false);
  const updated = tryChange(week, proposal.edit!)!;
  const plan = editedWeek(updated);
  assert.equal(plan.blocks[0].at, 1140);
  assert.equal(plan.blocks.at(-1)?.end, 1240);
  assert.equal(plan.conflicts.length, 0);
  return updated;
}
const after = update(replan(), 'share', true);
const ask = sampleCheck(after.campus, teacherView(after).actor, now);
const request = { course: 'physics', date: '2026-12-29', minutes: 120 };
async function check(refresh: boolean) {
  let replyCount = 0;
  const response = await ask(request, {
    refresh,
    signal: new AbortController().signal,
    onReply() {
      replyCount++;
    },
  });
  assert.equal(replyCount, 8);
  assert.equal(response.result.fits, 5);
  assert.equal(response.result.alternative?.fits, 7);
  assert.equal(response.cached, !refresh);
}
async function bench(action: () => unknown) {
  const times = [];
  for (let i = -30; i < 1000; i++) {
    const at = performance.now();
    await action();
    if (i >= 0) times.push(performance.now() - at);
  }
  times.sort((a, b) => a - b);
  return { n: times.length, medianMs: +times[499].toFixed(3), p95Ms: +times[949].toFixed(3) };
}
console.log(
  JSON.stringify(
    {
      cpu: cpus()[0].model,
      node: process.version,
      replan: await bench(replan),
      eightStudents: await bench(() => check(true)),
      sameCheckCached: await bench(() => check(false)),
    },
    null,
    2,
  ),
);
