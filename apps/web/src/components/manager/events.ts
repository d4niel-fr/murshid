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
export function normalizeText(text: string) {
  return text
    .toLowerCase()
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[–—]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[ً-ْ]/g, '')
    .trim();
}
export function mentionedDay(s: string, now: Moment) {
  const iso = s.match(/\d{4}-\d\d-\d\d/)?.[0];
  if (iso) return Number.isFinite(Date.parse(iso)) && plusDay(iso, 0) === iso ? iso : undefined;
  if (/day after tomorrow|بعد غد/.test(s)) return plusDay(now.day, 2);
  if (/tomorrow|غدا|بكرة|بكرا/.test(s)) return plusDay(now.day, 1);
  const weekday = days.findIndex((d) => d.test(s));
  if (weekday !== -1)
    return plusDay(now.day, (weekday - new Date(now.day).getUTCDay() + 7) % 7 || (/next/.test(s) ? 7 : 0));
  if (/today|tonight|اليوم|الليلة/.test(s)) return now.day;
}
export function clockValue(h: string, min?: string, p?: string, morning = false) {
  let v = Number(h);
  if (v > 23 || (p && (v > 12 || !v)) || Number(min || 0) > 59) return NaN;
  if (p) v = (v % 12) + (/pm|مساء|^م$/.test(p) ? 12 : 0);
  else if (h.length === 1 && v >= 1 && v <= 9 && !morning) v += 12;
  return v * 60 + Number(min || 0);
}
/** This parser runs on device. A missing time is a suggestion, never a silent calendar write. */
export function readEvent(text: string, now: Moment): { draft: Event; exact: boolean } | null {
  const s = normalizeText(text);
  const request =
    /^(?:can|could|would) you (?:please )?(?:block|add|keep|protect|reserve)|^(?:i have|i've got|we have|عندي|لدي|احجز)/.test(
      s,
    );
  if (
    /^(what|why|how|can i|when|متى|ما |كيف)|\b(?:cancel|remove|delete|not going|don't|won't|isn't|can't|cannot)\b|إلغاء|احذف/.test(
      s,
    ) ||
    (/[?؟]/.test(s) && !request)
  )
    return null;
  const social =
    /dinner|party|birthday|practice|football|training|appointment|lunch|family|game|gym|busy|out with|swim|basketball|عشاء|غداء|عيد ميلاد|حفلة|تمرين|موعد|مشغول|تدريب/.test(
      s,
    );
  const iso = s.match(/\d{4}-\d\d-\d\d/)?.[0];
  const parsed = mentionedDay(s, now);
  if (iso && !parsed) return null;
  const date = parsed || now.day;
  const clean = (iso ? s.replace(iso, '') : s).replace(/[?؟]/g, ' ');
  const rx =
    /(?:^|\s)(\d{1,2})(?::([0-5]\d))?\s*(am|pm|صباحاً?|مساءً?|ص|م)?(?:\s*(?:-|to|until|till|إلى|الى)\s*(\d{1,2})(?::([0-5]\d))?\s*(am|pm|صباحاً?|مساءً?|ص|م)?)?(?=\s|[!.,،]|$)/;
  const m = clean.match(rx);
  if (!social && !(m && (m[4] || m[3] || m[2]) && /block|free|reserve|keep|حجز|احجز|عندي|لدي|have /.test(s)))
    return null;
  const convert = (h: string, min?: string, p?: string) => clockValue(h, min, p, /morning|صباح/.test(s));
  const start = m ? convert(m[1], m[2], m[3] || m[6]) : /lunch|غداء/.test(s) ? 780 : 1140;
  const duration = clean.match(/(?:for|لمدة)\s*(\d+)\s*(hour|hr|minute|min|ساعة|دقيقة)/);
  const end = m?.[4]
    ? convert(m[4], m[5], m[6] || m[3])
    : start + (duration ? Number(duration[1]) * (/min|دقيقة/.test(duration[2]) ? 1 : 60) : 60);
  const valid = Number.isFinite(start + end) && start >= 0 && end > start && end < 1440;
  const label =
    text
      .replace(iso || '\0', '')
      .replace(
        /^(?:(?:can|could|would) you (?:please )?)?(?:i have(?: to)?|i[’']ve got(?: to)?|we have(?: to)?|block(?: time for)?|reserve|protect|add|لدي|عندي|احجز)\s+/i,
        '',
      )
      .split(/\s+(?:at |from |tonight|today|tomorrow|every |on |[0-9٠-٩]|الساعة|من |غدا|اليوم)/i)[0]
      // "Football got moved to today" is about football, not an event called "Football got moved to"
      .replace(
        /\s+(?:(?:just|has|have|got|is|was|been)\s+)+(?:moved|rescheduled|changed|pushed)(?:\s+(?:up|back))?(?:\s+to)?$/i,
        '',
      )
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
