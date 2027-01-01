import type { InsightDay } from './data';

// Keep the origin at zero and use the same minute scale for all seven days.
// The model contains only minutes from the selected plan.
export function weekScale(days: InsightDay[]) {
  const peak = Math.max(0, ...days.map((day) => day.study + day.free));
  const step = [5, 10, 15, 30, 60, 120, 180, 240, 360].find((n) => peak <= n * 4) ?? 360;
  const count = Math.max(1, Math.ceil(peak / step));
  return {
    max: step * count,
    ticks: Array.from({ length: count + 1 }, (_, i) => step * (count - i)),
  };
}

// A row is a fixed length of time, even if the last interval ends early.
// Split crossing blocks only in the drawing. Keep the exact sessions intact
// for the adjacent schedule and its accessible text.
export function timeRows(day: InsightDay) {
  const span = day.end - day.start;
  const step = Math.min(span, 60 * Math.ceil(span / 240));
  const rows = [];
  for (let start = day.start; start < day.end; start += step) {
    const end = Math.min(day.end, start + step);
    const parts = day.parts.flatMap((part) => {
      const minutes = Math.min(part.end, end) - Math.max(part.start, start);
      return minutes > 0 ? [{ kind: part.kind, minutes }] : [];
    });
    rows.push({ start, end, step, parts });
  }
  return rows;
}

export function longestOpening(day: InsightDay) {
  return day.parts.reduce<InsightDay['parts'][number] | undefined>((best, part) => {
    if (part.kind !== 'free') return best;
    return !best || part.end - part.start > best.end - best.start ? part : best;
  }, undefined);
}
