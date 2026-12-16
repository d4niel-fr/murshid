'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUp, X, CalendarPlus, FileDown, CalendarRange, Settings2 } from 'lucide-react';
import { Clay } from '@murshid/design/learning';
import {
  ask,
  dayAfter,
  dayKey,
  fit,
  pretty,
  time,
  resourceLink,
  type Role,
  type Work,
  type Space,
  type Draft,
  type Answer,
  type Schedule,
} from './plan';

export function Modal({ children, close, title }: { children: ReactNode; close: () => void; title: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="editDesk"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button className="face" onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  );
}

export function Editor({
  role,
  space,
  ar,
  draft,
  close,
  save,
}: {
  role: Role;
  space: Space;
  ar: boolean;
  draft: Draft;
  close: () => void;
  save: (t: Work) => void;
}) {
  const l = (a: string, b: string) => (ar ? b : a);
  const [date, pick] = useState(draft.date || '');
  const [duration, change] = useState(String(draft.minutes || ''));
  const profile = space.profiles[role]!;
  const [group, select] = useState(profile.group);
  const [error, warn] = useState('');
  const now = new Date();
  const isExam = role === 'admin',
    teacher = role === 'teacher';
  const title = isExam
    ? l('Add a school date', 'إضافة اختبار')
    : teacher
      ? l('Post an assignment', 'نشر واجب')
      : l('Add schoolwork', 'إضافة مهمة');
  const subjects = profile.subjects
    .split(/[,،]/)
    .map((x) => x.trim())
    .filter(Boolean);
  return (
    <Modal close={close} title={title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const get = (key: string) => String(f.get(key) ?? '').trim();
          if (!get('title') || !group.trim())
            return warn(l('Enter a title and a class.', 'أدخل العنوان والصف.'));
          if (get('resource') && !resourceLink(get('resource')))
            return warn(l('Use a full https or http link.', 'استخدم رابطًا صحيحًا.'));
          save({
            owner: role,
            id: crypto.randomUUID(),
            group: group.trim(),
            title: get('title'),
            subject: get('subject'),
            resource: get('resource'),
            date,
            minutes: Number(duration),
          });
        }}
      >
        <label>
          {l('Title', 'العنوان')}
          <input name="title" defaultValue={draft.title} maxLength={90} required />
        </label>
        <div className="split">
          <label>
            {l('Subject', 'المادة')}
            <input name="subject" list="subjects" maxLength={42} />
            <datalist id="subjects">
              {subjects.map((s, i) => (
                <option key={i}>{s}</option>
              ))}
            </datalist>
          </label>
          {isExam ? (
            <label>
              {l('Class', 'الصف')}
              <input
                list="groups"
                maxLength={38}
                value={group}
                required
                onChange={(e) => select(e.target.value)}
              />
              <datalist id="groups">
                {space.classes.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </datalist>
            </label>
          ) : (
            <label>
              {l('Class', 'الصف')}
              <input value={group} readOnly />
            </label>
          )}
        </div>
        <div className="split">
          <label>
            {isExam ? l('Exam date', 'موعد الاختبار') : l('Due by', 'موعد التسليم')}
            <input
              name="date"
              type="date"
              min={dayKey()}
              max={dayAfter(dayKey(), 90)}
              required
              value={date}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
          <label>
            {isExam ? l('Prep minutes', 'دقائق المراجعة') : l('Minutes', 'الدقائق')}
            <input
              name="minutes"
              inputMode="numeric"
              type="number"
              min="5"
              max="360"
              required
              value={duration}
              onChange={(e) => change(e.target.value)}
            />
          </label>
        </div>
        <div className="options">
          {[15, 30, 45, 60].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={Number(duration) === n}
              onClick={() => change(String(n))}
            >
              {n} {l('min', 'د')}
            </button>
          ))}
        </div>
        {teacher && Number(duration) > 0 && (
          <fieldset>
            <legend>{l('Check a deadline', 'قارن المواعيد')}</legend>
            <div className="options">
              {[1, 2, 3, 4].map((n) => {
                const day = dayAfter(dayKey(), n),
                  ok = fit(space, group, Number(duration), day, now);
                return (
                  <button type="button" key={day} aria-pressed={date === day} onClick={() => pick(day)}>
                    {pretty(day, ar)}
                    <br />
                    {ok === null ? '—' : ok ? l('Fits', 'يناسب') : l('Tight', 'مزدحم')}
                  </button>
                );
              })}
            </div>
            <p>
              {l(
                'Uses the available time of the student set up for this class. A dash means there is no matching student.',
                'تقدير مبني على وقت الطالب المسجل في هذا الصف. تعني الشرطة أنه لا يوجد طالب.',
              )}
            </p>
            {!space.profiles.student && (
              <a
                className="linkDesk setupLink"
                href="/demo/student?join=teacher"
                target="_blank"
                rel="noreferrer"
              >
                {l('Set up a student in this class', 'أضف طالباً إلى هذا الصف')} ↗
              </a>
            )}
          </fieldset>
        )}
        <label>
          {l('Material link (optional)', 'رابط المادة (اختياري)')}
          <input name="resource" type="url" maxLength={210} placeholder="https://" dir="ltr" />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="mainBtn">
          {isExam
            ? l('Save date', 'حفظ الموعد')
            : teacher
              ? l('Post to class', 'نشر للصف')
              : l('Add to plan', 'أضف للخطة')}
        </button>
      </form>
    </Modal>
  );
}

