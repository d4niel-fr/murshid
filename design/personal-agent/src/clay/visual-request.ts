import { askPreview } from './request';
import { studentFacts, type Advice } from '@/components/judges/cloud';
import { arabicDays, days, type Week } from '@/components/judges/week';
import { studentSafety } from '@/lib/student-safety';
import { inferInsight, parseInsight, schedulingRequest, type InsightSpec } from './insights/spec';

// The live judges endpoint already handles a user message and one prior
// question. Ask it for a display choice. Accept two words, never executable
// markup, labels, quantities, links, arbitrary layouts or calendar operations.
const views = {
  StudyWeek: ['week', 'study'],
  FreeWeek: ['week', 'free'],
  StudyDay: ['timeline', 'study'],
  FreeDay: ['timeline', 'free'],
  Workload: ['workload', 'study'],
  Deadlines: ['deadlines', 'study'],
  Calendar: ['week', 'study'],
} as const;
const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .trim()
    .toLowerCase();

// This exact request about deadlines also matches the older broad pattern
// for private addresses. Preserve every other safety check, including extra text.
export function plannerLanguage(message: string) {
  return /^(?:ما هي |ما )?مواعيد التسليم[؟?]?$/.test(normalize(message)) ? 'متى موعد التسليم؟' : message;
}

export function viewFromModel(text: string): InsightSpec | undefined {
  const pair = normalize(text).replace(/[.!]$/, '').split(/\s+/);
  if (pair.length !== 2) return;
  const key = (Object.keys(views) as (keyof typeof views)[]).find((k) => k.toLowerCase() === pair[0]);
  if (!key) return;
  const day = days.findIndex((d, i) => normalize(d) === pair[1] || normalize(arabicDays[i]) === pair[1]);
  if (day < 0 && !['all', 'الكل', 'الجميع'].includes(pair[1])) return;
  const [kind, metric] = views[key];
  return parseInsight({ kind, metric, day });
}
function nameOf(spec: InsightSpec) {
  return Object.entries(views).find(([, v]) => v[0] === spec.kind && v[1] === spec.metric)?.[0];
}
const followup =
  /^(?:(?:and|what about|how about|same (?:but )?for|now|just|only|show me|for|on)\s+){0,2}(?:today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|the (?:whole )?week|all week|و?(?:ماذا عن |فقط )?(?:اليوم|غدا?|الليلة|الاثنين|الثلاثاء|الاربعاء|الخميس|الجمعة|السبت|الاحد|الاسبوع))[?؟!. ]*$/i;
const edit =
  /\b(?:can|could|would|will|should|may) (?:i|we|you) (?:still |also |please )?(?:do |fit |take |finish |plan |work |start |study (?:for |at |[a-z]+ (?:on|at))|practice |have (?:a|an) |make |help |put |find me |get |spend |squeeze |make room)|\b(?:fit|add|book|cancel|make|shift|move|reschedule|delete|postpone|reserve|block off|set aside|push|insert|change|arrange|skip|turn off|free up)\b|اضف|احجز|انقل|الغ |احذف|رتب لي|هل (?:يمكنني|اقدر) (?:ان |ا)?(?:ادرس|اذكر|اعمل|اضع)/i;
