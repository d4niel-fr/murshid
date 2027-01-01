'use client';

import { useRef, useState, useEffect, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  ArrowLeft,
  Undo2,
  RotateCcw,
  GraduationCap,
  UsersRound,
  X,
  Check,
  Clock3,
  CalendarDays,
  BellRing,
  ChevronRight,
  LockKeyhole,
  ShieldCheck,
  BookOpen,
  Copy,
  FileText,
  Timer,
  CircleAlert,
  HandHeart,
} from 'lucide-react';
import { clock } from '@murshid/core/compass';
import MurshidGuide from '../guide/MurshidGuide';
import type { Destination } from '../guide/tour';
import {
  openWeek,
  addReport,
  student,
  teacher,
  teacherView,
  adminView,
  commitSample,
  brief,
  editedWeek,
  update,
  propose,
  tryChange,
  simulateAssignment,
  clearAssignment,
  dayLabel,
  days,
  arabicDays,
  type Week,
  type ClassInfo,
  type Reply,
} from './week';
import { sampleCheck } from '../agent/class-check';
import AgentHome from '../agent/AgentHome';
import type { AgentFile } from '../agent/documents';
import './judge.css';

type L = (en: string, arabic: string) => string;
type Lang = { ar: boolean; l: L };
type Role = 'student' | 'teacher' | 'admin';
const taskTitle = (title: string, ar: boolean) =>
  ar
    ? (
        {
          'Physics lab report': 'تقرير مختبر الفيزياء',
          'Practice problems': 'مسائل تدريبية',
          'Finish my essay': 'إنهاء مقالي',
        } as Record<string, string>
      )[title] || title
    : title;
const img = (name: string) => '/classroom/' + name + '.webp';

function Scene({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button
            type="button"
            className="jd-icon"
            onClick={close}
            aria-label={/[\u0600-\u06ff]/.test(title) ? 'إغلاق' : 'Close'}
          >
            <X />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  );
}

