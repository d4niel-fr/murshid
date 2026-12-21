import { allHolds, clock, occurs, plusDay, type Student } from '@murshid/core/compass';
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
  const due = /\b(?:due|deadlines?)\b|تسليم|موعد واجب|واجباتي/.test(s);
  const wantsPlan = /\b(?:start|finish|first task|do first|begin|how long)\b|أبدأ|ابدأ|أنتهي|أخلص/.test(s);
  const spansDays = /\b(?:today|tonight)\b|اليوم|الليلة/.test(s) && /\btomorrow\b|غدا|بكرة/.test(s);
  // Resolve multi-part questions as a briefing rather than letting the last
  // date consume the questions about today's deadlines and study times.
  if (due && date === d.tomorrow && (wantsPlan || spansDays)) {
    const morning = /tomorrow morning|غدا صباح|بكرة الصبح/.test(s);
    const tomorrow = d.upcomingDeadlines.filter((t) => t.due === date && (!morning || t.by < 720));
    const wanted = [...d.upcomingDeadlines.filter((t) => t.due === d.today), ...tomorrow];
    const lines = [answerFromPlan(v, 'brief', ar, undefined, wanted)];
    if (!tomorrow.length)
      lines.push(
        morning
          ? l('Nothing due tomorrow morning.', 'لا يوجد تسليم غدًا صباحًا.')
          : l('Nothing due tomorrow.', 'لا يوجد تسليم غدًا.'),
      );
    if (spansDays && !d.open.some((t) => t.due === d.today))
      lines.push(l('Nothing due today.', 'لا يوجد تسليم اليوم.'));
    return lines.join('\n');
  }
  if (/\b(?:class(?:es)?|lessons?|timetable)\b|حصتي|حصة|حصص|دروسي/.test(s) && !/\bdue\b|واجب|تسليم/.test(s)) {
    const lessons = allHolds(v.journal).filter((h) => h.lesson);
    const next = /\bnext\b|القادمة|الجاية/.test(s);
    for (let n = 0; n <= (date ? 0 : 14); n++) {
      const day = date ?? plusDay(v.now.day, n);
      const list = lessons
        .filter((h) => occurs(h, day) && ((!next && date) || day !== v.now.day || h.end > v.now.minute))
        .sort((a, b) => a.start - b.start);
      if (list.length) {
        return [
          dayName(day, v.now.day, ar),
          ...(next ? list.slice(0, 1) : list).map(
            (h) => h.label + ' · ' + clock(h.start) + '–' + clock(h.end),
          ),
        ].join('\n');
      }
    }
    return date && lessons.length
      ? l('No classes on that day.', 'لا حصص في ذلك اليوم.')
      : l(
          'No upcoming classes on file. Add a school timetable in Week → Calendars.',
          'لا حصص قادمة في الجدول. أضف جدول المدرسة من «الأسبوع» ثم «التقاويم».',
        );
  }
  if (!date) return;
  if (
    /\b(?:i have|i've got|we have|i need to)\b|^عندي/.test(s) &&
    !due &&
    !/\b(?:do|will|can|what) i have\b|\bwhat\s+(?:do|will)\b|وش عندي/.test(s)
  )
    return;
  const morning = /morning|الصبح|صباح/.test(s);
  const workToday =
    /\b(?:what(?:'s| is)? (?:do i (?:need|have) to|should i|can i|do i|have i got to) (?:work on|study|do|complete|finish|prepare)|what(?:'s| is) (?:my|the) (?:plan|workload)|how (?:much|many).*(?:homework|work|minutes|study))\b|مذاكر|علي أن أدرس|وش أدرس|وش عندي اليوم|واجباتي/.test(
      s,
    );
  if (date === d.today && !morning && (due || workToday)) {
    const onlyDue = due && !wantsPlan && (!workToday || /تسليم/.test(s));
    return answerFromPlan(v, onlyDue ? 'dueToday' : 'today', ar);
  }
  if (due) {
    const tasks = d.upcomingDeadlines.filter((t) => t.due === date && (!morning || t.by < 720));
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
    (date === d.today && !/\bbusy|appointment|protected|commitment|calendar\b|تقويم|مشغول/.test(s)) ||
    !/\b(?:what(?:'s| is)? (?:on|do i have|have i got|should i do)|start|schedule|sessions?|study time|plan for|free|busy)\b|جدول|أبدأ|ابدأ|جلس|وش عندي|مذاكر/.test(
      s,
    )
  )
    return;
  const list = [
    ...d.blocks.filter((b) => b.date === date).map((b) => ({ label: b.task.title, at: b.at, end: b.end })),
    ...allHolds(v.journal)
      .filter((h) => occurs(h, date))
      .map((h) => ({
        label: h.label + (h.lesson ? l(' (class)', ' (حصة)') : l(' (protected)', ' (وقت خاص)')),
        at: h.start,
        end: h.end,
      })),
  ]
    .filter((b) => !morning || b.at < 720)
    .sort((a, b) => a.at - b.at);
  const lines = [dayName(date, d.today, ar) + (morning ? l(' morning', ' صباحًا') : '')];
  if (list.length) lines.push(...list.map((b) => b.label + ' · ' + clock(b.at) + '–' + clock(b.end)));
  else lines.push(l('No sessions or commitments scheduled.', 'لا توجد جلسات أو التزامات مجدولة.'));
  if (d.conflicts.length) lines.push(answerFromPlan(v, 'next', ar));
  return lines.join('\n');
}
