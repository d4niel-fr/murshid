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
export function readEvent(text: string, now: Moment): { draft: Event; exact: boolean } | null {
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
    /dinner|party|birthday|practice|football|training|appointment|lunch|family|game|gym|busy|out with|swim|basketball|عشاء|غداء|عيد ميلاد|حفلة|تمرين|موعد|مشغول|تدريب/.test(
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
  let start = m ? convert(m[1], m[2], m[3] || m[6]) : /lunch|غداء/.test(s) ? 780 : 1140;
  const duration = clean.match(/(?:for|لمدة)\s*(\d+)\s*(hour|hr|minute|min|ساعة|دقيقة)/);
  let end = m?.[4]
    ? convert(m[4], m[5], m[6] || m[3])
    : start + (duration ? Number(duration[1]) * (/min|دقيقة/.test(duration[2]) ? 1 : 60) : 60);
  if (m?.[4] && m[6] && Number.isFinite(start + end) && end <= start) {
    // "10 to 2pm" is 10:00, "11 to 1am" is 23:00: the start borrowed the end's am/pm, so try the other half
    if (!m[3]) {
      const flip = start >= 720 ? start - 720 : start + 720;
      if (flip < end || start < 720) start = flip;
    }
    // "11pm to 1am" crosses midnight: keep the evening free until the day ends
    if (end <= start) end = 1439;
  }
  const valid = Number.isFinite(start + end) && start >= 0 && end > start && end < 1440;
  const label =
    text
      .replace(iso || '\0', '')
      .split(/\s+(?:at |from |tonight|today|tomorrow|every |on |[0-9٠-٩]|الساعة|من |غدا|اليوم)/i)[0]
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
