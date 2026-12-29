import { describe, expect, it } from 'vitest';
import { guideSteps, tabKey } from './tour';

describe('Murshid guide', () => {
  it.each(['walkthrough', 'agent', 'sample', 'student', 'teacher', 'admin'] as const)(
    'has unique, translated tabs for %s',
    (role) => {
      const english = guideSteps(role, false);
      const arabic = guideSteps(role, true);
      expect(new Set(english.map((x) => x.id)).size).toEqual(english.length);
      expect(english.map((x) => x.target)).toEqual(arabic.map((x) => x.target));
      for (const step of arabic)
        for (const text of [step.tab, step.title, step.body, step.action])
          expect(text).toMatch(/\p{Script=Arabic}/u);
    },
  );
  it('only links to pages and input controls, with no automatic actions', () => {
    expect(guideSteps('walkthrough', false).map((s) => s.target)).toEqual([
      'student',
      'routine',
      'compare',
      'connect',
      'create',
      'sharing',
    ]);
    expect(guideSteps('sample', false).map((s) => s.target)).toEqual([
      'assignment',
      'message',
      'sharing',
      'compare',
      'close',
    ]);
    expect(guideSteps('student', false).map((s) => s.target)).toEqual([
      'own',
      'ask',
      'week',
      'settings',
      'explore',
    ]);
    for (const role of ['teacher', 'admin'] as const)
      expect(guideSteps(role, false).map((s) => s.target)).toEqual(['home', 'people', 'tools', 'explore']);
  });
  it('wraps tabs and mirrors keyboard direction in Arabic', () => {
    expect(tabKey('ArrowLeft', 0, 5, false)).toBe(4);
    expect(tabKey('ArrowRight', 0, 5, true)).toBe(4);
    expect(tabKey('ArrowLeft', 4, 5, true)).toBe(0);
    expect(tabKey('End', 0, 5, true)).toBe(4);
    expect(tabKey('Home', 2, 5, false)).toBe(0);
    expect(tabKey('Escape', 3, 5, false)).toBeUndefined();
  });
});
