import { openWeek, propose, teacher, update, student, type Week } from '@/components/judges/week';
import { accept, reportOffer, resolveReply } from '../../plan';

// This story has its own in-memory week. Never open a chat book, reserve AI budget,
// write a preference or send a draft while running the tour.
export const dinnerRequest = 'I’ve got dinner from six to seven tonight. Can we move physics after dinner?';
export function tourPlan() {
  const week = openWeek();
  const report = reportOffer(week)!;
  const minutes = report.primary.slots.reduce((sum, block) => sum + block.end - block.at, 0);
  const revision = resolveReply(
    week,
    { source: 'offline', text: '' },
    propose(week, dinnerRequest, false),
    dinnerRequest,
    false,
    minutes,
    report,
  );
  const later = revision.offer!;
  return { week, report, later, minutes, saved: accept(week, later) };
}
export function tourEstimates(saved: Week, share: boolean) {
  const week = student(saved).journal.prefs.share === share ? saved : update(saved, 'share', share);
  const counts = teacher(week, 120);
  const shared = counts.total - counts.unknown;
  return { week, counts, shared };
}
