import { routeByRules, SUB_AGENTS } from '@murshid/agent-gateway';
import { describe, expect, it } from 'vitest';
import { taskFromMessage } from '../src/v1/agent-tools';

/** "Add revise trigonometry for 30 minutes tomorrow" must become a planner task, not a grades answer. */
describe('plain "add …" messages', () => {
  it('reach an agent that adds the task when they carry a day, time or length', () => {
    expect(routeByRules('add laundry at 5pm').agents).toEqual(['planner']);
    expect(routeByRules('Add tidy my desk tomorrow').agents).toEqual(['planner']);
    // a subject named: the academics coach adds it (it has create_task, and rules mode runs it)
    expect(routeByRules('Add revise trigonometry for 30 minutes tomorrow').agents).toEqual(['academics']);
    expect(SUB_AGENTS.academics.fallbackAction?.some((a) => a.tool === 'create_task' && a.when.test('Add revise trigonometry for 30 minutes tomorrow'))).toBe(true);
    expect(routeByRules('Add more detail to my CV').agents).toEqual(['career']);
  });
  it('read the title, day and length', () => {
    expect(taskFromMessage('Add revise trigonometry for 30 minutes tomorrow', '2026-12-13')).toEqual({ title: 'Revise trigonometry', date: '2026-12-14', time: '17:00', durationMinutes: 30 });
    expect(taskFromMessage('Add maths homework for 1 hour', '2026-12-13')).toMatchObject({ title: 'Maths homework', durationMinutes: 60 });
    expect(taskFromMessage('add a task to finish my essay on Friday at 5pm', '2026-12-13')).toEqual({ title: 'Finish my essay', date: '2026-12-18', time: '17:00' });
  });
});
