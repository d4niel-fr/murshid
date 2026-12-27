import { describe, expect, it } from 'vitest';
import { arrange, change, gst, projection, type Actor } from '@murshid/core/compass';
import { demoCampus } from './demo-seed';

const now = gst(new Date('2026-12-20T09:00:00Z'));

describe('demo sample school', () => {
  it('gives every role something to look at', () => {
    const c = demoCampus(now);
    const student = projection(c, { role: 'student', id: c.selected!.student!, name: 'Aisha Siddiqui' }, now);
    const teacher = projection(c, { role: 'teacher', id: c.selected!.teacher!, name: 'Dr. Leena George' }, now);
    const admin = projection(c, { role: 'admin', id: 'admin', name: '' }, now);
    expect(student.role).toBe('student');
    if (student.role !== 'student') return;
    expect(student.jobs.length).toBeGreaterThan(6);
    expect(student.classes.length).toBeGreaterThanOrEqual(4);
    expect(student.events.length).toBeGreaterThan(0);
    expect(student.score.streak).toBeGreaterThan(0);
    if (teacher.role === 'student' || admin.role === 'student') throw Error('wrong view');
    expect(teacher.courses.map((k) => k.name)).toEqual(['11B · Physics', '11C · Physics']);
    expect(teacher.students.length).toBeGreaterThan(10);
    expect(teacher.rooms.length).toBe(2);
    expect(admin.courses.length).toBe(6);
    expect(admin.students.some((s) => s.signal === 'support')).toBe(true);
  });

  it('only references people and classes that exist', () => {
    const c = demoCampus(now);
    const people = new Set(c.students.map((p) => p.id));
    const teachers = new Set(c.teachers.map((p) => p.id));
    const courses = new Set(c.courses.map((k) => k.id));
    for (const k of c.courses) {
      expect(teachers.has(k.teacher)).toBe(true);
      for (const id of k.members) expect(people.has(id)).toBe(true);
    }
    for (const w of c.work) expect(courses.has(w.course)).toBe(true);
    for (const r of c.rooms) {
      const k = c.courses.find((x) => x.id === r.course)!;
      for (const id of r.members) expect(k.members).toContain(id);
    }
    for (const id of Object.keys(c.journals)) expect(people.has(id)).toBe(true);
    for (const w of c.work) expect(w.due >= now.day).toBe(true);
  });

  it('plans the demo student’s week and stays editable', () => {
    const c = demoCampus(now);
    const me: Actor = { role: 'student', id: c.selected!.student!, name: 'Aisha Siddiqui' };
    const view = projection(c, me, now);
    if (view.role !== 'student') throw Error('wrong view');
    const plan = arrange(view.journal, view.jobs, now);
    expect(plan.blocks.length).toBeGreaterThan(5);
    expect(
      change(c, me, { kind: 'hold', value: { label: 'Dentist', date: now.day, start: 960, end: 1020, weekly: false } }, now, 'x1'),
    ).toBe(true);
    expect(change(c, me, { kind: 'complete', id: 'demo-w-quad' }, now, 'x2')).toBe(true);
  });
});
