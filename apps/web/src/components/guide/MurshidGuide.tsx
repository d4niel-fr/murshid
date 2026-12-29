'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  Clock3,
  LockKeyhole,
  RotateCcw,
  X,
} from 'lucide-react';
import { PRICES as prices } from '../../lib/site';
import { guideSteps, tabKey, type GuideRole, type Destination, type Step } from './tour';
import { Companion } from '../agent/Companion';
import './guide.css';

type Props = {
  role: GuideRole;
  ar: boolean;
  demo?: boolean;
  initial?: Step['id'];
  onClose: () => void;
  onOpen: (target: Destination) => void;
  needsReport?: boolean;
};

function Illustration({ id, ar, teacher }: { id: Step['id']; ar: boolean; teacher: boolean }) {
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  const [later, setLater] = useState(true);
  if (id === 'prices')
    return (
      <div className="mg-rates">
        <div>
          <b>{l('One student', 'طالب واحد')}</b>
          <strong dir="ltr">AED {prices.singleMonthly}</strong>
          <span>
            {l(
              'Monthly or AED ' + prices.singleYearly + ' a year',
              'شهريًا أو ' + prices.singleYearly + ' درهمًا للسنة',
            )}
          </span>
        </div>
        <div>
          <b>{l('School licence', 'ترخيص المدرسة')}</b>
          <strong dir="ltr">
            AED {prices.schoolMin}–{prices.schoolMax}
          </strong>
          <span>{l('Per student per year, by volume', 'للطالب سنويًا حسب العدد')}</span>
        </div>
      </div>
    );
  if (id === 'plan' || id === 'week' || id === 'move') {
    const move = id === 'move';
    const shift = move && later;
    return (
      <div className="mg-schedule">
        <div className="mg-between">
          <b>{l('Physics lab report', 'تقرير مختبر الفيزياء')}</b>
          <span className="mg-time">
            <Clock3 size={14} />
            {l('90 min', '٩٠ دقيقة')}
          </span>
        </div>
        <div className="mg-timeline" dir="ltr" aria-live="polite">
          {[':00', ':35', ':10'].map((time, i) => (
            <div key={time}>
              <b>
                {(shift ? 19 : 18) + (i === 2 ? 1 : 0)}
                {time}
              </b>
              <span>{l('30 min', '٣٠ دقيقة')}</span>
            </div>
          ))}
        </div>
        <div className="mg-between">
          <span>{l('Due Wed, 9 am', 'التسليم الأربعاء ٩ ص')}</span>
          {move ? (
            <button type="button" className="mg-swap" onClick={() => setLater(!later)}>
              <RotateCcw size={13} />
              {later ? l('Before dinner', 'قبل التعديل') : l('Add dinner', 'أضف العشاء')}
            </button>
          ) : (
            <span>{l('5 min breaks', 'استراحة ٥ دقائق')}</span>
          )}
        </div>
      </div>
    );
  }
  if (id === 'dates')
    return (
      <div className="mg-compare">
        <div className="mg-between">
          <b>{l('Two hours of work', 'ساعتان من العمل')}</b>
          <span>{l('Class 10B', 'الصف 10B')}</span>
        </div>
        {[
          [l('Tuesday', 'الثلاثاء'), 4],
          [l('Thursday', 'الخميس'), 6],
        ].map(([label, n]) => (
          <div key={label} className="mg-count">
            <span>{label}</span>
            <div aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <i key={i} data-fit={i < Number(n)}>
                  {i >= 6 ? '?' : null}
                </i>
              ))}
            </div>
            <b dir="ltr">{n} / 8</b>
          </div>
        ))}
        <span className="mg-caption">
          {l('Two kept their estimates private.', 'احتفظ طالبان بتقديراتهما لأنفسهما.')}
        </span>
      </div>
    );
  const rows = {
    routine: [
      [l('Lunch', 'الغداء'), '12:15 – 12:45'],
      [l('Family time', 'وقت العائلة'), '15:30 – 16:30'],
      [l('Dinner tonight', 'عشاء الليلة'), '18:00 – 19:00'],
    ],
    connect: [
      [l('Microsoft Teams', 'مايكروسوفت تيمز'), l('Allowed', 'متاح')],
      [l('School email', 'البريد المدرسي'), l('Off', 'مغلق')],
      [l('School calendar', 'تقويم المدرسة'), l('Allowed', 'متاح')],
    ],
    engine: [
      [l('Class request', 'طلب الصف'), l('120 min by Tuesday', '١٢٠ دقيقة بحلول الثلاثاء')],
      [l('Alex’s estimate', 'تقدير أليكس'), '25%'],
      [l('Shared reason', 'السبب المشترك'), l('Extracurriculars', 'أنشطة لامنهجية')],
    ],
    team: [
      [l('Team brief', 'موجز الفريق'), l('Physics', 'الفيزياء')],
      [l('Agree on roles', 'توزيع الأدوار'), l('Add names', 'أضف الأسماء')],
      [l('Review time', 'وقت المراجعة'), l('Choose together', 'اختاروه معًا')],
    ],
    college: [
      [l('Subject', 'التخصص'), l('AI in Dubai', 'ذكاء اصطناعي في دبي')],
      [l('Heriot-Watt', 'هيريوت وات'), l('Computer Science', 'علوم الحاسوب')],
      [l('University of Dubai', 'جامعة دبي'), l('AI', 'الذكاء الاصطناعي')],
    ],
    create: [
      [l('Student CV', 'سيرتي'), l('Check facts', 'أكّد المعلومات')],
      [l('University shortlist', 'قائمة الجامعات'), l('2 sources', 'مصدران')],
      [l('Save a copy', 'احفظ نسخة'), l('Word document', 'ملف وورد')],
    ],
    privacy: [
      [l('Family dinner', 'عشاء العائلة'), l('Private', 'خاص')],
      [l('Workload estimate', 'تقدير الوقت'), l('Optional', 'اختياري')],
      [l('Check-in request', 'طلب متابعة'), l('Separate', 'مستقل')],
    ],
    event: [
      [l('Robotics club', 'نادي الروبوتات'), l('Thursday', 'الخميس')],
      [l('Football practice', 'تمرين كرة القدم'), l('16:00–17:00', '١٦–١٧')],
      [l('Robotics workshop', 'ورشة الروبوتات'), l('17:30–18:30', '١٧:٣٠–١٨:٣٠')],
    ],
    class: [
      [l('Physics', 'الفيزياء'), l('Class 10B', 'الصف 10B')],
      [l('Teacher', 'المعلّم'), l('Ms Ali', 'المعلّمة علي')],
      [l('Students', 'الطلاب'), l('8 linked', '٨ طلاب')],
    ],
    people: [
      [l('Class 10B', 'الصف 10B'), l('Physics', 'الفيزياء')],
      [l('Check-in requested', 'طلب متابعة'), l('1 student', 'طالب واحد')],
      [l('Estimates shared', 'التقديرات المشتركة'), l('7 of 8', '٧ من ٨')],
    ],
    rooms: [
      [l('Class 10B', 'الصف 10B'), l('Physics', 'الفيزياء')],
      [
        teacher ? l('Lab group A', 'المجموعة أ') : l('Teacher', 'المعلم'),
        teacher ? l('4 students', '٤ طلاب') : l('Ms Ali', 'المعلّمة علي'),
      ],
      [
        teacher ? l('Lab group B', 'المجموعة ب') : l('Students', 'الطلاب'),
        teacher ? l('4 students', '٤ طلاب') : l('8 linked', '٨ طلاب'),
      ],
    ],
  }[id];
  return (
    <div className="mg-rows">
      {rows.map(([key, value], i) => (
        <div className="mg-between" key={key}>
          <b>{key}</b>
          <span>
            {id === 'privacy' && i === 0 ? <LockKeyhole size={14} /> : null}
            {value}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function MurshidGuide({ role, ar, demo, initial, onClose, onOpen, needsReport }: Props) {
  const steps = guideSteps(role, ar);
  const [index, select] = useState(() =>
    Math.max(
      0,
      steps.findIndex((s) => s.id === initial),
    ),
  );
  const step = steps[index];
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  const dialog = useRef<HTMLDialogElement>(null);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const first = useId();
  const sample = role === 'sample' || role === 'walkthrough';
  const mustStart = needsReport && ['message', 'sharing'].includes(step.target);
  const label = sample
    ? l('Sample week', 'أسبوع تجريبي')
    : role === 'student' || role === 'agent'
      ? l('Student', 'الطالب')
      : role === 'teacher'
        ? l('Teacher', 'المعلّم')
        : l('Supervisor', 'المشرف');
  useEffect(() => {
    const element = dialog.current!;
    const returnTo = document.activeElement;
    element.showModal();
    element.querySelector<HTMLButtonElement>('[aria-selected=true]')?.focus({ preventScroll: true });
    return () => {
      element.close();
      if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus({ preventScroll: true });
    };
  }, []);
  function choose(i: number, focus = false) {
    select(i);
    if (focus) tabs.current[i]?.focus({ preventScroll: true });
    tabs.current[i]?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    if (dialog.current) dialog.current.scrollTop = 0;
  }
  return createPortal(
    <dialog
      ref={dialog}
      className="murshid-guide"
      dir={ar ? 'rtl' : 'ltr'}
      lang={ar ? 'ar' : 'en'}
      aria-labelledby={first + '-heading'}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <div className="mg-shell">
        <div className="mg-header">
          <div>
            <h2 id={first + '-heading'}>{l('Murshid’s guide', 'دليل مرشد')}</h2>
            <span>{label}</span>
          </div>
          <button
            type="button"
            className="mg-close"
            aria-label={l('Close guide', 'إغلاق الدليل')}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div className="mg-nav" role="tablist" aria-label={l('Guide topics', 'مواضيع الدليل')}>
          {steps.map((s, i) => (
            <button
              type="button"
              key={s.id}
              role="tab"
              id={first + '-tab-' + i}
              aria-controls={first + '-panel'}
              aria-selected={i === index}
              tabIndex={i === index ? 0 : -1}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              onClick={() => choose(i)}
              onKeyDown={(e) => {
                const n = tabKey(e.key, index, steps.length, ar);
                if (n !== undefined) {
                  e.preventDefault();
                  choose(n, true);
                }
              }}
            >
              {s.tab}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id={first + '-panel'}
          aria-labelledby={first + '-tab-' + index}
          tabIndex={0}
          className="mg-panel"
        >
          <div className="mg-stage" data-picture={step.id}>
            <div className="mg-character">
              <Companion key={step.id} size={122} mood={index === steps.length - 1 ? 'happy' : 'idle'} />
            </div>
            <div className="mg-example">
              <div className="mg-kicker">
                {step.id === 'prices' ? l('Proposed pricing', 'الأسعار المقترحة') : l('Example', 'مثال')}
              </div>
              <Illustration key={step.id} id={step.id} ar={ar} teacher={role === 'teacher'} />
            </div>
          </div>
          <div key={step.id} className="mg-story" aria-live="polite" aria-atomic="true">
            <h3>{step.title}</h3>
            <p>{step.body}</p>
            {mustStart && (
              <small>
                {l(
                  'Plan the sample report first to unlock this step.',
                  'خطّط للتقرير التجريبي أولًا لفتح هذه الخطوة.',
                )}
              </small>
            )}
            {demo && !sample && (
              <small>
                {l(
                  'These demo roles share this browser. Use sample details only.',
                  'تتشارك الأدوار التجريبية هذا المتصفح. استخدم بيانات تجريبية فقط.',
                )}
              </small>
            )}
          </div>
        </div>
        <div className="mg-footer">
          <button
            className="mg-try"
            type="button"
            onClick={() => onOpen(mustStart ? 'assignment' : step.target)}
          >
            {mustStart ? l('Start with the report', 'ابدأ بالتقرير') : step.action}
            {step.target !== 'close' && <ArrowUpRight size={16} />}
          </button>
          <div>
            <span>
              {index + 1} / {steps.length}
            </span>
            {index > 0 && (
              <button
                type="button"
                aria-label={l('Previous step', 'الخطوة السابقة')}
                className="mg-prev"
                onClick={() => choose(index - 1, true)}
              >
                <ChevronLeft size={18} />
              </button>
            )}
            {index === steps.length - 1 ? (
              <button type="button" className="mg-next" onClick={onClose}>
                {l('Done', 'تم')}
                <Check size={17} />
              </button>
            ) : (
              <button type="button" className="mg-next" onClick={() => choose(index + 1, true)}>
                {l('Next', 'التالي')}
                <ArrowRight size={17} />
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
