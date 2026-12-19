'use client';
import { PanelMark } from './panels';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export type GuideRole = 'student' | 'teacher' | 'admin';
export const GUIDE_KEY = 'murshid:walkthrough';
export function Clay({
  name = 'bot',
  size = 64,
}: {
  name?: 'bot' | 'study' | 'run' | 'balance' | 'dates';
  size?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false,
      frame = 0,
      timer: number | undefined;
    function sync() {
      window.clearInterval(timer);
      if (!visible || motion.matches || document.hidden) {
        el.style.backgroundImage = 'url(/classroom/' + name + '.webp)';
        el.style.backgroundPosition = '';
        el.style.backgroundSize = '';
        return;
      }
      el.style.backgroundImage = 'url(/classroom/' + name + '-motion.webp)';
      el.style.backgroundSize = '800% 600%';
      function paint() {
        el.style.backgroundPosition = ((frame % 8) * 100) / 7 + '% ' + Math.floor(frame / 8) * 20 + '%';
        frame = (frame + 1) % 48;
      }
      paint();
      timer = window.setInterval(paint, 100);
    }
    const eye = new IntersectionObserver(([item]) => {
      visible = !!item?.isIntersecting;
      sync();
    });
    eye.observe(el);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      eye.disconnect();
      window.clearInterval(timer);
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [name]);
  return (
    <span
      aria-hidden="true"
      ref={ref}
      className="clay-object"
      style={{ width: size, backgroundImage: 'url(/classroom/' + name + '.webp)' }}
    />
  );
}
export function Compass() {
  return (
    <span className="learn-logo" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path d="M12 1.8 13.76 7.75 19.21 4.79 16.25 10.24 22.2 12 16.25 13.76 19.21 19.21 13.76 16.25 12 22.2 10.24 16.25 4.79 19.21 7.75 13.76 1.8 12 7.75 10.24 4.79 4.79 10.24 7.75Z" />
        <circle cx="12" cy="12" r="2" fill="white" />
      </svg>
    </span>
  );
}
export type Step = [string, string, string, string?, string?];
const guides: Record<GuideRole, Step[]> = {
  student: [
    [
      'day',
      'Your day, in one place',
      'I’m Murshid. Switch between today and tomorrow to see what’s left, how long it might take, and what comes first.',
      'يومك في مكان واحد',
      'أنا مرشد. تنقّل بين اليوم والغد لترى المهام المتبقية والوقت المتوقع لكل منها.',
    ],
    [
      'break',
      'Make room for yourself',
      'Pick 30, 45 or 60 minutes. I look between timed tasks and activities. Save a gap and you’ll see it in your planner on this device.',
      'وقت لك',
      'اختر ٣٠ أو ٤٥ أو ٦٠ دقيقة. ابحث عن وقت بين الأنشطة واحفظه في مخططك على هذا الجهاز.',
    ],
    [
      'work',
      'Where homework goes',
      'Open School to read instructions, hand in your work and see your teacher’s comments. A tick on a task alone doesn’t submit it.',
      'الواجبات',
      'افتح المدرسة لقراءة التعليمات وتسليم العمل ومراجعة الملاحظات. وضع علامة على المهمة لا يسلّمها.',
    ],
    [
      'tasks',
      'What’s left today?',
      'Check off a task when you finish it. Your time estimate updates as you go.',
      'ما المتبقي اليوم؟',
      'حدّد ما أنجزته من المهام ليتم تحديث الوقت المتوقع.',
    ],
    [
      'planner',
      'See the whole week',
      'Open the planner to move a study block, see activities or put time aside before a test.',
      'الأسبوع كاملًا',
      'افتح المخطط لنقل جلسة دراسة أو مراجعة أنشطتك أو تخصيص وقت قبل اختبار.',
    ],
    [
      'ask',
      'Ask me here',
      'Open this chat to break down an assignment or practise a topic. Close it and your place on the page stays the same.',
      'اسألني هنا',
      'افتح المحادثة لتقسيم واجب أو مراجعة موضوع. أغلقها للعودة إلى مكانك.',
    ],
  ],
  teacher: [
    [
      'classes',
      'Start with a class',
      'I’m Murshid. Pick the class you teach. The workload estimate and progress list follow your selection.',
    ],
    [
      'minutes',
      'How long will it take?',
      'Choose a realistic estimate for the work. I’ll recalculate the class totals for each possible deadline.',
    ],
    [
      'dates',
      'Compare before posting',
      'Each count shows how many students could fit the work in before that date. Choose a day to open a draft. Nothing is sent yet.',
    ],
    [
      'post',
      'One post, one plan',
      'Add instructions, links or a worksheet. Posting creates a study session and reminder for linked students. Use the draft to check dates again.',
    ],
    [
      'class-tools',
      'Follow the work',
      'Class progress shows who might need help. Under Assignments, open a submission, review the work and return feedback.',
    ],
    [
      'ask',
      'A second pair of eyes',
      'Ask me to compare dates or draft feedback. I use class totals. You decide what to share with the class.',
    ],
  ],
  admin: [
    [
      'peak',
      'See the busiest day',
      'I’m Murshid. I check the next seven days for the grade with the heaviest average workload. The number below shows how many students are close to capacity.',
    ],
    [
      'counts',
      'Follow up with staff',
      'These are scheduled sessions and reminders. Open leave requests for decisions, or jump to the workload table.',
    ],
    [
      'map',
      'Compare grades',
      'Choose a day in any row. A value above 100% means the estimated work exceeds that day’s planning allowance.',
    ],
    [
      'detail',
      'Find a lighter day',
      'Here you’ll see tests, whole-class deadlines and any lighter dates ahead. Open a class to review its assignments with the teacher.',
    ],
    [
      'events',
      'Add a school date',
      'Add an exam for the right grades. The forecast includes preparation time before it, so teachers can plan around it.',
    ],
    [
      'ask',
      'Ask about the week',
      'Ask me which grades are busiest or which days look lighter. I use totals and keep individual calendars private.',
    ],
  ],
};
export function openAssistant() {
  window.dispatchEvent(new Event('murshid:ask'));
}

