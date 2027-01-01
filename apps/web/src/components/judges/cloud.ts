import { clock, type ClassResult } from '@murshid/core/compass';
import { studentSafety, unsafeResponse } from '../../lib/student-safety';
import { dayLabel, days, editedWeek, student, type Week } from './week';

// Only scripts/build-judges opts the hosted sample into this API.
export const hostedAI = process.env.NEXT_PUBLIC_JUDGES_AI === 'hosted';

export function studentFacts(week: Week, preview: boolean) {
  const plan = editedWeek(week);
  return {
    tasks: plan.open.length,
    conflicts: plan.conflicts.length,
    pendingReport: Number(student(week).access.teams && week.campus.work[0].recipients !== null),
    preview: Number(preview),
    slots: plan.blocks
      .slice(0, 6)
      .map((b) => days.indexOf(dayLabel(b.date, false)) + ' ' + clock(b.at) + '-' + clock(b.end)),
  };
}

export function classFacts(result: ClassResult) {
  return {
    minutes: result.minutes,
    day: days.indexOf(dayLabel(result.date, false)),
    fits: result.fits,
    total: result.total,
    withheld: result.unknown,
    ...(result.alternative && {
      alternativeDay: days.indexOf(dayLabel(result.alternative.date, false)),
      alternativeFits: result.alternative.fits,
    }),
  };
}

type Query = {
  role: 'student' | 'teacher' | 'admin';
  message: string;
  ar: boolean;
  facts: ReturnType<typeof studentFacts> | ReturnType<typeof classFacts> | Record<string, never>;
  previous?: string;
  schedule?: boolean;
};
export type Advice = {
  source: 'model' | 'safety' | 'offline' | 'limit';
  text: string;
  model?: string;
  proposal?: unknown;
};

export async function askJudge(
  query: Query,
  signal: AbortSignal,
  credentials: 'omit' | 'same-origin' = 'omit',
): Promise<Advice> {
  const blocked = studentSafety(query.message, query.ar);
  if (blocked) return { source: 'safety', text: blocked.text };
  try {
    const response = await fetch('/api/judge', {
      method: 'POST',
      credentials,
      redirect: 'error',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(query),
      signal:
        typeof AbortSignal.any === 'function'
          ? AbortSignal.any([signal, AbortSignal.timeout(19000)])
          : signal,
    });
    if (response.status === 429) return { source: 'limit', text: '' };
    if (!response.ok) throw Error('Unavailable');
    const data = await response.json();
    if (typeof data.text !== 'string' || !data.text.trim()) throw Error('Empty response');
    if (data.source === 'safety') return { source: 'safety', text: data.text };
    if (data.source !== 'model' || typeof data.model !== 'string') throw Error('Missing model');
    const unsafe = unsafeResponse(data.text, query.ar);
    if (unsafe) return { source: 'safety', text: unsafe.text };
    return {
      source: 'model',
      model: data.model,
      text: data.text,
      ...(query.schedule && query.role === 'student' && { proposal: data.proposal }),
    };
  } catch {
    return { source: 'offline', text: '' };
  }
}

export function adviceLabel(result: Advice | 'pending', ar: boolean) {
  if (result === 'pending') return ar ? 'يفكّر مرشد…' : 'Murshid is thinking…';
  switch (result.source) {
    case 'model':
      return result.model === 'gpt-6-luna' ? 'GPT-6 Luna' : result.model;
    case 'safety':
      return ar ? 'إرشادات السلامة' : 'Safety guidance';
    case 'limit':
      return ar
        ? 'بلغت التجربة حد الذكاء الاصطناعي · التخطيط محلي'
        : 'Demo AI limit reached · Using local planner';
    case 'offline':
      return ar ? 'تعذّر الاتصال · التخطيط محلي' : 'AI unavailable · Using local planner';
  }
}
