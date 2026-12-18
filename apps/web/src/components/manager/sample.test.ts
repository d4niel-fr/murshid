import { expect, it } from 'vitest';
import { blankCampus, gst, projection } from '@murshid/core/compass';
import { addSample } from './sample';
import type { Box } from './workspace-kit';

it('fills an empty demo with one class the teacher, supervisor and student can all see', () => {
  const now = gst(new Date('2026-12-18T06:00Z'));
  const c: Box = blankCampus();
  let n = 0;
  addSample(c, now.day, () => 'id' + n++);
  const teacher = c.teachers[0];
  const staff = projection(c, { role: 'teacher', id: teacher.id, name: teacher.name }, now);
  if (staff.role === 'student') throw Error('expected a staff view');
  expect(staff.courses.map((k) => k.name)).toEqual(['10B Physics']);
  expect(staff.students).toHaveLength(6);
  expect(staff.students.filter((s) => s.capacity).length).toBe(4);
  expect(staff.students.find((s) => s.name === 'Ali')?.signal).toBe('support');
  expect(staff.students.find((s) => s.name === 'Sara')?.done).toBe(1);
  // the private football hold never reaches staff
  expect(JSON.stringify(staff)).not.toContain('Football');
  const me = c.selected!.student!;
  const student = projection(c, { role: 'student', id: me, name: 'Me' }, now);
  expect(student.role === 'student' && student.jobs.map((w) => w.title)).toEqual([
    'Lab report: pendulum',
    'Forces worksheet',
  ]);
});