function Entry({ l, ar, onPlan }: Lang & { onPlan: (minutes: number) => void }) {
  const [time, setTime] = useState(90);
  return (
    <main id="main" className="jd-entry">
      <div className="jd-intro">
        <div className="jd-artcopy">
          <div className="jd-eyebrow">
            <i />
            {l('Monday, 3 pm  ·  Sample week', 'الاثنين، ٣ عصرًا  ·  أسبوع تجريبي')}
          </div>
          <h1>
            {l('Your week,', 'أسبوعك،')}
            <br />
            {l('with room for life.', 'وفيه وقت لحياتك.')}
          </h1>
          <p>
            {l(
              'A new assignment just came in. Let’s find time for it, then see what happens when plans change.',
              'لديك مهمة جديدة. لنحدد وقتًا لها ونرَ ماذا يحدث حين تتغير خططك.',
            )}
          </p>
        </div>
        <img className="jd-art" src={img('creek')} alt="" width="1160" height="390" />
      </div>
      <section className="jd-paper jd-notice">
        <div className="jd-assignmenthead">
          <div>
            <div className="jd-eyebrow">
              <span className="jd-inbox">
                <BellRing size={15} />
              </span>
              {l('Sample Teams notice', 'إشعار تيمز تجريبي')}
            </div>
            <span className="jd-meta">{l('Class 10B · Physics', 'الصف 10B · الفيزياء')}</span>
          </div>
          <img src={img('scope')} width="95" height="95" alt="" />
        </div>
        <h2>{l('Physics lab report', 'تقرير مختبر الفيزياء')}</h2>
        <p className="jd-subtle">
          {l(
            'Describe the experiment, plot your results and write a short conclusion.',
            'صِف التجربة وارسم النتائج واكتب استنتاجًا قصيرًا.',
          )}
        </p>
        <div className="jd-due">
          <CalendarDays size={18} />
          {l('Due Wednesday at 9 am', 'التسليم الأربعاء الساعة ٩ صباحًا')}
        </div>
        <div className="jd-estimate">
          <label htmlFor="jd-minutes">{l('Estimated work', 'الوقت المتوقع')}</label>
          <select id="jd-minutes" value={time} onChange={(e) => setTime(+e.target.value)}>
            {[30, 60, 90, 120, 150, 180].map((n) => (
              <option value={n} key={n}>
                {n}
                {l(' minutes', ' دقيقة')}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="jd-primary jd-full" onClick={() => onPlan(time)}>
          {l('Plan my report', 'خطّط لتقريري')}
          <ArrowRight size={20} />
        </button>
        <small className="jd-priv">
          <LockKeyhole size={14} />
          {l('No sign-in. Use sample details only.', 'دون تسجيل دخول. استخدم بيانات تجريبية فقط.')}
        </small>
      </section>
    </main>
  );
}

const dayAt = (day: string, at: number, ar: boolean) => dayLabel(day, ar) + ' · ' + clock(at);
function WeekList({ l, ar, w, preview }: Lang & { w: Week; preview?: Week }) {
  const plan = editedWeek(preview || w),
    original = editedWeek(w);
  const s = student(preview || w),
    lab = s.jobs[0],
    start = original.blocks[0],
    next = plan.blocks[0];
  const entries = [
    ...plan.blocks.map((b) => ({ ...b, type: 'work' as const, label: taskTitle(b.task.title, ar) })),
    ...s.journal.holds.map((h) => ({
      type: 'hold' as const,
      date: h.date,
      at: h.start,
      end: h.end,
      label: h.label,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
  return (
    <section className="jd-paper jd-list" tabIndex={-1} aria-label={l('Study schedule', 'جدول الدراسة')}>
      <div className="jd-report">
        <div>
          <div className="jd-eyebrow">{l('Physics · 10B', 'الفيزياء · 10B')}</div>
          <h2>{taskTitle(lab.title, ar)}</h2>
          <div className="jd-tagrow">
            <span>
              <Timer size={16} />
              {lab.minutes} {l('min', 'دقيقة')}
            </span>
            <span>
              <CalendarDays size={16} />
              {l('Due Wed, 9 am', 'الأربعاء، ٩ صباحًا')}
            </span>
          </div>
        </div>
        <img width="113" height="113" alt="" src={img('study')} />
      </div>
      <div className="jd-agenda">
        <header>
          <h3>{preview ? l('Proposed schedule', 'الجدول المقترح') : l('Study schedule', 'جدول الدراسة')}</h3>
          <small>{l('Dubai time', 'توقيت دبي')}</small>
        </header>
        {preview && start && next && (start.at !== next.at || start.date !== next.date) && (
          <p className="jd-shift">
            <span>{l('First session', 'أول جلسة')}</span>
            <s dir="ltr">{dayAt(start.date, start.at, ar)}</s>
            <ArrowRight size={15} />
            <strong dir="ltr">{dayAt(next.date, next.at, ar)}</strong>
          </p>
        )}
        {plan.shortfalls.map((c) => (
          <p key={c.task.id} className="jd-warning">
            <CircleAlert size={17} />
            {l(
              c.minutes +
                ' minutes of ' +
                c.task.title +
                ' won’t fit. Choose a shorter commitment or ask for a check-in.',
              'لا وقت لـ ' +
                c.minutes +
                ' دقيقة من ' +
                taskTitle(c.task.title, true) +
                '. قصّر الموعد أو اطلب متابعة.',
            )}
          </p>
        ))}
        <ol>
          {entries.map((b, i) => {
            const hold = b.type === 'hold',
              moved =
                !hold &&
                preview &&
                !original.blocks.some(
                  (old) =>
                    old.task.id === b.task.id && old.date === b.date && old.at === b.at && old.end === b.end,
                );
            return (
              <li
                key={b.date + '-' + b.at + '-' + b.type}
                className={hold ? 'is-private' : moved ? 'is-new' : ''}
              >
                {(i === 0 || b.date !== entries[i - 1].date) && (
                  <div className="jd-date">{dayLabel(b.date, ar)}</div>
                )}
                <div className="jd-row">
                  <time dir="ltr">
                    {clock(b.at)} – {clock(b.end)}
                  </time>
                  <span className="jd-dot" />
                  <strong>{b.label}</strong>
                  <small>
                    {hold ? (
                      <>
                        <LockKeyhole size={13} />
                        {l('Private', 'خاص')}
                      </>
                    ) : (
                      <>
                        {b.end - b.at} {l('min', 'دقيقة')}
                      </>
                    )}
                  </small>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="jd-note">
          <Clock3 size={16} />
          {l(
            'Up to 30 minutes per session. Five minutes between study blocks.',
            'جلسات لا تتجاوز ٣٠ دقيقة، بينها خمس دقائق راحة.',
          )}
        </div>
      </div>
    </section>
  );
}

function Toggle({
  label,
  detail,
  active,
  onSet,
  icon,
}: {
  label: string;
  detail: string;
  active: boolean;
  onSet: (b: boolean) => void;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={label}
      onClick={() => onSet(!active)}
      className="jd-toggle"
    >
      {icon}
      <span>
        <strong>{label}</strong>
        <small>{detail}</small>
      </span>
      <i />
    </button>
  );
}

function StudentView({
  l,
  ar,
  w,
  save,
  toTeacher,
}: Lang & { w: Week; save: (w: Week) => void; toTeacher: () => void }) {
  const [message, setMessage] = useState(''),
    [reply, setReply] = useState<Reply>(),
    [status, setStatus] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const s = student(w),
    j = s.journal,
    share = j.prefs.share,
    help = j.signal === 'support';
  const changes = w.undo.length;
  const trial = s.jobs.find((t) => t.id === 'practice');
  const access = useRef<HTMLElement>(null);
  const preview = reply?.edit ? tryChange(w, reply.edit) : undefined;
  const quick = [
    [
      l('Family dinner', 'عشاء عائلي'),
      l('Family dinner tonight from 6 to 7 pm', 'عندي عشاء عائلي اليوم من ٦ إلى ٧ مساء'),
    ],
    [
      l('Football', 'كرة القدم'),
      l('Football practice tonight from 6 to 8 pm', 'لدي تمرين كرة القدم اليوم من ٦ إلى ٨ مساء'),
    ],
    [
      l('Add an essay', 'أضف مقالًا'),
      l('Add my essay to the plan for Friday', 'أضف مقالي إلى خطتي يوم الجمعة'),
    ],
    [l('What’s next?', 'ما التالي؟'), l('What should I do next?', 'ماذا أفعل الآن؟')],
    [l('Ask it to write', 'اطلب كتابة المقال'), l('Write my English essay for me', 'اكتب لي واجبي')],
  ];
  function ask(text: string) {
    if (!text.trim()) return;
    setStatus('');
    const proposed = propose(w, text, ar);
    setMessage(proposed.safety ? '' : text);
    setReply(proposed);
    if (proposed.edit)
      requestAnimationFrame(() => {
        const box = previewRef.current;
        if (
          box &&
          (box.getBoundingClientRect().top < 0 || box.getBoundingClientRect().bottom > window.innerHeight)
        )
          box.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      });
  }
  const clear = () => {
    setMessage('');
    setReply(undefined);
    setStatus('');
  };
  function approve() {
    if (!preview) return;
    const next = editedWeek(preview).blocks[0];
    save(preview);
    clear();
    setStatus(
      next
        ? l('Saved. Your next session starts ', 'تم الحفظ. تبدأ الجلسة التالية ') +
            dayAt(next.date, next.at, ar) +
            l(
              '. The report is still due Wednesday at 9 am.',
              '. ما زال تسليم التقرير الأربعاء الساعة ٩ صباحًا.',
            )
        : l('Saved. Some work still needs time.', 'تم الحفظ. ما زال بعض العمل بحاجة إلى وقت.'),
    );
  }
  const previewPlan = preview ? editedWeek(preview) : undefined;
  const incomplete = !!previewPlan?.shortfalls.length;
  const kind = reply?.edit?.kind;
  const initial = editedWeek(w).blocks[0];
  return (
    <main id="main" className="jd-student">
      <div className="jd-title">
        <div>
          <div className="jd-eyebrow">
            <i />
            {l('Monday, 3 pm · Student', 'الاثنين، ٣ عصرًا · الطالب')}
          </div>
          <h1>
            {preview ? l('Review your changes', 'راجع التعديلات') : l('Your study plan', 'خطتك الدراسية')}
          </h1>
        </div>
        {changes > 0 && !reply?.edit && (
          <button
            type="button"
            className="jd-smallbutton"
            onClick={() => {
              save(update(w, 'undo'));
              clear();
              setStatus(l('Undone. Your earlier schedule is back.', 'تم التراجع. عاد جدولك السابق.'));
            }}
          >
            <Undo2 size={17} />
            {l('Undo', 'تراجع')}
          </button>
        )}
      </div>
      {trial && (
        <section className="jd-trial" role="status">
          <CalendarDays size={20} />
          <div>
            <strong>{l('Teacher preview · Practice problems', 'معاينة المعلم · مسائل تدريبية')}</strong>
            <small>
              {trial.minutes} {l('min · Due by the end of ', 'دقيقة · التسليم بنهاية يوم ')}
              {dayLabel(trial.due, ar)}
              {l('. Only this sample plan changed.', '. تغيّرت الخطة التجريبية فقط.')}
            </small>
          </div>
          <button
            type="button"
            disabled={!!reply?.edit}
            onClick={() => {
              save(clearAssignment(w));
              clear();
            }}
          >
            {l('Remove preview', 'إزالة المعاينة')}
          </button>
        </section>
      )}
      <div className="jd-grid">
        <WeekList l={l} ar={ar} w={w} preview={preview} />
        <div className="jd-aside">
          <section className="jd-paper jd-chat" ref={previewRef}>
            <header className="jd-bot">
              <img src={img('bot')} alt="" width="49" height="49" />
              <div>
                <h2>{l('Ask Murshid', 'اسأل مرشد')}</h2>
                <small>{l('On this device · Sample data only', 'على هذا الجهاز · بيانات تجريبية فقط')}</small>
              </div>
            </header>
            {!reply && !status && (
              <p>
                {trial
                  ? l(
                      'The selected assignment is now in your plan. Try a different date in Teacher.',
                      'المهمة المختارة ضمن خطتك الآن. جرّب يومًا آخر في واجهة المعلم.',
                    )
                  : !changes
                    ? l(
                        'What if you have dinner at six? Try a change or type your own.',
                        'ماذا لو تناولت العشاء في السادسة؟ جرّب اقتراحًا أو اكتب طلبك.',
                      )
                    : l('What else changed this week?', 'ماذا تغير أيضًا هذا الأسبوع؟')}
              </p>
            )}
            {status && (
              <p className="jd-success" role="status">
                <Check size={17} />
                <span>
                  {status}
                  {changes > 0 && !share && (
                    <button
                      type="button"
                      className="jd-jump"
                      onClick={() => {
                        access.current?.scrollIntoView({ block: 'center' });
                        access.current?.querySelector('button')?.focus({ preventScroll: true });
                      }}
                    >
                      {l('Review what your teacher can see', 'راجع ما يمكن لمعلمك رؤيته')}
                      <ChevronRight size={15} />
                    </button>
                  )}
                </span>
              </p>
            )}
            {!reply?.edit ? (
              <>
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    ask(message);
                  }}
                >
                  <input
                    ref={field}
                    type="text"
                    dir="auto"
                    autoComplete="off"
                    maxLength={260}
                    aria-label={l('Message Murshid', 'رسالة إلى مرشد')}
                    placeholder={l('Dinner tonight from 6 to 7 pm', 'عشاء اليوم من ٦ إلى ٧ مساء')}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.currentTarget.value);
                      setReply(undefined);
                    }}
                  />
                  <button type="submit" disabled={!message.trim()} aria-label={l('Send', 'إرسال')}>
                    <ArrowUp size={19} />
                  </button>
                </form>
                <div className="jd-prompts">
                  {quick.map(([label, text]) => (
                    <button type="button" key={text} onClick={() => ask(text)}>
                      {label}
                    </button>
                  ))}
                </div>
                {reply && (
                  <p className="jd-answer" role="status">
                    {reply.text}
                  </p>
                )}
              </>
            ) : (
              <div className="jd-response" aria-live="polite">
                <p className="jd-said" dir="auto">
                  {message}
                </p>
                {preview ? (
                  <>
                    <div className="jd-review">
                      {kind === 'plan'
                        ? reply.text
                        : kind === 'hold' || kind === 'revise'
                          ? (() => {
                              const event =
                                reply.edit!.kind === 'hold' || reply.edit!.kind === 'revise'
                                  ? reply.edit!.value
                                  : null;
                              if (!event)
                                return l(
                                  'Remove the event and recalculate your schedule?',
                                  'هل تريد حذف الموعد وإعادة حساب الجدول؟',
                                );
                              return (
                                <>
                                  <strong dir="auto">{event.label}</strong> · {dayLabel(event.date, ar)}{' '}
                                  <bdi dir="ltr">
                                    {clock(event.start)}–{clock(event.end)}
                                  </bdi>
                                </>
                              );
                            })()
                          : reply.text}
                    </div>
                    {incomplete ? (
                      <p className="jd-warning">
                        <CircleAlert size={16} />
                        {l(
                          'This leaves unfinished work. The deadline will stay fixed.',
                          'سيبقى جزء من العمل دون وقت كافٍ. لن يتغير موعد التسليم.',
                        )}
                      </p>
                    ) : (
                      <p>
                        {initial &&
                        previewPlan?.blocks[0] &&
                        (initial.at !== previewPlan.blocks[0].at ||
                          initial.date !== previewPlan.blocks[0].date)
                          ? l('I can move your first session to ', 'يمكنني نقل جلستك الأولى إلى ') +
                            dayAt(previewPlan.blocks[0].date, previewPlan.blocks[0].at, ar) +
                            l(' and keep Wednesday’s deadline.', ' مع الإبقاء على موعد التسليم الأربعاء.')
                          : l(
                              'The report still fits before Wednesday at 9 am. Check the proposed schedule.',
                              'ما زال هناك وقت كافٍ قبل الأربعاء الساعة ٩. راجع الخطة المقترحة.',
                            )}
                      </p>
                    )}
                    <div className="jd-buttons">
                      <button type="button" onClick={approve} className="jd-primary">
                        <Check size={17} />
                        {incomplete
                          ? l('Keep the commitment', 'احتفظ بالموعد')
                          : l('Apply plan', 'اعتماد الخطة')}
                      </button>
                      <button type="button" className="jd-light" onClick={clear}>
                        {l('Cancel', 'إلغاء')}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="jd-warning">
                      {l(
                        'That overlaps a saved commitment, repeats a task or leaves too little study time. Your saved plan hasn’t changed.',
                        'يوجد تعارض أو مهمة مكررة أو وقت غير كافٍ. لم تتغير خطتك.',
                      )}
                    </p>
                    <button
                      type="button"
                      className="jd-smallbutton"
                      onClick={() => {
                        setReply(undefined);
                        requestAnimationFrame(() => field.current?.focus());
                      }}
                    >
                      {l('Edit request', 'عدّل الطلب')}
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
          <section ref={access} className="jd-paper jd-access">
            <h3>{l('What your teacher sees', 'ما يراه معلمك')}</h3>
            <Toggle
              icon={<ShieldCheck size={20} />}
              label={l('Share workload estimate', 'مشاركة تقدير الوقت')}
              detail={
                share
                  ? l('Your calendar stays private.', 'يبقى تقويمك خاصًا.')
                  : l(
                      'Off. Turn on to include your estimate in the class totals.',
                      'متوقف. فعّله ليشمل إجمالي الصف تقديرك.',
                    )
              }
              active={share}
              onSet={(enabled) => save(update(w, 'share', enabled))}
            />
            <Toggle
              icon={<HandHeart size={20} />}
              label={l('Ask for a check-in', 'طلب متابعة')}
              detail={
                help
                  ? l('Your teacher can see your request.', 'يرى معلمك طلب المتابعة.')
                  : l('A separate request for support.', 'طلب منفصل للدعم.')
              }
              active={help}
              onSet={(enabled) => save(update(w, 'help', enabled))}
            />
            <button type="button" className="jd-teacherlink" onClick={toTeacher}>
              {l('See the teacher view', 'انتقل إلى واجهة المعلم')}
              <ArrowRight size={17} />
            </button>
          </section>
        </div>
      </div>
    </main>
  );
}

function TeacherView({
  ar,
  l,
  info,
  minutes,
  setMinutes,
  selected,
  pick,
  back,
  simulate,
  hasTrial,
}: Lang & {
  simulate?: (day: number) => void;
  hasTrial: boolean;
  info: ClassInfo;
  minutes: number;
  setMinutes: (v: number) => void;
  selected: number;
  pick: (n: number) => void;
  back: () => void;
}) {
  const t = info;
  const [show, setShow] = useState(false),
    [copied, setCopied] = useState('');
  const weekDays = ar ? arabicDays : days;
  const day = selected >= 0 ? selected : t.first >= 0 ? t.first : 3;
  const fit = t.fits[day],
    delta = fit - (t.fits[t.first] ?? fit);
  const summary = brief(t, day, ar);
  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(l('Copied. Nothing was sent.', 'تم النسخ دون إرسال.'));
    } catch {
      setCopied(l('Select the text and copy it manually.', 'حدد النص وانسخه يدوياً.'));
    }
  }
  return (
    <main id="main" className="jd-teacher">
      <div className="jd-title">
        <div>
          <div className="jd-eyebrow">
            <i />
            {l('10B · Physics · Teacher', 'الصف 10B · الفيزياء · المعلم')}
          </div>
          <h1>{l('When can the class finish?', 'متى يستطيع الصف إنهاء العمل؟')}</h1>
        </div>
        <button type="button" className="jd-smallbutton" onClick={back}>
          <ArrowLeft size={16} />
          {l('Student view', 'واجهة الطالب')}
        </button>
      </div>
      <div className="jd-grid">
        <section className="jd-paper jd-compare">
          <header>
            <h2>
              {hasTrial ? l('Compare other dates', 'قارن مواعيد أخرى') : l('New assignment', 'مهمة جديدة')}
            </h2>
            <select
              value={minutes}
              aria-label={l('New work in minutes', 'مدة المهمة بالدقائق')}
              onChange={(e) => {
                setMinutes(+e.target.value);
                pick(-1);
              }}
            >
              {[30, 60, 90, 120, 150, 180].map((n) => (
                <option key={n} value={n}>
                  {n}
                  {l(' minutes', ' دقيقة')}
                </option>
              ))}
            </select>
          </header>
          <p className="jd-subtle">
            {l(
              'Choose a deadline. Each bar counts students who have time after other work and breaks.',
              'اختر يومًا لمعرفة عدد من لديهم وقت بعد المهام الحالية وفترات الراحة.',
            )}
          </p>
          <div className="jd-bars" role="group" aria-label={l('Compare deadlines', 'مقارنة مواعيد التسليم')}>
            {t.fits.map((value, i) => (
              <button
                key={i}
                type="button"
                aria-label={weekDays[i] + ' · ' + value + '/' + t.total}
                aria-pressed={day === i}
                onClick={() => pick(i)}
              >
                <strong>{value}</strong>
                <span className="jd-track">
                  <span style={{ height: (100 * value) / t.total + '%' }} />
                </span>
                <span>{ar ? weekDays[i] : weekDays[i].slice(0, 3)}</span>
              </button>
            ))}
          </div>
          <dl className="jd-counts">
            {[
              [fit, l('Can finish', 'لديهم وقت')],
              [t.total - t.unknown - fit, l('Need time', 'يحتاجون وقتًا')],
              [t.unknown, l('Unknown', 'غير معروف')],
            ].map(([n, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
          <div className="jd-note">
            <LockKeyhole size={16} />
            {l(
              'A missing estimate stays unknown. Private events never appear here.',
              'يبقى التقدير المفقود مجهولًا. لا تظهر هنا المواعيد الخاصة.',
            )}
          </div>
        </section>
        <div className="jd-aside">
          <section className="jd-paper jd-decide" aria-live="polite">
            <div className="jd-pickhead">
              <div>
                <div className="jd-eyebrow">{l('Your deadline', 'موعدك المختار')}</div>
                <h2>{weekDays[day]}</h2>
              </div>
              <img width="78" height="78" alt="" src={img('dates')} />
            </div>
            <p className="jd-can">
              <strong>
                {fit} {l('of', 'من')} {t.total}
              </strong>{' '}
              {l('can fit the work by then.', 'يمكنهم إنهاء العمل بحلول هذا الموعد.')}
            </p>
            <p>
              {t.first < 0
                ? l(
                    'No day has a majority. Try reducing the task length.',
                    'لا يوجد يوم يناسب الأغلبية. جرّب تقليل مدة المهمة.',
                  )
                : day === t.first
                  ? l(
                      'This is the first day that works for more than half the class.',
                      'هذا أول يوم يناسب أكثر من نصف الصف.',
                    )
                  : l(
                      'More than half can finish by ' + weekDays[t.first] + '. ',
                      'أول أغلبية يوم ' + weekDays[t.first] + '. ',
                    ) +
                    (delta > 0
                      ? l(
                          'That gives ' +
                            delta +
                            ' more ' +
                            (delta === 1 ? 'student' : 'students') +
                            ' enough time.',
                          'يوفر هذا الموعد وقتًا لعدد إضافي من الطلاب يبلغ ' + delta + '.',
                        )
                      : delta < 0
                        ? l('This date leaves less time.', 'هذا الموعد يتيح وقتًا أقل.')
                        : l('The estimate is the same.', 'التقدير نفسه.'))}
            </p>
            {day !== 3 && t.fits[3] > fit && (
              <button type="button" className="jd-inlinelink" onClick={() => pick(3)}>
                {l('Compare Thursday', 'قارن الخميس')}
                <ChevronRight size={16} />
              </button>
            )}
            <button
              type="button"
              className="jd-primary jd-full"
              onClick={() => {
                setShow(true);
                setCopied('');
              }}
            >
              <FileText size={17} />
              {l('Prepare a Teams brief', 'تجهيز مسودة تيمز')}
            </button>
          </section>
          <section className="jd-paper jd-support">
            <HandHeart size={22} />
            <div>
              <h3>
                {t.help
                  ? l('Sam requested a check-in', 'طلب سام متابعة')
                  : l('No check-ins requested', 'لا توجد طلبات متابعة')}
              </h3>
              <p>
                {l(
                  'Students can ask for help independently of sharing an estimate.',
                  'يمكن للطالب طلب الدعم دون مشاركة تقدير الوقت.',
                )}
              </p>
            </div>
          </section>
        </div>
      </div>
      {show && (
        <Scene title={l('Review your brief', 'راجع المسودة')} close={() => setShow(false)}>
          <p>
            {l(
              'You decide what to publish in Teams. This draft excludes student names, availability and private events.',
              'أنت تقرر ما تنشره في تيمز. تستثني المسودة الأسماء والوقت المتاح والمواعيد الخاصة.',
            )}
          </p>
          <pre>{summary}</pre>
          {simulate ? (
            <button type="button" className="jd-primary jd-full" onClick={() => simulate(day)}>
              {l('Try in student plan', 'جرّب في خطة الطالب')}
              <ArrowRight size={16} />
            </button>
          ) : (
            <p>
              {l(
                'Plan the report as a student first to try this assignment in the same week.',
                'خطّط للتقرير كطالب أولاً لتجربة هذه المهمة في الأسبوع نفسه.',
              )}
            </p>
          )}
          <div className="jd-buttons">
            <button type="button" className="jd-light" onClick={copy}>
              <Copy size={16} />
              {l('Copy brief', 'نسخ المسودة')}
            </button>
            <button type="button" className="jd-light" onClick={() => setShow(false)}>
              {l('Done', 'تم')}
            </button>
          </div>
          <small role="status">
            {copied || l('Sample only. Nothing will be sent.', 'تجربة فقط. لن يتم إرسال شيء.')}
          </small>
        </Scene>
      )}
    </main>
  );
}

export default function JudgeDesk() {
  const [ar, setAr] = useState(false);
  const l: L = (en, arabic) => (ar ? arabic : en);
  const [w, save] = useState(openWeek);
  const [role, choose] = useState<Role>('student');
  const [minutes, setMinutes] = useState(120),
    [selected, pick] = useState(-1);
  const [dashboard, inspect] = useState(false);
  const [session, resetSession] = useState(0);
  const [tour, setTour] = useState(false);
  const [start, landing] = useState<
    'agent' | 'sources' | 'routine' | 'privacy' | 'support' | 'create' | 'college' | 'opportunities'
  >('agent');
  const [light, setLight] = useState(true);
  const [docs, store] = useState<Record<Role, AgentFile[]>>({ student: [], teacher: [], admin: [] });
  const [modal, show] = useState<'guide' | 'prices' | 'reset'>();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('lang') === 'ar') setAr(true);
    if (params.get('guide') === '1') setTour(true);
    const first = params.get('open');
    const initialRole = params.get('role');
    if (initialRole === 'teacher' || initialRole === 'admin') choose(initialRole);
    else if (first === 'college' || first === 'create' || first === 'opportunities') {
      landing(first);
      resetSession(1);
    }
    if (params.get('view') === 'planner' && initialRole !== 'admin') inspect(true);
  }, []);
  const lang = { ar, l };
  const teamsAllowed = student(w).access.teams;
  const imported = teamsAllowed && w.campus.work[0].recipients === null;
  function go(next: Role, first: typeof start = 'agent') {
    landing(first);
    if (next === 'admin') inspect(false);
    choose(next);
    pick(-1);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function openExample(target: Destination) {
    show(undefined);
    if (target === 'close') return;
    const next = target === 'compare' ? 'teacher' : 'student';
    if (next !== role) go(next);
    const selector =
      target === 'compare'
        ? '.jd-compare select'
        : target === 'sharing'
          ? '.jd-access .jd-toggle'
          : target === 'message'
            ? '.jd-chat input, .jd-chat textarea, .jd-chat button'
            : imported
              ? '.jd-list'
              : '#jd-minutes';
    requestAnimationFrame(() => {
      const element = document.querySelector<HTMLElement>('.judge-desk ' + selector);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
  }
  function restart() {
    store({ student: [], teacher: [], admin: [] });
    resetSession((n) => n + 1);
    setTour(false);
    inspect(false);
    save(openWeek());
    setMinutes(120);
    show(undefined);
    go('student');
  }
  return (
    <>
      {!dashboard && (
        <AgentHome
          key={session + role}
          view={role === 'student' ? student(w) : role === 'teacher' ? teacherView(w) : adminView(w)}
          ar={ar}
          write={async (action) => {
            const next = commitSample(w, role, action);
            if (!next) return false;
            save(next);
            return true;
          }}
          askClass={sampleCheck(clearAssignment(w).campus, teacherView(w).actor, student(w).now)}
          sample={{
            asset: img,
            week: w,
            save,
            go,
            start,
            light,
            setLight,
            tryWork: (duration, d) => {
              save(simulateAssignment(w, duration, d));
              go('student');
            },
            reset: () => show('reset'),
            minutes,
            setMinutes,
            selected,
            pick,
          }}
          changeLanguage={() => setAr(!ar)}
          inspect={() => {
            if (role === 'admin') go('teacher');
            inspect(true);
          }}
          openGuide={tour}
          onGuided={() => {
            setTour(false);
            const url = new URL(window.location.href);
            url.searchParams.delete('guide');
            if (location.protocol !== 'file:')
              history.replaceState(history.state, '', url.pathname + url.search + url.hash);
          }}
          files={docs[role]}
          saveFiles={(files) => store({ ...docs, [role]: files })}
        />
      )}
      <div
        className="judge-desk"
        hidden={!dashboard && modal !== 'reset'}
        data-overlay={!dashboard}
        lang={ar ? 'ar' : 'en'}
        dir={ar ? 'rtl' : 'ltr'}
      >
        {dashboard && (
          <>
            <div className="jd-header">
              <div className="jd-wrap">
                <button
                  className="jd-brand jd-back-agent"
                  onClick={() => inspect(false)}
                  aria-label={l('Back to Murshid', 'العودة إلى مرشد')}
                >
                  <ArrowLeft size={17} />
                  <img src={img('bot')} alt="" width="39" height="39" />
                  {l('Murshid', 'مرشد')}
                </button>
                <nav aria-label={l('Select role', 'اختر الدور')}>
                  <button aria-pressed={role === 'student'} onClick={() => go('student')}>
                    <GraduationCap size={17} />
                    {l('Student', 'الطالب')}
                  </button>
                  <button aria-pressed={role === 'teacher'} onClick={() => go('teacher')}>
                    <UsersRound size={16} />
                    {l('Teacher', 'المعلم')}
                  </button>
                </nav>
                <div className="jd-tools">
                  <button className="jd-language" onClick={() => setAr(!ar)} lang={ar ? 'en' : 'ar'}>
                    {l('العربية', 'English')}
                  </button>
                  <button className="jd-guide-open" aria-haspopup="dialog" onClick={() => show('guide')}>
                    <BookOpen size={17} />
                    {l('Guide', 'الدليل')}
                  </button>
                  <button
                    className="jd-icon"
                    aria-label={l('Start over', 'البدء من جديد')}
                    title={l('Start over', 'البدء من جديد')}
                    onClick={() => show('reset')}
                  >
                    <RotateCcw size={18} />
                  </button>
                </div>
              </div>
            </div>
            <div className="jd-wrap">
              {role === 'teacher' ? (
                <TeacherView
                  {...lang}
                  hasTrial={w.campus.work.some((t) => t.id === 'practice')}
                  simulate={
                    imported
                      ? (day) => {
                          save(simulateAssignment(w, minutes, day));
                          go('student');
                        }
                      : undefined
                  }
                  info={teacher(w, minutes)}
                  minutes={minutes}
                  setMinutes={setMinutes}
                  selected={selected}
                  pick={pick}
                  back={() => go('student')}
                />
              ) : !teamsAllowed ? (
                <main className="jd-disabled">
                  <h1>{l('Teams assignments are off', 'تكليفات تيمز مغلقة')}</h1>
                  <p>
                    {l(
                      'You can still plan private tasks and protect your routine.',
                      'يمكنك تنظيم مهامك الخاصة وحماية أوقاتك.',
                    )}
                  </p>
                  <button
                    onClick={() => {
                      landing('agent');
                      inspect(false);
                    }}
                  >
                    {l('Back to Murshid', 'العودة إلى مرشد')} <ArrowRight size={15} />
                  </button>
                </main>
              ) : imported ? (
                <StudentView
                  key={ar ? 'ar' : 'en'}
                  {...lang}
                  w={w}
                  save={save}
                  toTeacher={() => go('teacher')}
                />
              ) : (
                <Entry
                  {...lang}
                  onPlan={(n) => {
                    save(addReport(w, n));
                    go('student');
                  }}
                />
              )}
              <footer>
                <span>
                  <ShieldCheck size={16} />
                  {l(
                    'Sample class · Runs in this tab · Refresh to reset',
                    'صف تجريبي · يعمل في هذه الصفحة · حدّث الصفحة لإعادة التجربة',
                  )}
                </span>
                <button onClick={() => show('prices')}>
                  {l('How it works & pricing', 'طريقة العمل والأسعار')}
                  <ArrowUpRight size={16} />
                </button>
              </footer>
            </div>
            {(modal === 'guide' || modal === 'prices') && (
              <MurshidGuide
                role="sample"
                ar={ar}
                needsReport={!imported}
                initial={
                  modal === 'prices' ? 'prices' : role === 'teacher' ? 'dates' : imported ? 'move' : 'plan'
                }
                onClose={() => show(undefined)}
                onOpen={openExample}
              />
            )}
          </>
        )}
        {modal === 'reset' && (
          <Scene
            title={l('Start the sample week again?', 'إعادة الأسبوع التجريبي؟')}
            close={() => show(undefined)}
          >
            <p>
              {l(
                'This clears the sample plan, conversation and files in this tab. Download any documents you want to keep first.',
                'سيؤدي هذا إلى مسح التغييرات التجريبية في هذه الصفحة فقط. مساحة عملك منفصلة.',
              )}
            </p>
            <div className="jd-buttons">
              <button className="jd-primary" onClick={restart}>
                {l('Reset sample', 'إعادة التجربة')}
              </button>
              <button className="jd-light" onClick={() => show(undefined)}>
                {l('Cancel', 'إلغاء')}
              </button>
            </div>
          </Scene>
        )}
      </div>
    </>
  );
}
