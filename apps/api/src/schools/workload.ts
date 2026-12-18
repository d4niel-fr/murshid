import { addDays } from '../lib/time';
import type { Stream, RosterStudent } from './catalog';
import { addSchoolDays, atRiskReason, capacity, loadByDay, shortDay, studentWork, type School } from './engine';
import type { SchoolStore } from './store';

// The engine supplies the synthetic history. Posted work has a separate, authoritative hand-in record.
export function outstanding(store: SchoolStore, school: School, pupil: RosterStudent, today: string) {
  const work = studentWork(school, pupil, today);
  work.items = work.items.filter(({ item }) => {
    if (!item.posted) return true;
    const hand = store.classroom.handins[item.id]?.[pupil.id];
    return hand ? hand.state === 'returned' : !store.responses[item.id]?.[pupil.id];
  });
  // School exams have dates but no time of day. Count the start once and use the engine's prep rules.
  for (const exam of store.life.events) {
    if (exam.kind !== 'exam' || exam.orgId !== pupil.orgId) continue;
    if (exam.grades.length && (!pupil.grade || !exam.grades.includes(pupil.grade))) continue;
    work.calendar.push({ kind: 'test', date: exam.date, title: exam.title, minutes: 0 });
  }
  return work;
}

export function compareDeadlines(
  store: SchoolStore,
  stream: Stream,
  today: string,
  start: string,
  minutes: number,
  requested?: string,
) {
  const school = store.school(stream.orgId);
  const members = new Set(school.members[stream.id]);
  const dates = Array.from({ length: 5 }, (_, i) => addSchoolDays(start, i + 1));
  if (requested && !dates.includes(requested)) dates.push(requested);
  dates.sort();
  const horizon = Math.round((Date.parse(dates[dates.length - 1]!) - Date.parse(today)) / 86400000) + 1;
  const loads = school.roster
    .filter((r) => members.has(r.id))
    .map((r) =>
      loadByDay(
        outstanding(store, school, r, today),
        today,
        horizon,
        (it) => it.streamId === stream.id && !it.posted && it.setDate > today,
      ),
    );
  const options = dates.map((due) => {
    const fit = loads.filter((load) => atRiskReason(load, start, due, minutes) === null).length;
    return { due, label: shortDay(due), fit };
  });
  // Keep the earliest tie. Never recommend changing the date or publishing without a teacher's choice.
  const best = options.reduce((a, b) => (a.fit >= b.fit ? a : b));
  return { start, minutes, total: loads.length, options, best: loads.length ? best.due : null };
}

export function schoolWorkload(store: SchoolStore, orgId: string, today: string) {
  const school = store.school(orgId);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const grades = new Map<number, RosterStudent[]>();
  for (const pupil of school.roster) {
    const grade = pupil.grade ?? Number(pupil.section.match(/^\d+/)?.[0] ?? 0);
    const row = grades.get(grade) ?? [];
    row.push(pupil);
    grades.set(grade, row);
  }
  const classes = new Map(school.streams.map((c) => [c.id, c]));
  const rows = [...grades]
    .sort(([a], [b]) => a - b)
    .map(([grade, members]) => {
      const daily = members.map((pupil) => {
        const work = outstanding(store, school, pupil, today);
        return { load: loadByDay(work, today, 7), items: work.items };
      });
      const days = dates.map((date) => {
        const cap = capacity(date);
        let minutes = 0,
          heavy = 0,
          tests = 0;
        const streams = new Map<string, Set<string>>();
        for (const { load, items } of daily) {
          const entry = load[date]!;
          minutes += entry.minutes;
          if (entry.minutes >= 0.85 * cap) heavy++;
          if (entry.tests.length) tests++;
          for (const { item, sub } of items) {
            if (
              item.dueDate !== date ||
              (sub.status !== 'pending' && sub.status !== 'not_set') ||
              item.assignees?.length
            )
              continue;
            const ids = streams.get(item.streamId) ?? new Set<string>();
            ids.add(item.id);
            streams.set(item.streamId, ids);
          }
        }
        const mean = Math.round(minutes / members.length);
        return {
          date,
          capacity: cap,
          mean,
          percent: Math.round((100 * mean) / cap),
          heavy,
          tests,
          deadlines: [...streams].map(([id, ids]) => ({ id, name: classes.get(id)!.name, count: ids.size })),
        };
      });
      return { grade, students: members.length, days };
    });
  const runs = school.posted
    .filter((item) => classes.has(item.streamId))
    .flatMap((item) => Object.values(store.automations[item.id] ?? {}));
  return {
    today,
    dates,
    students: school.roster.length,
    classes: classes.size,
    teachers: school.teachers.length,
    sessions: runs.filter((run) => dates.includes(run.sessionDate)).length,
    reminders: runs.filter((run) => dates.includes(run.reminderDate)).length,
    demo: !school.real,
    rows,
  };
}
