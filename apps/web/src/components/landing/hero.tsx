'use client';

import { motion, useReducedMotion } from 'motion/react';
import { Masthead, Pill, PlayMark, usePage } from '@/components/marketing/chrome';
import { EASE, Rise, spring, useReady } from '@/components/marketing/motion';
import { useApp } from '@/components/providers/app-provider';

/**
 * Daylight hero, answer-first: a calm title on the paper page, one place to ask, and the kind of answer Murshid gives,
 * with the student's own sources numbered underneath. No navy block, no 3D object: the gold light is the one accent.
 */
function Title({ text }: { text: string }) {
  const ready = useReady();
  const reduce = useReducedMotion();
  return (
    <h1 id="hero-title" className="mk-h2 text-[3.5rem] leading-[0.98] sm:text-[6.5rem]">
      <span className="block overflow-hidden pb-[0.06em]">
        <motion.span className="inline-block" initial={reduce ? false : { y: '105%', opacity: 0 }} animate={ready || reduce ? { y: '0%', opacity: 1 } : { y: '105%', opacity: 0 }}
          transition={{ duration: 0.9, ease: EASE.outExpo }}>
          {text}
        </motion.span>
      </span>
    </h1>
  );
}

type T = [en: string, ar: string];
const PLAN: { day: T; items: T; src: number[] }[] = [
  { day: ['Mon', 'الاثنين'], items: ['Business Studies, 30 min · football 17:30', 'دراسات الأعمال، 30 دقيقة · كرة القدم 17:30'], src: [1, 3] },
  { day: ['Tue', 'الثلاثاء'], items: ['Physics revision before Wednesday’s test', 'مراجعة الفيزياء قبل اختبار الأربعاء'], src: [1, 2] },
  { day: ['Wed', 'الأربعاء'], items: ['Physics unit test · rest evening', 'اختبار وحدة الفيزياء · مساء للراحة'], src: [1] },
];
const SOURCES: T[] = [['Timetable and tests', 'الجدول والاختبارات'], ['Teacher-posted homework', 'واجبات المعلمين'], ['Training load', 'حمل التدريب']];