type Line = { who: 'bot' | 'me'; text: string; action?: Answer['action']; draft?: Draft; origin?: string };
type AssistantProps = {
  role: Role;
  ar: boolean;
  work: Work[];
  plan: Schedule;
  act: (action: Answer['action'], draft?: Draft) => void;
};
export function Assistant({ role, ar, work, plan, act }: AssistantProps) {
  const l = (a: string, b: string) => (ar ? b : a);
  const [lines, set] = useState<Line[]>([]);
  const [input, type] = useState('');
  const [busy, working] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const student = role === 'student',
    teacher = role === 'teacher';
  const prompts = [
    student
      ? l('What should I work on next?', 'بم أبدأ اليوم؟')
      : teacher
        ? l('What is due this week?', 'ما المطلوب هذا الأسبوع؟')
        : l('Which classes have deadlines?', 'ما الصفوف التي لديها مواعيد؟'),
    student
      ? l('Add a deadline', 'أضف موعد تسليم')
      : teacher
        ? l('Compare dates for an assignment', 'قارن مواعيد واجب')
        : l('Add an exam', 'أضف اختبارًا'),
    l('Make a PDF', 'أنشئ ملف PDF'),
  ];
  const labels = {
    pdf: l('Download PDF', 'تنزيل PDF'),
    calendar: l('Save calendar', 'احفظ التقويم'),
    add: l('Review details', 'راجع التفاصيل'),
    setup: l('Edit preferences', 'عدّل التفضيلات'),
    plan: l('See my plan', 'اعرض الخطة'),
    none: '',
  };
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [lines, busy]);
  const entries = student
    ? plan.blocks.map((b) => b.date + ' ' + time(b.at) + ' – ' + time(b.end) + ' · ' + b.task.title)
    : work.map((w) => w.date + ' · ' + w.group + ' · ' + w.title + ' · ' + w.minutes + ' min');
  const data = student
    ? [...entries, ...plan.conflicts.map((x) => x.task.title + ' · ' + x.minutes + ' min unscheduled')]
    : entries;
  function rules(msg: string): Line {
    const line = (text: string, action?: Line['action']): Line => ({ who: 'bot', text, action });
    if (/explain|solve|teach\b|quiz|answer my|اشرح|حل لي/i.test(msg))
      return line(
        l(
          'Your teacher can help with the lesson. I can reserve time for it and keep the material link with your task.',
          'يمكن لمعلّمك شرح الدرس. أستطيع حجز وقت له وحفظ رابط المادة.',
        ),
        'add',
      );
    if (/prefer|protect|hobb|change my|وقت فراغ|هواي/i.test(msg))
      return line(l('You can adjust your availability and class here.', 'هنا يمكنك تعديل وقتك وصفك.'), 'setup');
    if (msg === prompts[1] || /add|create (a )?(task|exam)|post |أضف|إضافة/i.test(msg))
      return line(
        l('Review the title, time and date before saving.', 'راجع العنوان والوقت والتاريخ قبل الحفظ.'),
        'add',
      );
    if (!work.length)
      return line(
        l(
          'There’s nothing on the calendar yet. Add your first deadline to get started.',
          'لا توجد مواعيد حتى الآن. أضف الموعد الأول.',
        ),
        'add',
      );
    if (/pdf|print|طباعة/i.test(msg))
      return line(
        l('I can put the schedule and deadlines into one PDF.', 'أستطيع جمع الخطة والمواعيد في ملف واحد.'),
        'pdf',
      );
    if (/calendar|تقويم/i.test(msg))
      return line(
        l('Open the calendar file in your calendar app.', 'افتح الملف في تطبيق التقويم.'),
        'calendar',
      );
    return line(
      data.length ? data.slice(0, 5).join('\n') : l('Your open list is clear.', 'أنهيت جميع المهام.'),
      'plan',
    );
  }
  async function send(text: string) {
    const msg = text.trim();
    if (!msg || busy) return;
    working(true);
    type('');
    set((v) => [...v, { who: 'me', text: msg }]);
    const basic = rules(msg);
    const shortcut =
      basic.action === 'pdf' || basic.action === 'calendar' || /explain|solve|teach\b|quiz|اشرح/i.test(msg);
    const a: Answer = shortcut
      ? { source: 'rules' }
      : await ask(role, ar, {
          message: msg,
          schedule: data.slice(0, 50).map((s) => s.slice(0, 250)),
          history: lines.slice(-4).map(({ who, text }) => ({ who, text: text.slice(0, 650) })),
        });
    const fixed =
      basic.action === 'pdf' ||
      basic.action === 'calendar' ||
      (!work.length && basic.action === 'add' && a.action !== 'add') ||
      /explain|solve|teach\b|quiz|اشرح/i.test(msg);
    const answer: Line =
      a.source === 'model' && a.text && !fixed
        ? {
            who: 'bot',
            action: a.action === 'none' ? undefined : a.action,
            draft: a.draft,
            text: a.text.replace(/\*\*([^*]+)\*\*/g, '$1'),
            origin: 'AI',
          }
        : {
            ...basic,
            origin:
              a.reason === 'unavailable'
                ? l('Planner · AI unavailable', 'المخطط · تعذّر الاتصال')
                : l('Planner', 'المخطط'),
          };
    set((v) => [...v, answer]);
    working(false);
  }
  return (
    <div className="deskChat">
      <div className="transcript" aria-live="polite" ref={feed}>
        {!lines.length && (
          <div className="welcomer">
            <Clay size={100} />
            <h2>
              {student
                ? l('What needs organising?', 'ما الذي تريد ترتيبه؟')
                : teacher
                  ? l('What’s ahead for class?', 'ما القادم لصفك؟')
                  : l('How is the week looking?', 'كيف يبدو الأسبوع؟')}
            </h2>
            <p>
              {l(
                'I can organise work, compare dates and make a PDF.',
                'أرتّب المهام وأقارن المواعيد وأجهّز ملف PDF.',
              )}
            </p>
            {prompts.map((s) => (
              <button key={s} onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {lines.map((row, n) => (
          <div key={n} className={'msg ' + row.who}>
            {row.who === 'bot' && (
              <small>
                <Clay size={30} />
                Murshid · {row.origin}
              </small>
            )}
            {row.text}
            {row.action && row.action !== 'none' && (
              <button className="offer" onClick={() => act(row.action, row.draft)}>
                {row.action === 'add' ? (
                  <CalendarPlus size={18} />
                ) : row.action === 'pdf' ? (
                  <FileDown size={18} />
                ) : row.action === 'setup' ? (
                  <Settings2 size={18} />
                ) : (
                  <CalendarRange size={18} />
                )}
                {labels[row.action]}
              </button>
            )}
          </div>
        ))}
        {busy && (
          <div className="msg bot">
            <Clay size={37} />
            {l('Checking the schedule…', 'أراجع الخطة…')}
          </div>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <div>
          <textarea
            rows={1}
            placeholder={l('Message Murshid', 'راسل مرشد')}
            aria-label={l('Message Murshid', 'راسل مرشد')}
            value={input}
            maxLength={1000}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
          />
          <button className="face" disabled={busy || !input.trim()} aria-label={l('Send', 'إرسال')}>
            <ArrowUp size={20} />
          </button>
        </div>
        <p>
          {l(
            'Messages and schedule labels may go to AI. Leave personal details out.',
            'قد تُرسل الرسائل وعناوين المهام للذكاء الاصطناعي. تجنّب التفاصيل الشخصية.',
          )}
        </p>
      </form>
    </div>
  );
}
