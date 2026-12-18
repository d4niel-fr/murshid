import { newJournal, plusDay, type Journal } from '@murshid/core/compass';
import type { Box } from './workspace-kit';

/**
 * One click to a lived-in demo class (made-up aliases only): a teacher, six students, two Teams assignments and a
 * mix of shared and private estimates, so the teacher and supervisor views have something to compare. The demo
 * still starts empty; this runs only when someone presses "Add a sample class".
 */
export function addSample(c: Box, today: string, uid: () => string = () => crypto.randomUUID()) {
  const person = (list: { id: string; name: string }[], name: string) => {
    const found = list.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (found) return found.id;
    const id = uid();
    list.push({ id, name });
    return id;
  };
  const teacher = person(c.teachers, 'Ms Lee');
  const me = c.selected?.student ?? c.students[0]?.id ?? person(c.students, 'Me');
  if (!c.students.some((p) => p.id === me)) c.students.push({ id: me, name: 'Me' });
  const names = ['Ali', 'Sara', 'Omar', 'Layla', 'Noor'];
  const ids = names.map((n) => person(c.students, n));
  const course = uid();
  c.courses.push({ id: course, name: '10B Physics', teacher, members: [me, ...ids] });
  const lab = uid();
  c.work.push(
    { id: lab, title: 'Lab report: pendulum', subject: '10B Physics', course, recipients: null, minutes: 90, due: plusDay(today, 3), by: 540, url: 'https://teams.microsoft.com/' },
    { id: uid(), title: 'Forces worksheet', subject: '10B Physics', course, recipients: null, minutes: 45, due: plusDay(today, 5), by: 540, url: 'https://teams.microsoft.com/' },
  );
  const journal = (edit: (j: Journal) => void) => {
    const j = newJournal();
    edit(j);
    return j;
  };
  // Ali, Sara, Omar and Layla share estimates; Noor keeps hers private (counted as unknown).
  c.journals[ids[0]] = journal((j) => {
    j.prefs = { ...j.prefs, start: 960, end: 1200, share: true };
    j.signal = 'support';
    j.signalDate = today;
  });
  c.journals[ids[1]] = journal((j) => {
    j.prefs = { ...j.prefs, start: 900, end: 1260, share: true };
    j.finishes.push({ id: lab, date: today, earned: true });
  });
  c.journals[ids[2]] = journal((j) => {
    j.prefs = { ...j.prefs, start: 1020, end: 1140, share: true };
    j.holds.push({ id: uid(), label: 'Football', date: today, start: 1020, end: 1140, weekly: true });
  });
  c.journals[ids[3]] = journal((j) => {
    j.prefs = { ...j.prefs, start: 930, end: 1170, focus: 45, share: true };
  });
  c.selected = { ...c.selected, teacher, student: me };
}
