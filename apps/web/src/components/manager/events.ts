import { plusDay, type Moment, type Hold } from '@murshid/core/compass';
type Event = Omit<Hold, 'id'>;
const days = [
  /sunday|الأحد|الاحد/,
  /monday|الإثنين|الاثنين/,
  /tuesday|الثلاثاء/,
  /wednesday|الأربعاء/,
  /thursday|الخميس/,
  /friday|الجمعة/,
  /saturday|السبت/,
];
/** This parser runs on device. A missing time is a suggestion, never a silent calendar write. */
export function readEvent(raw: string, now: Moment): { draft: Event; exact: boolean } | null {
  const text = expand(raw);
  const s = text
    .toLowerCase()
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[–—]/g, '-');
  if (
    /^(what|why|how|can i|when|متى|ما |كيف)|\?|؟|cancel|remove|delete|not going|don't|won't|إلغاء|احذف/.test(
      s.trim(),
    )
  )
    return null;
  const social =
    /dinner|party|birthday|practice|football|training|appointment|lunch|family|game|gym|busy|out with|swim|basketball|coming over|guests|wedding|concert|match|meeting|visit|trip|tuition|lesson|doctor|dentist|clinic|prayer|iftar|majlis|cousin|friend|movie|cinema|event|عشاء|غداء|عيد ميلاد|حفلة|حفل|زفاف|عرس|زيارة|طبيب|دكتور|مباراة|تمرين|موعد|مشغول|تدريب|درس خصوصي/.test(
      s,
    );
  let date = now.day;
  const weekday = days.findIndex((d) => d.test(s));
  const iso = s.match(/\d{4}-\d\d-\d\d/)?.[0];
  if (iso) {
    if (!Number.isFinite(Date.parse(iso)) || plusDay(iso, 0) !== iso) return null;
    date = iso;
  } else if (/tomorrow|غداً|غدا|بكرة/.test(s)) date = plusDay(date, 1);
  else if (weekday !== -1)
    date = plusDay(date, (weekday - new Date(date).getUTCDay() + 7) % 7 || (/next/.test(s) ? 7 : 0));
  const clean = iso ? s.replace(iso, '') : s;
  const rx =
    /(?:^|\s)(\d{1,2})(?::([0-5]\d))?\s*(am|pm|صباحاً?|مساءً?|ص|م)?(?:\s*(?:-|to|until|till|إلى|الى)\s*(\d{1,2})(?::([0-5]\d))?\s*(am|pm|صباحاً?|مساءً?|ص|م)?)?(?=\s|[!.,،]|$)/;
  const m = clean.match(rx);
  if (!social && !(m && (m[4] || m[3] || m[2]) && /block|free|reserve|keep|حجز|احجز|عندي|لدي|have /.test(s)))
    return null;
  const convert = (h: string, min: string | undefined, p: string | undefined) => {
    let v = Number(h);
    if (v > 23 || (p && v > 12)) return NaN;
    if (p) v = (v % 12) + (/pm|م/.test(p) ? 12 : 0);
    else if (h.length === 1 && v >= 1 && v <= 10 && !/morning|صباح/.test(s)) v += 12;
    return v * 60 + Number(min || 0);
  };
  const start = m ? convert(m[1], m[2], m[3] || m[6]) : /lunch|غداء/.test(s) ? 780 : 1140;
  const duration = clean.match(/(?:for|لمدة)\s*(\d+)\s*(hour|hr|minute|min|ساعة|دقيقة)/);
  let end = m?.[4]
    ? convert(m[4], m[5], m[6] || m[3])
    : start + (duration ? Number(duration[1]) * (/min|دقيقة/.test(duration[2]) ? 1 : 60) : 60);
  // "from 7 to 11" in the evening ends at 23:00, not 11:00
  if (m?.[4] && !(m[6] || m[3]) && end <= start && end + 720 < 1440) end += 720;
  const valid = Number.isFinite(start + end) && start >= 0 && end > start && end < 1440;
  const label =
    text
      .replace(iso || '\0', '')
      .split(/\s+(?:at |from |tonight|today|tomorrow|every |on |this |next |(?:sun|mon|tues|wednes|thurs|fri|satur)day|[0-9٠-٩]|الساعة|من |غدا|اليوم|يوم |مساء|صباح|الأحد|الاحد|الإثنين|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|السبت)/i)[0]
      .trim()
      .slice(0, 100) || text.slice(0, 100);
  return {
    draft: {
      date,
      label,
      start: valid ? start : 1140,
      end: valid ? end : 1200,
      weekly: /every |weekly|كل /.test(s),
    },
    exact: !!(
      valid &&
      m &&
      (m[4] || m[3] || m[2] || /at |الساعة/.test(clean)) &&
      !(now.day === date && start < now.minute) &&
      date >= now.day
    ),
  };
}

