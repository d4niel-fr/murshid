import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt, stories } from './stories';
import { insightData } from '../insights/data';
import { schedule } from '../../plan';

const [pottery, robotics, chart] = stories;

test('every story opens with an invitation to talk, then waits for Sam’s request', () => {
  for (const story of stories) {
    const [opening, writing, checking, response] = story.steps;
    assert.deepEqual(opening.turn.messages, ['What’s on your mind, Sam?']);
    assert.ok(!opening.draft && !opening.proposal && !opening.turn.pending);
    assert.ok(writing.draft && !writing.proposal);
    assert.equal(checking.turn.question, writing.draft);
    assert.equal(checking.turn.pending, true);
    assert.equal(response.turn.question, writing.draft);
    assert.ok(response.proposal || response.turn.visual);
    assert.ok(story.steps.every((step) => !step.turn.heading));
  }
});

test('every review scene has a stable position in both directions, including the final frame', () => {
  for (const story of stories) {
    for (const [index, step] of [...story.steps.entries()].reverse()) {
      assert.equal(frameAt(story, step.start).index, index);
      assert.equal(frameAt(story, step.end - 1).index, index);
      assert.equal(frameAt(story, step.end).index, Math.min(index + 1, story.steps.length - 1));
      assert.equal(frameAt(story, step.start, true).field, step.draft ?? '');
      assert.equal(frameAt(story, step.start, true).checks, step.turn.steps?.length ?? 0);
      assert.equal(frameAt(story, step.end - 1, true).pressing, false);
    }
    assert.equal(story.steps.at(-1)?.end, story.duration);
  }
});

test('seeking replays a partial draft and the two source checks from the same clock', () => {
  const draft = pottery.steps.find((step) => step.draft)!;
  const pending = pottery.steps.find((step) => step.turn.pending)!;
  const partial = frameAt(pottery, draft.start + 600);
  assert.ok(partial.field.length > 0 && partial.field.length < draft.draft!.length);
  assert.equal(frameAt(pottery, pending.start).checks, 0);
  assert.equal(frameAt(pottery, pending.start + 900).checks, 1);
  assert.equal(frameAt(pottery, pending.end - 1).checks, 2);
  assert.deepEqual(frameAt(pottery, draft.start + 600), partial);
});

test('pottery revises the three sessions, approval uses the saved pose and Undo restores the first offer', () => {
  const [first, , revised, saved, restored] = pottery.steps.filter((step) => step.proposal);
  assert.equal(first.proposal!.primary.start, 18 * 60);
  assert.equal(revised.proposal!.primary.start, 19 * 60);
  assert.equal(revised.proposal!.primary.end, 20 * 60 + 40);
  assert.equal(revised.proposal!.primary.slots.length, 3);
  assert.equal(frameAt(pottery, revised.end - 200).pressing, true);
  assert.equal(saved.mood, 'saved');
  assert.equal(saved.proposal, revised.proposal);
  assert.equal(restored.proposal!.primary.start, first.proposal!.primary.start);
  assert.ok(!restored.saved);
});

test('the invitation replaces the overlap and the local chart describes the saved week', () => {
  const [club, report] = robotics.steps.at(-1)!.proposal!.changes;
  assert.equal(club.title, 'Robotics club');
  assert.equal(club.end, report.start);
  const { visual, messages } = chart.steps.at(-1)!.turn;
  assert.equal(visual?.origin, 'local');
  assert.deepEqual(visual?.spec, { kind: 'week', metric: 'free', day: -1 });
  assert.equal(schedule(visual!.week).length, 3);
  assert.equal(
    insightData(visual!.week).days.reduce((sum, day) => sum + day.free, 0),
    19 * 60 + 15,
  );
  assert.match(messages[0], /19 hours 15 minutes/);
});
