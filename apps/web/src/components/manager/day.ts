import {
  arrange,
  clock,
  endOn,
  pastDue,
  plusDay,
  type Student,
  type Slot,
  type Work,
} from '@murshid/core/compass';
import { pretty } from './plan';
import { adjustment, schedulePreview } from './proposals';

export const sumMinutes = (slots: Slot[]) => slots.reduce((s, b) => s + b.end - b.at, 0);
export const remaining = (v: Student, t: Work) => Math.max(0, t.minutes - (v.journal.progress[t.id] || 0));

export function dayFacts(v: Student) {
  const { journal: j, jobs, now } = v;
  const today = now.day,
    tomorrow = plusDay(today, 1);
  const schedule = arrange(j, jobs, now);
  const sessions = schedule.blocks.filter((b) => b.date === today);
  const upcoming = schedule.blocks.filter((b) => b.date === tomorrow);
  const completed = j.finishes
    .filter((f) => f.date === today)
    .flatMap((f) => {
      const task = jobs.find((t) => t.id === f.id);
      return task ? [{ task, school: f.earned }] : [];
    });
  // Re-run with no more time today. The resulting shortfalls cannot safely be deferred.
  const later = arrange(j, jobs, { day: tomorrow, minute: 0 });
  const must = later.conflicts.filter((c) => !pastDue(c.task, now));
  const upcomingDeadlines = schedule.open.filter((t) => !pastDue(t, now));
  const flexible = upcomingDeadlines.filter((t) => !must.some((c) => t.id === c.task.id));
  const fix = schedule.shortfalls.length ? adjustment(v) : undefined;
  // An earlier request may no longer fit after a missed day or a moved event.
  const blockedId = schedule.shortfalls[0]?.task.id;
  const restriction = blockedId ? j.timing?.[blockedId] : undefined;
  const retry =
    blockedId && restriction
      ? { kind: 'shift' as const, id: blockedId, before: restriction, window: null }
      : undefined;
  const alternative = !fix && retry && schedulePreview(v, retry);
  const release = alternative && alternative.valid && !alternative.conflicts.length ? retry : undefined;
  return {
    ...schedule,
    conflicts: schedule.shortfalls,
    upcomingDeadlines,
    today,
    tomorrow,
    sessions,
    upcoming,
    completed,
    must,
    flexible,
    fix,
    release,
    finish: sessions.at(-1)?.end,
    todayMinutes: sumMinutes(sessions),
    tomorrowMinutes: sumMinutes(upcoming),
    left: schedule.open.reduce((s, w) => s + remaining(v, w), 0),
  };
}

type Focus = { id: string; day: string; from: number; minutes: number; started: number; paused?: number };
// Keep the minutes already spent in the running block available in the forecast.
// This is a projection only. The journal and XP change on an explicit save.
export function focusForecast(v: Student, session?: Focus | null) {
  if (!session || v.now.day !== session.day || (v.journal.progress[session.id] || 0) !== session.from)
    return v;
  const elapsed =
    session.paused === undefined
      ? v.now.minute - session.started
      : Math.floor(session.minutes - session.paused / 60000);
  const minute = v.now.minute - Math.max(0, Math.min(session.minutes, elapsed));
  return { ...v, now: { ...v.now, minute } };
}

// Search the scheduler’s five-minute grid backwards. A single subtraction would
// miss breaks, split windows and time reserved for another deadline.
export function lastStart(v: Student, facts = dayFacts(v)) {
  if (!facts.must.length || (facts.conflicts.length && !facts.fix)) return;
  const j = facts.fix ? { ...v.journal, tonight: { date: facts.today, end: facts.fix.end } } : v.journal;
  const required = facts.must.reduce((n, c) => n + c.minutes, 0);
  const end = endOn(j, facts.today);
  const earliest = Math.max(v.now.minute, j.prefs.start);
  for (let minute = Math.floor((end - required) / 5) * 5; minute >= earliest; minute -= 5) {
    if (!arrange(j, facts.upcomingDeadlines, { day: facts.today, minute }).conflicts.length) return minute;
  }
}

export function lighterOption(v: Student, d = dayFacts(v)) {
  if (d.conflicts.length) return;
  const scheduled = new Set(d.sessions.map((s) => s.task.id));
  for (const t of d.flexible) {
    if (!scheduled.has(t.id) || v.journal.timing?.[t.id]) continue;
    const move = {
      kind: 'shift' as const,
      id: t.id,
      before: null,
      window: { date: d.tomorrow, from: 0, only: false },
    };
    if (!schedulePreview(v, move).blocked) return move;
  }
}