/** A short, readable event title from what the student typed ("football got moved to wednesday" → "Football"). */
export function tidyLabel(raw: string) {
  const words = raw
    .replace(/(?:^|\s)(?:عندي|لدي|يوم|سأذهب إلى|سأذهب|سوف)(?=\s|$)/g, ' ')
    .replace(/\b(?:so i cant study then|so i can'?t study|i can'?t study|got|has been|was|is|are|i have|i've got|there's|now|evening|night|morning|afternoon|moved|moving|move|changed|changing|change|rescheduled|shifted|to|on|at|from|until|till|this|next|every|my|the|a|an|tonight|today|tomorrow)\b/gi, ' ')
    .replace(/\b(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thurs|fri|sat)\b/gi, ' ')
    .replace(/[0-9:.–-]+\s*(?:am|pm)?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const label = words || raw.trim();
  return label.charAt(0).toUpperCase() + label.slice(1, 60);
}

/** Self-harm, wanting to die, abuse or bullying: answered with people who can help, never with the planner. */
export const CRISIS =
  /\b(?:suicid\w*|kill(?:ing)? my ?self|end (?:it all|my life)|want(?:ed)? to die|wanna die|(?:don'?t|do not) want to (?:live|be here|exist|wake up)|hurt(?:ing)? my ?self|harm(?:ing)? my ?self|self[- ]?harm|cut(?:ting)? my ?self|no point (?:in )?(?:living|anymore)|(?:don'?t|do not) see the point|better off without me|can'?t go on)\b|انتحار|انتحر|أقتل نفسي|اقتل نفسي|أؤذي نفسي|اؤذي نفسي|أذية نفسي|لا أريد أن أعيش|لا اريد ان اعيش|لا أريد العيش|أريد أن أموت|اريد ان اموت|أتمنى الموت/i;
export const HARMED =
  /\b(?:bull(?:y|ies|ied|ying)|being hit|hits me|hit me|hurts me|hurting me|hurt me|beat(?:s|ing)? me|abus\w*|touch(?:ed|es|ing) me|threaten\w*|scared to go (?:home|to school)|afraid to go (?:home|to school)|unsafe|(?:don'?t|do not|never) feel safe|not safe|scared of (?:him|her|them|my \w+)|share (?:my )?(?:photos?|pics?|pictures?|images?|videos?|nudes)|send (?:me |him |them )?(?:photos?|pics?|nudes)|leak (?:my )?(?:photos?|pics?)|blackmail\w*|sextort\w*|groom\w*|keep it (?:a )?secret|told me not to tell|older (?:boys?|guys?|man|men) (?:keep )?(?:messag|text|dm)\w*)\b|تنمر|يتنمر|يتنمرون|يضربني|يضربونني|يؤذيني|تحرش|يهددني|يبتزني|ابتزاز|صوري|لا أشعر بالأمان|لست بأمان|خائف من الذهاب|أخاف الذهاب/i;
/** Low mood, not crisis: answered with kindness, a check-in offer and a trusted adult, never with the planner. */
export const LOW =
  /\b(?:giving up|give up on|feel like giving up|nothing i do is (?:good|right)|not good enough|hopeless|worthless|useless|hate myself|so sad|really sad|depressed|lonely|crying|can'?t do this anymore|can'?t cope|falling apart)\b|محبط|حزين|يائس|وحيد|أبكي|لا أستطيع الاستمرار/i;
/** Teen shorthand into words the parser knows. */
export const expand = (text: string) =>
  text
    .replace(/\b(?:tmrw|tmr|tmrrw|tomoz|2moro|2mrw)\b/gi, 'tomorrow')
    .replace(/\b(?:tonite|2nite)\b/gi, 'tonight')
    .replace(/\b(?:tdy)\b/gi, 'today')
    .replace(/\btill\b/gi, 'to')
    .replace(/\b(?:wknd)\b/gi, 'weekend');
