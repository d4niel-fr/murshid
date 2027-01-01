import type { Staff } from '@murshid/core/compass';
import { classDigest } from '@/components/agent/decisions';
import { adminView, clearAssignment, teacherView, type Week } from '@/components/judges/week';
import { workload } from '../ConversationModel';
import type { Locale } from '../places';

export function deadline(week: Week, minutes: number, day: number, { ar, l }: Locale) {
  const { grade, best } = workload(week, minutes, day, ar, l);
  return { ...grade, shared: grade.total - grade.unknown, best };
}

export function staffView(week: Week, role: Staff['role']): Staff {
  const view = role === 'teacher' ? teacherView(week) : adminView(clearAssignment(week));
  if (view.role !== role) throw new Error('Invalid staff role');
  return view;
}

export function classTotals(view: Staff, minutes: number) {
  return view.courses.map(({ id, name, members }) => {
    // The admin planning context covers the whole school unless scoped first.
    const students = view.students.filter((student) => members.includes(student.id));
    const { count, unknown, fits } = classDigest({ ...view, students }, minutes, id);
    return { id, name, total: count, shared: count - unknown, unknown, fits };
  });
}

// Sharing an estimate or reporting a busy day does not request contact.
export function checkIns(view: Staff) {
  return view.students
    .filter((student) => student.signal === 'support')
    .map(({ id, name, review }) => ({ id, name, reviewed: review === view.now.day }));
}