export function LearningTools({
  role,
  arabic = false,
  children,
  home = true,
  canTour = true,
  steps,
}: {
  role: GuideRole;
  arabic?: boolean;
  children: ReactNode;
  home?: boolean;
  canTour?: boolean;
  steps?: Step[];
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [opened, show] = useState(false);
  const [mounted, mount] = useState(false);
  const [tour, guide] = useState(false);
  const title = arabic ? 'اسأل مرشد' : 'Ask Murshid';
  useEffect(() => {
    const open = () => {
      mount(true);
      show(true);
    };
    window.addEventListener('murshid:ask', open);
    return () => window.removeEventListener('murshid:ask', open);
  }, []);
  useEffect(() => {
    if (!home || !canTour) return;
    try {
      if (sessionStorage.getItem(GUIDE_KEY) === role) {
        sessionStorage.removeItem(GUIDE_KEY);
        guide(true);
      }
    } catch {}
  }, [role, home, canTour]);
  useEffect(() => {
    const el = sheet.current!;
    if (!opened) {
      el.close();
      return;
    }
    el.showModal();
    const viewport = window.visualViewport;
    function resize() {
      el.style.setProperty('--visual-height', (viewport?.height ?? innerHeight) + 'px');
      el.style.setProperty('--visual-top', (viewport?.offsetTop ?? 0) + 'px');
    }
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
    };
  }, [opened]);
  return (
    <>
      {home && canTour && (
        <button
          className="tour-start"
          type="button"
          aria-label={arabic ? 'جولة تعريفية' : 'Take a tour'}
          onClick={() => guide(true)}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="12" cy="12" r="9" />
            <path d="m10 8 6 4-6 4Z" />
          </svg>
          <span>{arabic ? 'جولة' : 'Tour'}</span>
        </button>
      )}
      <button type="button" aria-label={title} data-guide="ask" className="ask-trigger" onClick={openAssistant}>
        <PanelMark size={17} />
        <span>{title}</span>
      </button>
      <dialog
        className="learn-sheet"
        aria-label={title}
        ref={sheet}
        onCancel={() => show(false)}
        onClick={(e) => {
          if (
            e.target === sheet.current &&
            (e.clientX < e.currentTarget.getBoundingClientRect().left ||
              e.clientX > e.currentTarget.getBoundingClientRect().right)
          )
            show(false);
        }}
      >
        <div className="sheet-heading">
          <PanelMark size={21} />
          <strong>{title}</strong>
          <button
            type="button"
            aria-label={arabic ? 'إغلاق المحادثة' : 'Close chat'}
            onClick={() => show(false)}
          >
            ×
          </button>
        </div>
        {mounted && children}
      </dialog>
      {tour && home && <Walkthrough custom={steps} role={role} arabic={arabic} close={() => guide(false)} />}
    </>
  );
}
function Walkthrough({
  custom,
  role,
  arabic,
  close,
}: {
  custom?: Step[];
  role: GuideRole;
  arabic: boolean;
  close: () => void;
}) {
  const steps = custom ?? guides[role];
  const [index, go] = useState(0);
  const [key, title, copy, titleAr, copyAr] = steps[index]!;
  const modal = useRef<HTMLDialogElement>(null);
  const note = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [waiting, setWaiting] = useState(false);
  const origin = useRef(0);
  const last = index === steps.length - 1;
  useEffect(() => {
    const el = modal.current!;
    origin.current = window.scrollY;
    el.showModal();
    return () => {
      el.close();
      window.scrollTo({ top: origin.current, behavior: 'instant' });
    };
  }, []);
  useEffect(() => {
    const panel = note.current!,
      spot = box.current!;
    let lastNode: HTMLElement | null = null,
      frame = 0;
    const started = performance.now();
    function place() {
      const el = Array.from(document.querySelectorAll<HTMLElement>('[data-guide="' + key + '"]')).find(
        (n) => n.offsetWidth && n.offsetHeight,
      );
      const width = innerWidth,
        height = innerHeight;
      const h = panel.offsetHeight,
        w = panel.offsetWidth;
      if (!el) {
        spot.hidden = true;
        panel.style.left = Math.round((width - w) / 2) + 'px';
        panel.style.top = Math.max(10, (height - h) / 2) + 'px';
        panel.dataset.arrow = 'none';
        setWaiting(true);
        if (performance.now() - started < 8000) frame = requestAnimationFrame(place);
        return;
      }
      setWaiting(false);
      const limit = Math.max(52, height - h - 156);
      if (lastNode !== el || el.getBoundingClientRect().top > height || el.getBoundingClientRect().bottom < 0) {
        lastNode = el;
        const rect = el.getBoundingClientRect();
        if (!el.closest('header[data-chrome],.staff-bar,.tab-bar')) {
          const y = Math.max(0, window.scrollY + rect.top - 90 - Math.max(0, (limit - rect.height) / 2));
          window.scrollTo({ top: y, behavior: 'instant' });
        }
      }
      const rect = el.getBoundingClientRect();
      const left = Math.max(6, rect.left - 5),
        right = Math.min(width - 6, rect.right + 5);
      const top = Math.max(6, Math.min(height - 48, rect.top - 5));
      const above = height - top < h + 94 && top > h + 48;
      const bottom = Math.min(
        height - 6,
        rect.bottom + 5,
        above ? height : Math.max(top + 36, height - h - 54),
      );
      spot.hidden = false;
      Object.assign(spot.style, {
        left: left + 'px',
        top: top + 'px',
        width: right - left + 'px',
        height: bottom - top + 'px',
      });
      const mid = (left + right) / 2,
        x = Math.min(width - w - 10, Math.max(10, mid - w / 2));
      panel.style.left = x + 'px';
      panel.style.top = Math.max(8, Math.min(height - h - 10, above ? top - h - 40 : bottom + 40)) + 'px';
      panel.dataset.arrow = above ? 'down' : 'up';
      panel.style.setProperty('--point', Math.max(24, Math.min(w - 24, mid - x)) + 'px');
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(panel);
    resize.observe(document.body);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    place();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
    };
  }, [key]);
  const next = role === 'student' ? 'teacher' : role === 'teacher' ? 'admin' : 'student';
  return (
    <dialog
      ref={modal}
      className="guide-modal"
      aria-labelledby="guide-name"
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' && !last) go(index + 1);
        if (e.key === 'ArrowLeft' && index) go(index - 1);
      }}
    >
      <div ref={box} className="guide-spot">
        {custom && (key === 'new' || key === 'ask') && (
          <button
            aria-label={title}
            type="button"
            className="guide-activate"
            onClick={() => {
              const target = document.querySelector<HTMLButtonElement>('[data-guide="' + key + '"]');
              close();
              requestAnimationFrame(() => target?.click());
            }}
          />
        )}
      </div>
      <div ref={note} className="guide-note">
        <svg
          aria-hidden="true"
          className="guide-arrow"
          width="36"
          height="48"
          viewBox="0 0 36 48"
          fill="none"
          stroke="#fff"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M23 42Q14 29 18 6M6 17 18 5 29 18" />
        </svg>
        <div className="guide-inner">
          <div className="guide-person">
            <PanelMark size={24} />
            <span>
              Murshid · {index + 1} / {steps.length}
            </span>
            <button aria-label={arabic ? 'تخطي الجولة' : 'Skip tour'} onClick={close}>
              ×
            </button>
          </div>
          <div aria-live="polite" key={key} className="guide-copy">
            <h2 id="guide-name">{arabic && titleAr ? titleAr : title}</h2>
            <p>
              {waiting
                ? arabic
                  ? 'بانتظار اللوحة. يمكنك المتابعة.'
                  : 'Waiting for this panel. You can skip ahead.'
                : arabic && copyAr
                  ? copyAr
                  : copy}
            </p>
          </div>
          <div className="guide-actions">
            <button onClick={() => (index ? go(index - 1) : close())}>
              {index ? (arabic ? 'السابق' : 'Back') : arabic ? 'تخطَّ' : 'Skip tour'}
            </button>
            <button onClick={() => (last ? close() : go(index + 1))}>
              {last ? (arabic ? 'إنهاء' : 'Finish') : arabic ? 'التالي' : 'Next'}{' '}
              <span aria-hidden="true">{arabic ? '←' : '→'}</span>
            </button>
          </div>
          {last && (
            <a className="guide-next" href={'/demo?view=self&role=' + next}>
              {arabic
                ? 'شاهد جولة المعلّم'
                : next === 'admin'
                  ? 'Tour the school dashboard'
                  : next === 'teacher'
                    ? 'Tour the teacher board'
                    : 'Tour the student app'}{' '}
              ↗
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}
