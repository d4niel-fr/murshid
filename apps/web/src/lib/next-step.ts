import { diffDays, relativeDay, weekdayIndex } from './dates';
import type { Dashboard } from './types';

type Tx = (en: string, ar: string) => string;

export interface NextStep {
  /** The one thing to do now, in the student's words. */
  title: string;
  /** One short reason, or null when there is nothing worth saying. */
  reason: string | null;
  href: string;
  cta: string;
  /** True when every task today is done. */
  clear: boolean;
}

/**
 * Home's single next step for Grades 5 to 8: the first unfinished task today, tied to the nearest test
 * in the next 7 days when there is one. With nothing left today, it points at the nearest test, and
 * with no test either, at Murshid for an idea.
 */
export function nextStep(data: Pick<Dashboard, 'today' | 'upcoming'>, today: string, locale: 'en' | 'ar', tx: Tx): NextStep {
  const test = [...data.upcoming]
    .filter((u) => (u.type === 'test' || u.type === 'exam') && u.date >= today && diffDays(u.date, today) <= 7)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const raw = test ? relativeDay(test.date, today, locale) : '';
  const when = locale === 'en' ? raw.toLowerCase() : raw; // "Your Maths test is tomorrow."
  const task = data.today.find((t) => !t.done);
  if (task) {
    const mins = task.minutes ? tx(` for ${task.minutes} minutes`, ` لمدة ${task.minutes} دقيقة`) : '';
    return {
      title: `${task.title}${mins}`,
      reason: test ? tx(`Your ${test.title} is ${when}.`, `${test.title} ${when}.`) : null,
      href: '/app/planner',
      cta: tx('Start', 'ابدأ'),
      clear: false,
    };
  }
  if (test) {
    return {
      title: tx(`Get ready for ${test.title}`, `استعد لـ ${test.title}`),
      reason: tx(`It's ${when}. Murshid can make you a quick practice quiz.`, `الموعد ${when}. يمكن لمرشد أن يعدّ لك اختبارًا قصيرًا للتدرّب.`),
      href: '/app/chat',
      cta: tx('Practise', 'تدرّب'),
      clear: true,
    };
  }
  return {
    title: tx('You finished everything for today', 'أنهيت كل شيء لليوم'),
    reason: tx('Ask Murshid for something fun to try next.', 'اسأل مرشد عن شيء ممتع تجرّبه بعد ذلك.'),
    href: '/app/chat',
    cta: tx('Ask Murshid', 'اسأل مرشد'),
    clear: true,
  };
}

export type TrailState = 'walked' | 'today' | 'ahead';

/** The school week (Monday to Friday) as five points on a path: days behind you, today, days ahead. */
export function weekTrail(today: string): TrailState[] {
  const idx = weekdayIndex(today); // Mon = 0
  return [0, 1, 2, 3, 4].map((d) => (idx > 4 || d < idx ? 'walked' : d === idx ? 'today' : 'ahead'));
}