/** The answer card: what a student sees after asking once. Figures are from the fictional student in the product. */
function Answer() {
  const ready = useReady();
  const { tx } = useApp();
  return (
    <Rise as="figure" gate={ready} delay={420} y={24} margin="0px" config={spring(180, 26)}
      className="w-full max-w-[34rem] rounded-[1.5rem] border border-[var(--border)] bg-[var(--surface)] p-[1.5rem] shadow-[var(--shadow-2)]">
      <figcaption className="flex items-center gap-[0.75rem]">
        <img src="/brand/murshid-bot-mark.svg" alt="" className="size-[2.25rem]" />
        <div className="min-w-0">
          <p className="text-[0.9375rem] font-medium">{tx('Your week is planned and saved', 'خُطّط أسبوعك وحُفظ')}</p>
          <p className="text-[0.8125rem] text-[var(--text-muted)]">{tx('5 new items in your planner · 11 seconds', '5 عناصر جديدة في مخططك · 11 ثانية')}</p>
        </div>
      </figcaption>
      <ol className="mt-[1.25rem] divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {PLAN.map((p) => (
          <li key={p.day[0]} className="flex items-baseline gap-[1rem] py-[0.75rem]">
            <span className="w-[3rem] shrink-0 text-[0.8125rem] font-medium text-[var(--text-muted)]">{tx(...p.day)}</span>
            <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug">{tx(...p.items)}</span>
            <span className="flex shrink-0 gap-[0.25rem]">{p.src.map((n) => <sup key={n} className="grid size-[1.25rem] place-items-center rounded-full bg-[var(--surface-2)] text-[0.6875rem] font-medium not-italic text-[var(--text-muted)]">{n}</sup>)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-[1rem] text-[0.75rem] font-medium uppercase tracking-[0.18em] text-[var(--text-muted)] rtl:tracking-normal">{tx('Read from', 'قرأ من')}</p>
      <ul className="mt-[0.5rem] flex flex-wrap gap-[0.5rem]">
        {SOURCES.map((s, i) => (
          <li key={s[0]} className="inline-flex items-center gap-[0.5rem] rounded-full border border-[var(--border)] px-[0.75rem] py-[0.375rem] text-[0.8125rem]">
            <span className="text-[var(--text-muted)]">{i + 1}</span>{tx(...s)}
          </li>
        ))}
      </ul>
    </Rise>
  );
}

export function Hero() {
  const { open } = usePage();
  const { tx } = useApp();
  const ready = useReady();
  return (
    <section id="top" className="relative isolate flex min-h-[calc(100svh-1rem)] flex-col bg-[var(--bg)] text-[var(--text)] sm:min-h-[calc(100svh-1.5rem)]">
      <Masthead tone="dark" />
      <div className="grid flex-1 items-center gap-[3rem] px-[1.5rem] pb-[3rem] pt-[3rem] sm:px-[2.5rem] lg:grid-cols-[1.15fr_1fr] lg:gap-[4rem]">
        <div>
          <Rise gate={ready} delay={80} y={12} margin="0px"><p className="mk-eyebrow">{tx('The AI agent for the school week', 'وكيل الذكاء الاصطناعي لأسبوعك الدراسي')}</p></Rise>
          <div className="mt-[1.5rem]"><Title text={tx('Own the week.', 'امتلك أسبوعك.')} /></div>
          <Rise gate={ready} delay={240} y={16} margin="0px">
            <p className="mt-[1.5rem] max-w-[34rem] text-[1.25rem] leading-[1.5] text-[var(--text-muted)]">
              {tx('Ask once. Murshid plans your week around tests, homework and training, saves it, and shows exactly what it read. Teachers see who needs help.',
                'اسأل مرة واحدة. يخطّط مرشد أسبوعك حول الاختبارات والواجبات والتدريب، ويحفظه، ويُريك بالضبط ما قرأه. ويرى المعلمون من يحتاج إلى مساعدة.')}
            </p>
          </Rise>
          {/* one place to ask: opens the three seats, where the question is sent for real */}
          <Rise gate={ready} delay={360} y={16} margin="0px" className="mt-[2rem]">
            <button type="button" onClick={() => open('demo')} data-testid="hero-demo"
              className="group flex w-full max-w-[34rem] items-center gap-[0.75rem] rounded-full border border-[var(--border)] bg-[var(--surface)] py-[0.5rem] pe-[0.5rem] ps-[1.25rem] text-start transition-[border-color,box-shadow] duration-150 hover:border-[color-mix(in_oklab,var(--border)_40%,var(--text)_40%)] hover:shadow-[0_0_0_4px_color-mix(in_oklab,var(--next)_22%,transparent)]">
              <span aria-hidden className="size-[0.625rem] shrink-0 rounded-full bg-[var(--next)]" />
              <span className="min-w-0 flex-1 truncate text-[1rem] text-[var(--text-muted)]">{tx('Plan my week around my exams and sports', 'خطّط أسبوعي حول امتحاناتي ورياضتي')}</span>
              <span className="inline-flex items-center gap-[0.5rem] rounded-full bg-[var(--text)] px-[1.25rem] py-[0.75rem] text-[0.9375rem] font-medium text-[var(--bg)]">{tx('Try Murshid', 'جرّب مرشد')}</span>
            </button>
            <div className="mt-[1rem] flex flex-wrap items-center gap-[0.75rem]">
              <Pill variant="outline" arrow={false} onClick={() => open('video')} icon={<PlayMark tone="dark" className="-ms-[0.75rem] size-[1.75rem]" />}>{tx('Watch · 01:53', 'شاهد · 01:53')}</Pill>
              <span className="text-[0.875rem] text-[var(--text-muted)]">{tx('No sign-up. English and Arabic.', 'دون تسجيل. بالعربية والإنجليزية.')}</span>
            </div>
          </Rise>
        </div>
        <div className="flex justify-center lg:justify-end"><Answer /></div>
      </div>
    </section>
  );
}
