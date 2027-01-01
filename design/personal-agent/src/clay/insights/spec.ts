import { normalizeText } from '@/components/manager/events';
import { studentSafety } from '@/lib/student-safety';
import { dates } from '../../plan';

export type InsightMetric = 'study' | 'free';
export type InsightSpec = {
  kind: 'week' | 'timeline' | 'workload' | 'deadlines';
  metric: InsightMetric;
  /** Monday = 0 through Sunday = 6. -1 means the whole week, or today for a timeline. */
  day: number;
};

// A model selects a view, never the data, an action, a label or a URL.
export function parseInsight(value: unknown): InsightSpec | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const keys = Object.keys(value);
  if (keys.length !== 3 || !keys.every((k) => k === 'kind' || k === 'metric' || k === 'day')) return;
  const { kind, metric, day } = value as Record<string, unknown>;
  if (kind !== 'week' && kind !== 'timeline' && kind !== 'workload' && kind !== 'deadlines') return;
  if (metric !== 'study' && metric !== 'free') return;
  if (metric === 'free' && (kind === 'workload' || kind === 'deadlines')) return;
  if (typeof day !== 'number' || !Number.isInteger(day) || day < -1 || day >= dates.length) return;
  return { kind, metric, day };
}

const weekdays = [
  /\b(?:mon(?:day)?|today|tonight|this evening)\b|الاثنين|اليوم|الليلة/,
  /\b(?:tue(?:s(?:day)?)?|tomorrow)\b|الثلاثاء|(?:^|\s)(?:غدا?|الغد|بكر[اةه])(?=$|[^\p{L}])/u,
  /\bwed(?:nesday)?\b|الاربعاء/,
  /\bthu(?:rs?(?:day)?)?\b|الخميس/,
  /\bfri(?:day)?\b|الجمعة/,
  /\bsat(?:urday)?\b|السبت/,
  /\bsun(?:day)?\b|الاحد/,
];

function selectedDays(text: string) {
  const iso = text.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  if (iso) return dates.includes(iso) ? [dates.indexOf(iso)] : undefined;
  const s = text.replace(/day after tomorrow|بعد غدا?/g, 'wednesday');
  return weekdays.flatMap((rx, day) => (rx.test(s) ? [day] : []));
}

// The display-only question sent to the model cannot schedule anything.
// When a message asks for a slot or for advice, keep the full request on
// the planner route even if it also mentions a chart, a day or an assignment.
export function schedulingRequest(message: string) {
  const s = message.replace(
    /\bmake (?:me )?(?:a |an )?(?:bar |pie |line )?(?:chart|graph|plot|overview)\b/g,
    'show chart',
  );
  const duration =
    /\b(?:\d+(?:\.\d+)?|an?|one|two|three|half an?|a quarter of an?)[ -]?(?:mins?|minutes?|hours?|hrs?)\b|(?:[0-9٠-٩]+|نصف|ربع)\s*(?:دقيق|ساع)/.test(
      s,
    );
  const asksForTime =
    /\b(?:give (?:me|us)|find (?:me |us )?|need|want|have|spare|take|allow|can (?:we|i) get|could (?:we|i) get)\s+(?:about |around |another |at least |some |just )?(?:\d|an? |one |two |three |half |time\b)|\b(?:mins?|minutes?|hours?|hrs?) (?:free |open )?(?:to|for|of|so)\b|لاتمرن|للتدريب|تخصيص|لتدريب|عندي/.test(
      s,
    );
  return (
    (duration && asksForTime) ||
    /\b(?:slot (?:me )?in|pencil (?:me )?in|carve out|squeeze in|switch|bring forward|push back|make room|slot for|fit in|set up|allocate|put aside|block off|work around|help me|how (?:can|do|should) i|what can you do)\b|خصص|احجز|افسح|رتب لي|وين احط/.test(
      s,
    ) ||
    /\b(?:do i have|is there|got|need|find|want|any|give me) (?:some |enough |any |free )?(?:room|time|space|a slot) (?:for|to)\b/.test(
      s,
    ) ||
    /\b(?:add|move|shift|swap|postpone|delay|reschedule|cancel|remove|delete|change|edit|undo|accept|approve|save|reserve|protect|keep|book|block out|free up|set aside|make time|don't|do not|instead)\b/.test(
      s,
    ) ||
    /\b(?:plan|schedule)\s+(?:me|an?|some|time|my (?:session|report|essay|homework|revision)|\d+)\b/.test(
      s,
    ) ||
    /\b(?:can|could|should|would|will) (?:i|we|you) (?:please )?(?:study|start|finish|fit|do|make (?!.*\b(?:chart|graph|plot)\b)|work on|plan|schedule|block|set|try|take)\b/.test(
      s,
    ) ||
    /اضف|انقل|غير لي|اجل لي|احجز|الغ |احذف|بدل|عدل |خطط|جدول لي|وافق|هل (?:يمكنني|اقدر|استطيع) (?:ان )?(?:ادرس|اذاكر)/.test(
      s,
    )
  );
}