export function dayName(d: string, day: string, ar: boolean) {
  return d === day
    ? ar
      ? 'اليوم'
      : 'Today'
    : d === plusDay(day, 1)
      ? ar
        ? 'غدًا'
        : 'Tomorrow'
      : pretty(d, ar);
}
export const dueLabel = (w: Work, day: string, ar: boolean) => dayName(w.due, day, ar) + ' · ' + clock(w.by);

export type Question = 'next' | 'brief' | 'recap' | 'load' | 'delay' | 'submission' | 'changes';
export function answerFromPlan(v: Student, intent: Question, ar: boolean, change?: string) {
  const d = dayFacts(v);
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  const min = l(' min', ' د');
  const due = (t: Work) => dueLabel(t, d.today, ar);
  const lines: string[] = [];
  if (intent === 'changes' && change) lines.push(change);
  if (intent === 'recap' || intent === 'submission') {
    const finished = d.completed.map((c) => c.task.title);
    lines.push(
      finished.length
        ? l('Done today', 'أنجزت اليوم') + ' · ' + finished.join(l(', ', '، '))
        : l('No tasks marked done today.', 'لم تسجل إتمام أي مهمة اليوم.'),
    );
    const school = d.completed.filter((c) => c.school).map((c) => c.task.title);
    if (school.length || intent === 'submission')
      lines.push(
        l('Submission is unconfirmed. Check Teams', 'لا أستطيع تأكيد التسليم. راجع تيمز') +
          (school.length && school.length < finished.length ? ' · ' + school.join(l(', ', '، ')) : ''),
      );
  }
  if (d.conflicts.length) {
    for (const c of d.conflicts.slice(0, 4))
      lines.push(
        c.task.title +
          ' · ' +
          c.minutes +
          min +
          l(' still need a slot. Due ', ' تحتاج إلى وقت. التسليم ') +
          due(c.task) +
          '.',
      );
    if (d.fix)
      lines.push(
        l('Finish by ', 'انتهِ بحلول ') +
          clock(d.fix.end) +
          l(' tonight only. Your usual hours stay the same.', ' الليلة فقط. ستبقى ساعاتك المعتادة كما هي.'),
      );
    else if (d.release)
      lines.push(
        l(
          'The chosen study date no longer fits. I can find another time before the same deadline.',
          'لم يعد يوم الدراسة المحدد كافيًا. يمكنني إيجاد وقت آخر قبل موعد التسليم نفسه.',
        ),
      );
    else
      lines.push(
        l(
          'Check your study hours or ask for more time. The deadline is unchanged.',
          'راجع ساعاتك أو اطلب مهلة إضافية. موعد التسليم لم يتغير.',
        ),
      );
  }
  if (d.overdue.length) {
    for (const t of d.overdue.slice(0, 3))
      lines.push(l('Past due · ', 'فات الموعد · ') + t.title + ' · ' + due(t));
    if (d.overdue.length > 3)
      lines.push(l('See all overdue tasks in Work.', 'راجع جميع المهام المتأخرة في «مهامك».'));
    if (d.overdue.some((t) => !v.journal.personal.some((p) => p.id === t.id)))
      lines.push(
        l('Check Teams or ask your teacher about late work.', 'راجع تيمز أو اسأل معلمك عن العمل المتأخر.'),
      );
  }
  if (intent === 'delay') {
    if (d.must.length) {
      lines.push(
        l('Keep time tonight for', 'خصّص وقتًا الليلة لـ') +
          ' ' +
          d.must
            .map((c) => c.task.title + ' (' + c.minutes + min + ' · ' + due(c.task) + ')')
            .join(l(', ', '، ')) +
          '.',
      );
      if (d.must.some((c) => c.task.due === d.tomorrow && c.task.by <= v.journal.prefs.start))
        lines.push(
          l('Tomorrow’s study window starts at ', 'تبدأ ساعات الدراسة غدًا في ') +
            clock(v.journal.prefs.start) +
            l(', after the morning deadline.', '، بعد موعد التسليم الصباحي.'),
        );
    }
    if (d.flexible.length)
      lines.push(
        l('Can wait until tomorrow', 'يمكن تأجيلها للغد') +
          ' · ' +
          d.flexible.map((t) => t.title + ' (' + remaining(v, t) + min + ')').join(l(', ', '، ')),
      );
    if (!d.must.length && d.upcomingDeadlines.length && !d.overdue.length)
      lines.push(l('Everything still fits if you stop for tonight.', 'يتّسع جدولك للباقي إذا توقفت الليلة.'));
  } else if (intent === 'next') {
    const slots = (d.conflicts.length ? d.sessions : d.blocks).slice(0, 3);
    if (slots.length)
      lines.push(
        ...slots.map(
          (x) =>
            x.task.title + ' · ' + dayName(x.date, d.today, ar) + ' · ' + clock(x.at) + '–' + clock(x.end),
        ),
      );
  } else {
    if (intent === 'load')
      lines.push(
        d.open.length +
          l(d.open.length === 1 ? ' open task · ' : ' open tasks · ', ' مهام متبقية · ') +
          d.left +
          min +
          l(' left.', ' متبقية.'),
      );
    if (intent === 'recap') {
      const names = [...new Set(d.upcoming.map((b) => b.task.title))];
      lines.push(
        d.tomorrowMinutes
          ? l('Tomorrow', 'غدًا') +
              ' · ' +
              names.join(l(', ', '، ')) +
              ' · ' +
              d.tomorrowMinutes +
              min +
              ' · ' +
              clock(d.upcoming[0].at) +
              '–' +
              clock(d.upcoming.at(-1)!.end)
          : l('No sessions scheduled tomorrow.', 'لا توجد جلسات غدًا.'),
      );
    }
    if (d.sessions.length) {
      lines.push(
        d.todayMinutes +
          min +
          l(' planned today. ', ' مجدولة اليوم. ') +
          (d.conflicts.length
            ? l('Last scheduled block ends at ', 'تنتهي آخر جلسة في ')
            : l('Finish by ', 'تنتهي في ')) +
          clock(d.finish!) +
          '.',
      );
    }
    if (d.upcomingDeadlines.length && intent !== 'recap') {
      lines.push(
        l('Next deadline', 'أقرب موعد') +
          ' · ' +
          d.upcomingDeadlines[0].title +
          ' · ' +
          due(d.upcomingDeadlines[0]),
      );
      for (const t of d.upcomingDeadlines.slice(1, 5))
        lines.push(t.title + ' · ' + remaining(v, t) + min + ' · ' + due(t));
      if (d.blocks.length)
        lines.push(
          l('Start with ', 'ابدأ بـ ') +
            d.blocks[0].task.title +
            ' · ' +
            dayName(d.blocks[0].date, d.today, ar) +
            ' · ' +
            clock(d.blocks[0].at),
        );
    }
  }
  if (d.fix || intent === 'delay' || intent === 'brief' || intent === 'changes') {
    const start = lastStart(v, d);
    if (start !== undefined) {
      const delayed = !d.fix && d.sessions[0] && start > d.sessions[0].at;
      const last = delayed
        ? arrange(v.journal, v.jobs, { day: d.today, minute: start })
            .blocks.filter((b) => b.date === d.today)
            .at(-1)
        : undefined;
      if (last && last.end !== d.finish)
        lines.push(
          l('Latest safe start ', 'آخر بداية ممكنة ') +
            clock(start) +
            l(' · You’d finish at ', ' · عندها تنتهي في ') +
            clock(last.end) +
            '.',
        );
      else
        lines.push(
          l('Start by ', 'ابدأ بحلول ') +
            clock(start) +
            l(' to stay on track.', ' لتنجز عملك في الوقت المحدد.'),
        );
    }
  }
  if (!d.open.length && intent !== 'recap') lines.push(l('You have no open work.', 'لا مهام متبقية لديك.'));
  return lines.join('\n');
}

export function describeChange(before: Student, after: Student, ar: boolean) {
  const added = after.jobs.filter((t) => !before.jobs.some((old) => old.id === t.id));
  const changed = after.jobs.filter((t) =>
    before.jobs.some(
      (old) => old.id === t.id && (old.by !== t.by || old.due !== t.due || old.minutes !== t.minutes),
    ),
  );
  const removed = before.jobs.filter((t) => !after.jobs.some((next) => next.id === t.id));
  const pieces = [
    ...added.map((t) => (ar ? 'أُضيفت ' : 'Added ') + t.title + ' · ' + t.minutes + (ar ? ' د' : ' min')),
    ...changed.map((t) => (ar ? 'تغيّرت ' : 'Updated ') + t.title),
    ...removed.map((t) => (ar ? 'حُذفت ' : 'Removed ') + t.title),
  ];
  if (!pieces.length) return '';
  const was = dayFacts(before).finish,
    current = dayFacts(after),
    now = current.conflicts.length ? undefined : current.finish;
  if (was && now && was !== now)
    pieces.push((ar ? 'نهاية الدراسة ' : 'Finish ') + clock(was) + (ar ? ' إلى ' : ' → ') + clock(now));
  return pieces.join(' · ');
}
