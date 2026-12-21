import { clock, occurs, type Student } from '@murshid/core/compass';
import { answerFromPlan, dayName, remaining, type dayFacts, type Question } from './day';
import { mentionedDay } from './events';

// A question about a date is not a request to move anything onto that date.
// Use the same blocks and deadlines as Today, even when the AI is locked.
export function calendarQuestion(
  v: Student,
  d: ReturnType<typeof dayFacts>,
  s: string,
  ar: boolean,
  intent?: Question,
) {
  if (intent && !['brief', 'next', 'load'].includes(intent)) return;
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  const min = l(' min', ' د');
  const question =
    /[?؟]|\b(?:any|what|which|when|do i|can i|show me|how much)\b|متى|وش |ما |ماذا|كم |هل /.test(s);
  if (
    !question ||
    /\b(?:add|split|around it|(?:block|reserve|protect) (?:time|a|my)|schedule (?:a|an)|plan (?:a|an|my) (?:new|\d+))\b|أضف|وزع|احجز/.test(
      s,
    )
  )
    return;
  const available = s.match(
    /(?:\b(?:have|got|spare|free for|only)|عندي|معي)\s+(?:(?:about|just|only) )?(\d{1,3})\s*(?:minutes?|mins?|دقيقة|دقائق)/,
  );
  if (
    available &&
    Number(available[1]) > 0 &&
    !/\b(?:due|deadline|left|remain|of|on|for) (?:my|the|[a-z])|تسليم/.test(s)
  ) {
    if (d.conflicts.length || d.overdue.length || !d.blocks.length) return answerFromPlan(v, 'next', ar);
    const first = d.blocks[0];
    const n = Math.min(Number(available[1]), first.end - first.at);
    const when = dayName(first.date, d.today, ar);
    const lines = [
      l('Next study time', 'وقت الدراسة التالي') +
        ' · ' +
        first.task.title +
        ' · ' +
        when +
        ' · ' +
        clock(first.at) +
        '–' +
        clock(first.at + n),
      n +
        min +
        ' · ' +
        (n < first.end - first.at
          ? l('Pause the timer and save those minutes.', 'أوقف المؤقت مؤقتًا واحفظ هذه الدقائق.')
          : l('You can finish this session.', 'يمكنك إكمال هذه الجلسة.')),
    ];
    if (first.date !== d.today || first.at > v.now.minute)
      lines.push(l('This keeps your current hours and commitments.', 'هذا يحافظ على ساعاتك والتزاماتك.'));
    return lines.join('\n');
  }
  const date = mentionedDay(s, v.now);
  if (!date) return;
  const due = /\b(?:due|deadlines?)\b|تسليم|موعد واجب/.test(s);
  if (
    /\b(?:i have|i've got|we have|i need to)\b|^عندي/.test(s) &&
    !due &&
    !/\b(?:do|will|can|what) i have\b|\bwhat\s+(?:do|will)\b|وش عندي/.test(s)
  )
    return;
  const morning = /morning|الصبح|صباح/.test(s);
  if (due) {
    const tasks = d.upcomingDeadlines.filter((t) => t.due === date && (!morning || t.by < 720));
    if (date === d.today && !morning) {
      if (!tasks.length && !d.overdue.some((t) => t.due === date))
        return l('Nothing due today.', 'لا يوجد تسليم اليوم.') + '\n' + answerFromPlan(v, 'brief', ar);
      // The usual morning briefing also explains what else to work on today.
      return;
    }
    const label = dayName(date, d.today, ar) + (morning ? l(' morning', ' صباحًا') : '');
    const lines = tasks.length
      ? [
          l('Due', 'التسليم') + ' · ' + label,
          ...tasks.map((t) => t.title + ' · ' + clock(t.by) + ' · ' + remaining(v, t) + min),
        ]
      : [l('Nothing due', 'لا يوجد تسليم') + ' · ' + label + '.'];
    if (date === d.tomorrow && tasks.some((t) => t.by <= v.journal.prefs.start)) {
      lines.push(
        l('Your study hours start at ', 'تبدأ ساعات الدراسة في ') +
          clock(v.journal.prefs.start) +
          l('. Plan for the early deadline tonight.', '. خصّص وقتًا الليلة للتسليم المبكر.'),
      );
    }
    if (d.conflicts.length) lines.push(answerFromPlan(v, 'next', ar));
    return lines.join('\n');
  }
  if (
    date === d.today ||
    !/\b(?:what(?:'s| is)? (?:on|do i have|have i got|should i do)|start|schedule|sessions?|study time|plan for|free|busy)\b|جدول|أبدأ|ابدأ|جلس|وش عندي|مذاكر/.test(
      s,
    )
  )
    return;
  const list = [
    ...d.blocks.filter((b) => b.date === date).map((b) => ({ label: b.task.title, at: b.at, end: b.end })),
    ...v.journal.holds
      .filter((h) => occurs(h, date))
      .map((h) => ({ label: h.label + l(' (protected)', ' (وقت خاص)'), at: h.start, end: h.end })),
  ]
    .filter((b) => !morning || b.at < 720)
    .sort((a, b) => a.at - b.at);
  const lines = [dayName(date, d.today, ar) + (morning ? l(' morning', ' صباحًا') : '')];
  if (list.length) lines.push(...list.map((b) => b.label + ' · ' + clock(b.at) + '–' + clock(b.end)));
  else lines.push(l('No sessions or commitments scheduled.', 'لا توجد جلسات أو التزامات مجدولة.'));
  if (d.conflicts.length) lines.push(answerFromPlan(v, 'next', ar));
  return lines.join('\n');
}
