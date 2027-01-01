import type { EventRun } from '../../plan';
import type { Localise } from '../../Presence';

export type Interval = {
  kind: 'study' | 'break';
  start: number;
  end: number;
  label: string;
  name: string;
};

export function intervals(group: EventRun, l: Localise) {
  const slots = group.slots;
  // These suggested steps belong to the whole 90-minute lab, never just one day of a split plan.
  const lab =
    group.task === 'lab' &&
    slots.length === 3 &&
    slots.every((s) => s.task.minutes === 90 && s.end - s.at === 30);
  const steps = lab ? [l('Analyze', 'تحليل'), l('Draft', 'كتابة'), l('Review', 'مراجعة')] : [];
  const parts: Interval[] = [];
  for (const [i, slot] of slots.entries()) {
    const previous = slots[i - 1];
    if (previous && previous.end < slot.at) {
      const label = l('Break', 'استراحة');
      parts.push({ kind: 'break', start: previous.end, end: slot.at, label, name: label });
    }
    const label = l('Session ', 'الجلسة ') + (i + 1);
    parts.push({ kind: 'study', start: slot.at, end: slot.end, label, name: steps[i] ?? label });
  }
  return parts;
}

export function durationLabels(parts: Interval[], l: Localise) {
  const breaks = parts.filter((p) => p.kind === 'break').map((p) => p.end - p.start);
  const total = parts.reduce((sum, p) => sum + (p.kind === 'study' ? p.end - p.start : 0), 0);
  const focus = l(total + ' min of focus', total + ' دقيقة تركيز');
  if (!breaks.length) return { focus };
  const minutes = breaks[0];
  if (!breaks.every((b) => b === minutes)) {
    const sum = breaks.reduce((a, b) => a + b);
    return { focus, rest: l(sum + ' min of breaks', sum + ' دقائق استراحة') };
  }
  const rest = l(
    minutes + (breaks.length === 1 ? ' min break' : ' min breaks'),
    (breaks.length === 1 ? 'استراحة ' : 'استراحات ') + minutes + ' دقائق',
  );
  return { focus, rest };
}
