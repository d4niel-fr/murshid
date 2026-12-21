import { arrange, clock, priorityOf, type Priority, type Student, type Work } from '@murshid/core/compass';
import { answerFromPlan, dayName } from './day';
import { mentionedDay } from './events';
import type { Suggestion } from './student-intent';

export function priorityLabel(value: Priority, ar: boolean) {
  return (
    ar
      ? { asap: 'عاجلة', high: 'عالية', medium: 'متوسطة', low: 'منخفضة' }
      : { asap: 'ASAP', high: 'High', medium: 'Medium', low: 'Low' }
  )[value];
}

export function priorityReason(risk: { task: Work; minutes: number }, today: string, ar: boolean) {
  const { task, minutes } = risk;
  const due = dayName(task.due, today, ar) + ' · ' + clock(task.by);
  return ar
    ? `الترتيب حسب الأولوية وحدها سيقلّل وقت ${task.title} بمقدار ${minutes} د قبل التسليم · ${due}.`
    : `Sorting by priority alone would leave ${task.title} with ${minutes} min less before its deadline · ${due}.`;
}

export function priorityRequest(
  v: Student,
  s: string,
  ar: boolean,
  matches: Work[],
  open: Work[],
): Suggestion | undefined {
  const why =
    /\b(?:prioriti[sz]e|first|order|priority)\b.*\band why\b|\bwhy\b.*\b(first|before|ahead|later|priority|order|next|start with|prioriti[sz]e)\b|لماذا.*(?:أبدأ|أولا|ترتيب|الأولوية|قبل)|ليش.*(?:أبدأ|أول|قبل)/.test(
      s,
    );
  if (
    !why &&
    !/\b(prioriti[sz]e|deprioriti[sz]e|priority|priorities|asap|urgent)\b|أولوية|اولويه|أولويات|اولوية|عاجل/.test(
      s,
    )
  )
    return;
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  if (/\b(don't|do not|never|not)\b|لا (ت|أ)/.test(s))
    return { text: l('Nothing changed.', 'لم يتغير شيء.') };
  const date = mentionedDay(s, v.now);
  const targets = date ? matches.filter((t) => t.due === date) : matches;
  const describe = (w: Work) => w.title + ' · ' + dayName(w.due, v.now.day, ar) + ' · ' + clock(w.by);
  if (why && (matches.length || /prioriti[sz]e|priority|order|do first|أولوي|ترتيب/.test(s))) {
    const plan = arrange(v.journal, v.jobs, v.now);
    const first = plan.blocks.find((b) => b.date === (date ?? v.now.day));
    if (first) {
      const lines = [
        l('Start with ', 'ابدأ بـ ') +
          first.task.title +
          ' · ' +
          clock(first.at) +
          ' · ' +
          priorityLabel(priorityOf(v.journal, first.task), ar),
      ];
      const protectedTime =
        plan.priorityCost.find((c) => c.task.id === first.task.id) ??
        plan.priorityCost.find((c) => matches.some((t) => t.id === c.task.id));
      if (protectedTime) lines.push(priorityReason(protectedTime, v.now.day, ar));
      else {
        lines.push(
          l('Due ', 'التسليم ') + dayName(first.task.due, v.now.day, ar) + ' · ' + clock(first.task.by),
        );
        const rank = priorityOf(v.journal, first.task);
        if ((rank === 'asap' || rank === 'high') && !plan.shortfalls.length)
          lines.push(
            l(
              'Its priority can move it up while the other deadlines still fit.',
              'يمكن تقديمها حسب الأولوية مع الحفاظ على مواعيد التسليم الأخرى.',
            ),
          );
        const other = matches.find((t) => t.id !== first.task.id);
        const next = other && plan.blocks.find((b) => b.task.id === other.id);
        if (next)
          lines.push(next.task.title + ' · ' + dayName(next.date, v.now.day, ar) + ' · ' + clock(next.at));
      }
      return { text: lines.join('\n') };
    }
  }
  const read =
    /\b(what|which|why|should|list|show|tell|how|is|are|can i|could i|would it)\b|ما هي|ما (?:أ|ا)ولوية|وش |لماذا|اعرض|ماذا|هل /.test(
      s,
    ) && !/^(?:set|make|mark|change|raise|lower|اجعل|غيّر)/.test(s);
  const value: Priority | undefined = /\b(asap|urgent|highest|top priority|p1)\b|عاجل|قصوى/.test(s)
    ? 'asap'
    : /\b(low|lowest|deprioriti[sz]e|p4)\b|منخفض|ضعيف/.test(s)
      ? 'low'
      : /\b(medium|normal|regular|p3)\b|متوسط|عادي/.test(s)
        ? 'medium'
        : /\b(high|higher|prioriti[sz]e|p2)\b|عالي|مرتفعة/.test(s)
          ? 'high'
          : undefined;
  if (read || !value) {
    if (matches.length && !targets.length)
      return {
        text: l(
          'No matching deadline. Check the date in Work.',
          'لم أجد تسليمًا مطابقًا. تحقق من التاريخ في «مهامك».',
        ),
      };
    if (!matches.length && (!value || /prioriti[sz]e|أولوياتي|اولوياتي/.test(s))) {
      // Answer the request for a recommendation with the actual first
      // session, including a tighter due time that limits a promotion.
      const plan = arrange(v.journal, v.jobs, v.now);
      const targetDay = date ?? v.now.day;
      const first = plan.blocks.find((b) => b.date === targetDay);
      const deadlines = open.filter((w) => w.due === targetDay);
      if (targetDay !== v.now.day) {
        const lines = [
          first
            ? l('Start with ', 'ابدأ بـ ') +
              first.task.title +
              ' · ' +
              dayName(targetDay, v.now.day, ar) +
              ' · ' +
              clock(first.at)
            : l('No study sessions on that day.', 'لا توجد جلسات دراسة في ذلك اليوم.'),
        ];
        if (deadlines.length) lines.push(l('First deadline · ', 'أقرب موعد · ') + describe(deadlines[0]));
        for (const c of plan.shortfalls.filter((c) => c.task.due === targetDay))
          lines.push(c.task.title + ' · ' + c.minutes + l(' min short', ' د ناقصة'));
        return { text: lines.join('\n') };
      }
      const active = new Set(plan.blocks.filter((b) => b.date === targetDay).map((b) => b.task.id));
      const current = open
        .filter((w) => w.due === targetDay || active.has(w.id))
        .filter((t) => !plan.overdue.includes(t));
      return { text: answerFromPlan(v, 'brief', ar, undefined, current.slice(0, 5)) };
    }
    const items = matches.length
      ? targets
      : open.filter((w) => (!date || w.due === date) && priorityOf(v.journal, w) === value);
    if (!items.length && value)
      return { text: l('No tasks marked ', 'لا توجد مهام بأولوية ') + priorityLabel(value, ar) + '.' };
    return {
      text: [
        ...items.slice(0, 6).map((w) => describe(w) + ' · ' + priorityLabel(priorityOf(v.journal, w), ar)),
        l(
          'Priority moves flexible work earlier when deadlines still fit.',
          'تقدّم الأولوية المهام المرنة عندما يسمح وقت التسليم.',
        ),
      ].join('\n'),
    };
  }
  if (!targets.length)
    return {
      text: l('Which open task? Include its name and due date.', 'أي مهمة؟ اذكر اسمها وتاريخ تسليمها.'),
    };
  const choices = targets.map((w) => ({
    label: describe(w),
    proposal: {
      kind: 'priority' as const,
      id: w.id,
      before: priorityOf(v.journal, w),
      value,
    },
  }));
  const different = choices.filter((c) => c.proposal.before !== value);
  if (choices.length > 1 && !different.length)
    return {
      text:
        l('All matching dates are already set to ', 'كل المواعيد المطابقة لها الأولوية ') +
        priorityLabel(value, ar) +
        '.',
    };
  if (choices.length > 1)
    return {
      text: l('Which deadline do you mean?', 'أي موعد تسليم تقصد؟'),
      choices: different.slice(0, 7),
    };
  const proposal = choices[0].proposal;
  if (proposal.before === value)
    return {
      text: choices[0].label + ' · ' + l('Already set to ', 'الأولوية الحالية ') + priorityLabel(value, ar),
    };
  return {
    text: l(
      'Review the new order. The due date stays the same.',
      'راجع الترتيب الجديد. يبقى موعد التسليم كما هو.',
    ),
    proposal,
  };
}