// Stay out of the planner's way on edits, follow-ups, safety replies and
// unsupported periods. A request to see two days can use the whole-week chart.
export function inferInsight(message: string): InsightSpec | undefined {
  if (!message || studentSafety(message)) return;
  const s = normalizeText(message.normalize('NFKC'))
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ـ/g, '')
    .replace(/\s+/g, ' ');
  if (
    schedulingRequest(s) ||
    /\b(?:yesterday|last week|next week|month|year|did i study|studied|spent|completed|grades?|marks?|scores?|weight|sleep|income|earnings|money|calories|classmates?|another student|other students?|my class|our class)\b/.test(
      s,
    ) ||
    /الاسبوع (?:القادم|الماضي|الجاي)|امس|درست|ذاكرت|درجات|علامات|زملائي|الشهر|النوم/.test(s)
  )
    return;
  const days = selectedDays(s);
  if (!days) return;
  const day = days.length === 1 ? days[0] : -1;
  const ask =
    /\b(?:show|chart|graph|plot|compare|visuali[sz]e|draw|breakdown|break down|distribution|what|when|which|where|how|do i|am i|is there|any|list|give|tell|display|analyse|analyze|summari[sz]e|overview|summary|analytics|insights|stats|busiest|lightest|heaviest|freest)\b|[?؟]|ارني|وريني|اعرض|وضح|رسم|مخطط|احصا|تحليل|حلل|كم|متى|كيف|ماذا|شو|اي يوم|قارن|توزيع|ملخص/.test(
      s,
    );
  const due =
    /\b(?:due|deadlines?|hand in|handing in|submissions?|submit|turn in|overdue)\b|تسليم|استحقاق|اخر موعد/.test(
      s,
    );
  const free =
    /\b(?:free|freest|open|available|availability|spare|unbooked|gaps?|room|time (?:do i have )?left|how much time do i have|space)\b|فراغ|فاض[يى]|متاح|فارغ|شاغر|وقت حر|فرص للمذاكرة|لدي وقت/.test(
      s,
    );
  const workload =
    /\b(?:by (?:subject|task|assignment|class|course)|per (?:subject|task|assignment|class|course)|each (?:subject|task|assignment|class|course)|taking (?:up )?(?:the )?most|assignments?|subjects?|tasks?|homework)\b|حسب (?:المادة|المواد|المهام|المهمة|الواجب)|لكل (?:مادة|مهمة|واجب)|المواد|مهامي|واجباتي/.test(
      s,
    );
  const study =
    /\b(?:study|studying|focus|studies|revision|workload|hours?|minutes?|calendar|plan|schedule|sessions?|blocks?|busy|busiest|lightest|heaviest|packed|rhythm|week|weekly|weekdays?|evenings?|timeline|analytics|insights|stats)\b|دراس|مذاكر|اذاكر|ادرس|عبء|ضغط|انشغال|مشغول|ساعة|ساعات|وقتي|اسبوع|خطة|خطتي|جدولي|احصا|جلسات/.test(
      s,
    );
  const brief =
    /^(?:(?:my|weekly|upcoming|this|show me) )?(?:deadlines?|workload|study (?:time|hours)|free time|availability|timeline|analytics|stats|insights|مواعيد التسليم|وقت الفراغ|اوقات الفراغ|عبء الدراسة|ساعات الدراسة|جدولي)(?:$|[ .!])/.test(
      s,
    );
  const comparison = days.length > 1 && /\bcompare\b|قارن/.test(s);
  if ((!ask && !brief) || !(due || free || workload || study || comparison)) return;

  if (due) return { kind: 'deadlines', metric: 'study', day };
  const compareDays =
    /\b(?:per day|by day|each day|daily|day by day|across|busiest|lightest|heaviest|freest|which day|what day)\b|كل يوم|حسب اليوم|يوميا|اي يوم|ايام الاسبوع/.test(
      s,
    );
  if (workload && !free && !compareDays) return { kind: 'workload', metric: 'study', day };
  const timeline = day >= 0 || /\b(?:timeline|tonight|right now)\b|خط زمني|الان/.test(s);
  return {
    kind: timeline && !compareDays ? 'timeline' : 'week',
    metric: free ? 'free' : 'study',
    day,
  };
}
