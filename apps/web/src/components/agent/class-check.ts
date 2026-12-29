import {
  checkClass,
  type Actor,
  type Campus,
  type CheckRequest,
  type ClassResult,
  type CheckReply,
  type Moment,
} from '@murshid/core/compass';

export type CheckHooks = { signal: AbortSignal; onReply: (r: CheckReply) => void; refresh?: boolean };
export type AskClass = (
  q: CheckRequest,
  hooks: CheckHooks,
) => Promise<{ result: ClassResult; cached: boolean }>;

// Each request in the offline sample starts an independent message task for
// every enrolled planner. The scheduler receives the private context inside
// its own closure. Only the reduced answer is passed to the teacher component.
function dispatch(run: () => void) {
  if (typeof MessageChannel === 'undefined') {
    queueMicrotask(run);
    return;
  }
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    port2.close();
    run();
  };
  port2.postMessage('check');
}

// The cache is for immutable fictional weeks only. No cache entries exist in
// localStorage, the school API, or between class/actor/session boundaries.
const cache = new WeakMap<Campus, Map<string, { at: number; answer: ClassResult }>>();
export function sampleCheck(campus: Campus, actor: Actor, now: Moment): AskClass {
  return async (query, hooks) => {
    if (hooks.signal.aborted || actor.role !== 'teacher') throw Error('Unavailable check');
    const map = cache.get(campus) ?? new Map<string, { at: number; answer: ClassResult }>();
    const key = JSON.stringify([actor.id, now.day, now.minute, query.course, query.date, query.minutes]);
    const old = map.get(key);
    if (old && !hooks.refresh && performance.now() - old.at < 60_000) {
      const result = structuredClone(old.answer);
      result.replies.forEach((r) => hooks.onReply(r));
      return { result, cached: true };
    }
    const result = await checkClass(campus, actor, now, query, {
      dispatch,
      onReply: hooks.onReply,
      signal: hooks.signal,
    });
    if (!hooks.signal.aborted) {
      if (map.size >= 24) map.delete(map.keys().next().value!);
      map.set(key, { at: performance.now(), answer: structuredClone(result) });
      cache.set(campus, map);
    }
    return { result, cached: false };
  };
}
export const meetText = (n: number, ar: boolean) => (ar ? n + ' دقيقة' : n + ' minutes');
export function explainReply(r: CheckReply, ar: boolean) {
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  if (r.score === null)
    return l(
      'No estimate was shared. I can’t infer availability.',
      'لم يُشارك تقدير الوقت. لا يمكن استنتاج التفرغ.',
    );
  if (r.score === 100)
    return l('The proposed work fits before this deadline.', 'يتسع الوقت لهذا العمل قبل الموعد.');
  if (!r.reason)
    return l(
      'The full estimate doesn’t fit. The student kept the reason private.',
      'الوقت المتاح لا يكفي، وسبب ذلك خاص بالطالب.',
    );
  return {
    activities: l(
      'Extracurricular activities limit the available study time.',
      'تحدّ الأنشطة اللامنهجية من الوقت المتاح للدراسة.',
    ),
    schoolwork: l(
      'Other schoolwork already takes part of the available time.',
      'تشغل أعمال مدرسية أخرى جزءًا من الوقت المتاح.',
    ),
    commitments: l(
      'Other commitments limit the available study time.',
      'تحدّ ارتباطات أخرى من الوقت المتاح للدراسة.',
    ),
    capacity: l(
      'The student’s study hours are too short for the full estimate.',
      'ساعات الدراسة المتاحة لا تكفي لإتمام المهمة.',
    ),
  }[r.reason];
}