export type VisualRequest = { calendar?: boolean; fallback: InsightSpec; prior?: InsightSpec };
export function visualRequest(
  message: string,
  previous?: InsightSpec,
  priorCalendar = false,
): VisualRequest | undefined {
  message = plannerLanguage(message);
  const text = normalize(message);
  if (!text || message.length > 260 || studentSafety(message)) return;
  const graph =
    /\b(?:visuali[sz](?:e|ation)|chart|graph|breakdown|plot|day[- ]by[- ]day|show me (?:a |an )?(?:map|overview|picture))\b|رسم بياني|مخطط|توزيع|حسب اليوم/.test(
      text,
    );
  if (previous && followup.test(text)) {
    const day = days.findIndex(
      (d, i) => text.includes(d.toLowerCase()) || text.includes(normalize(arabicDays[i])),
    );
    const selected =
      day >= 0 ? day : /today|tonight|اليوم|الليلة/.test(text) ? 0 : /tomorrow|غد/.test(text) ? 1 : -1;
    const fallback: InsightSpec = { ...previous, day: selected };
    if (['week', 'timeline'].includes(previous.kind)) fallback.kind = selected < 0 ? 'week' : 'timeline';
    if (priorCalendar) return { fallback: { ...fallback, kind: 'week' }, prior: previous, calendar: true };
    return { fallback, prior: previous };
  }
  if (schedulingRequest(text)) return;
  if (
    edit.test(
      text.replace(
        /\bmake (?:me )?(?:a |an )?(?:bar |line |pie )?(?:chart|graph|plot|overview)\b/g,
        'show chart',
      ),
    )
  )
    return;
  // A question about a specific new appointment belongs with the planner.
  if (
    !graph &&
    /\b(?:after|before|until|starting|start at|around)\s*(?:[0-9]|[a-z]+ ?(?:am|pm)\b)|\b(?:[0-9]+[ -]?(?:mins?|minutes?|hours?|hrs?)) (?:of|for)\b|\b(?:if i|if we)\b|اذا (?:كان|عندي|بدا)/.test(
      text,
    )
  )
    return;
  const overall =
    /\b(?:where (?:does|is|will) (?:all )?my time (?:go|going)|(?:calendar|schedule|weekly|time) (?:breakdown|overview|split)|(?:chart|graph|plot|map|visuali[sz]e) (?:out )?(?:my|the|this) (?:whole |entire )?(?:calendar|schedule|week)\b|(?:break down|split|divide|categorize) (?:my|the) (?:calendar|time|schedule|week)|(?:calendar|time|week) (?:time )?(?:is |gets )?(?:split|divided|distributed)|how (?:will |does )?(?:my )?(?:week|time) (?:look|break down)|how (?:busy|full) (?:am i|is my (?:week|day|calendar)))\b|توزيع وقتي|كيف يتوزع وقتي|اين يذهب وقتي|تقسيم وقتي/.test(
      text,
    ) ||
    (graph &&
      /\b(?:classes|commute|travel|bus|routines?|categories|commitments)\b|روتين|التنقل|حصصي|تقويمي/.test(
        text,
      ));
  const unsupported =
    /\b(?:yesterday|last week|next week|past|month|year|did i|studied|spent|completed|grades?|marks?|scores?|sleep|income|earnings|money|calories|classmates?|another student|other students?)\b|الاسبوع (?:القادم|الماضي|الجاي)|امس|درست|ذاكرت|درجات|علامات|زملائي|الشهر|النوم/.test(
      text,
    );
  if (
    overall &&
    !unsupported &&
    !/\b(?:availability|free time|study time|study hours|free hours|time off|exam grades)\b|فراغ|الدراسة/.test(
      text,
    )
  ) {
    const named = days
      .map((d, i) => text.includes(d.toLowerCase()) || text.includes(normalize(arabicDays[i])))
      .flatMap((hit, i) => (hit ? [i] : []));
    const day =
      named.length === 1
        ? named[0]
        : /today|tonight|اليوم|الليلة/.test(text)
          ? 0
          : /tomorrow|غد/.test(text)
            ? 1
            : -1;
    return { calendar: true, fallback: { kind: 'week', metric: 'study', day } };
  }
  if (unsupported) return;
  let fallback = inferInsight(message);
  if (
    !fallback &&
    graph &&
    !/\b(?:month|next week|last week|year|studied|completed|spent|yesterday|grades?|marks?|weight|sleep|another student|classmates?|score|income|earnings|money|calories)\b|درجات|علامات|زملائي|القادم|الماضي|الشهر|درست|ذاكرت|امس/.test(
      text,
    ) &&
    /\b(?:study|studying|week|activity|time|tasks?|planner|schedule|subject|busy|homework|focus|free|space|load|availability|calendar|my day|my evenings?)\b|وقتي|جدولي|وقت|فراغ|دراس|مذاكر|اسبوع|مهامي/.test(
      text,
    )
  ) {
    fallback = {
      kind: 'week',
      metric: /\b(?:free|availability|space|open)\b|فراغ|متاح/.test(text) ? 'free' : 'study',
      day: -1,
    };
  }
  return fallback ? { fallback } : undefined;
}

export function chartQuery(w: Week, message: string, ar: boolean, prior?: InsightSpec, calendar = false) {
  const instruction =
    'Pick a view for my previous question. Calendar=all scheduled time or its split. StudyWeek/StudyDay=study only. FreeWeek/FreeDay=open hours. Or Workload, Deadlines, Other. Reply with just the label and English weekday or All.';
  const context = prior
    ? ' Last chart ' + (calendar ? 'Calendar' : nameOf(prior)) + ' ' + (days[prior.day] || 'All') + '.'
    : '';
  return {
    role: 'student' as const,
    ar,
    message: instruction + context,
    previous: message,
    facts: studentFacts(w, false),
  };
}
export type SelectedView = {
  advice?: Advice;
  calendar?: boolean;
  spec?: InsightSpec;
  selectedBy: 'model' | 'local' | 'blocked';
};
export async function selectView(
  w: Week,
  message: string,
  ar: boolean,
  request: VisualRequest,
  signal: AbortSignal,
  online: boolean,
  ask: typeof askPreview = askPreview,
): Promise<SelectedView> {
  message = plannerLanguage(message);
  const stopped = studentSafety(message, ar);
  if (stopped) return { advice: { source: 'safety', text: stopped.text }, selectedBy: 'blocked' };
  if (!online || signal.aborted)
    return { spec: request.fallback, calendar: request.calendar, selectedBy: 'local' };
  const advice = await ask(chartQuery(w, message, ar, request.prior, request.calendar), signal);
  if (signal.aborted) return { selectedBy: 'blocked' };
  if (advice.source === 'safety') return { advice, selectedBy: 'blocked' };
  const selected = advice.source === 'model' ? viewFromModel(advice.text) : undefined;
  // If a day was explicit, never replace it with a guessed day. A single-day
  // question may refer to a different view of the previous response.
  const calendar = !!selected && /^calendar\s/i.test(advice.text.trim());
  const safe =
    selected &&
    (request.fallback.day < 0 || request.fallback.day === selected.day) &&
    (calendar === !!request.calendar ||
      (calendar &&
        !request.calendar &&
        request.fallback.kind === 'week' &&
        request.fallback.metric === 'study'));
  if (safe) return { advice: { ...advice, text: '' }, spec: selected, calendar, selectedBy: 'model' };
  return {
    advice: advice.source === 'model' ? undefined : advice,
    spec: request.fallback,
    calendar: request.calendar,
    selectedBy: 'local',
  };
}
