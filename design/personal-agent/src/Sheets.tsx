import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  Globe,
  LockKeyhole,
  ShieldCheck,
  Users,
  X,
  Moon,
  Sun,
  PenLine,
  BookOpen,
  type LucideIcon,
} from 'lucide-react';
import { accessFor, clock, connectorIds, minute, type SchoolConnector } from '@murshid/core/compass';
import { now, student, adminView, dayLabel, type Week } from '@/components/judges/week';
import {
  dates,
  calendarDay,
  formatDay,
  reportOffer,
  hasDeadline,
  upcoming,
  range,
  time,
  titleFor,
  type Offer,
  type EventRun,
} from './plan';
import type { Localise, Role } from './Presence';

type Locale = { ar: boolean; l: Localise };
export type Panel =
  | 'browse'
  | 'week'
  | 'sources'
  | 'tools'
  | 'details'
  | 'settings'
  | 'guide'
  | 'reset'
  | 'access'
  | 'classes'
  | 'teacher'
  | 'sharing'
  | 'estimate'
  | 'assignments';
export function Sheet({
  title,
  close,
  back,
  children,
  ar,
}: {
  title: string;
  close: () => void;
  back?: () => void;
  children: ReactNode;
  ar: boolean;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = box.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={box}
      className="sheet"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <article>
        <div className="sheet-title">
          {back && (
            <button className="circle" onClick={back} aria-label={ar ? 'رجوع' : 'Back'}>
              <ArrowLeft size={18} className="next" />
            </button>
          )}
          <h2 id={id}>{title}</h2>
          <button className="circle" onClick={close} aria-label={ar ? 'إغلاق' : 'Close'}>
            <X size={18} />
          </button>
        </div>
        {children}
      </article>
    </dialog>
  );
}
export function Row({
  icon: Icon,
  title,
  hint,
  action,
  end,
}: {
  icon: LucideIcon;
  title: string;
  hint?: ReactNode;
  action?: () => void;
  end?: ReactNode;
}) {
  const content = (
    <>
      <Icon aria-hidden size={20} />
      <span className="row-label">
        <strong>{title}</strong>
        {hint && <span>{hint}</span>}
      </span>
      {end ?? (action ? <ChevronRight className="next" size={16} /> : null)}
    </>
  );
  return action ? (
    <button className="row" onClick={action}>
      {content}
    </button>
  ) : (
    <div className="row">{content}</div>
  );
}
export function WeekSheet({
  ar,
  l,
  w,
  day,
  setDay,
  write,
}: Locale & { w: Week; day: string; setDay: (day: string) => void; write: () => void }) {
  const [full, showAll] = useState(false);
  const rows = upcoming(w, day, full);
  const jobs = student(w).jobs.filter((j) => j.due === day && hasDeadline(w, j.id));
  return (
    <>
      <div className="dates" role="group" aria-label={l('Choose a day', 'اختر اليوم')}>
        {dates.map((d) => (
          <button
            key={d}
            onClick={() => setDay(d)}
            aria-pressed={d === day}
            aria-label={dayLabel(d, ar) + ' ' + calendarDay(d)}
          >
            <span>{dayLabel(d, ar).slice(ar ? 2 : 0, ar ? 3 : 1)}</span>
            <b>{calendarDay(d)}</b>
          </button>
        ))}
      </div>
      <div className="sheet-sub">
        <span>
          {day === now.day && !full ? l('After school', 'بعد المدرسة') : formatDay(day, ar)} ·{' '}
          {l('Dubai time', 'توقيت دبي')}
        </span>
        {day === now.day && (
          <button onClick={() => showAll(!full)}>
            {full ? l('After school', 'بعد المدرسة') : l('Full day', 'اليوم كاملًا')}
          </button>
        )}
      </div>
      <div key={day} className="day-page">
        {rows.map((g, n) => (
          <Row
            key={n}
            icon={g.slots.length ? CalendarDays : Clock3}
            title={titleFor(g.title, ar)}
            hint={
              <>
                <bdi dir="ltr">{range(g.start, g.end, ar)}</bdi>
                {g.slots.length > 1 && ' · ' + l(g.slots.length + ' sessions', g.slots.length + ' جلسات')}
              </>
            }
          />
        ))}
        {!rows.some((g) => g.slots.length) && (
          <Row
            icon={CalendarDays}
            title={l('No study sessions saved', 'لا توجد جلسات دراسة محفوظة')}
            hint={l('Only approved plans appear here.', 'تظهر هنا الخطط المعتمدة فقط.')}
          />
        )}
        {jobs.map((j) => (
          <Row
            key={j.id}
            icon={FileText}
            title={titleFor(j.title, ar)}
            hint={
              <>
                {l('Due at ', 'موعد التسليم ')}
                <bdi dir="ltr">{time(j.by, ar)}</bdi>
              </>
            }
          />
        ))}
        <Row
          icon={ShieldCheck}
          title={l('Private to you', 'خاص بك')}
          hint={l('Your school can’t see your personal events.', 'لا يمكن للمدرسة رؤية مواعيدك الخاصة.')}
        />
      </div>
      <button className="full-action" onClick={write}>
        <PenLine size={16} />
        {l('Change my plan', 'تعديل الخطة')}
      </button>
    </>
  );
}
export function Evidence({ ar, l, w, role, offer }: Locale & { role: Role; w: Week; offer?: Offer }) {
  if (role === 'teacher')
    return (
      <>
        <Row
          icon={Users}
          title={l('10B Physics', 'الفيزياء 10B')}
          hint={l(
            'Only shared capacity counts toward a deadline check. Students who don’t share are kept separate.',
            'نحسب فقط الأوقات التي وافق الطلاب على مشاركتها. من يرفض المشاركة يبقى خارج الحساب.',
          )}
        />
        <Row
          icon={ShieldCheck}
          title={l('No personal calendars', 'بدون تقاويم خاصة')}
          hint={l(
            'The model receives totals and proposed dates. It cannot see the reasons behind a busy evening.',
            'يتلقى النموذج الأعداد والتواريخ المقترحة فقط ولا يرى أسباب الانشغال.',
          )}
        />
        <Row
          icon={FileText}
          title={l('You decide what to publish', 'أنت تقرر ما تنشره')}
          hint={l(
            'Changes here affect a sample class. Real assignments stay in Teams.',
            'هذه تجربة لصف افتراضي. الواجبات الحقيقية تبقى في تيمز.',
          )}
        />
      </>
    );
  if (role === 'admin')
    return (
      <Row
        icon={LockKeyhole}
        title={l('A sample school', 'مدرسة تجريبية')}
        hint={l(
          'Change access to sample sources for one student at a time. No real school accounts are connected.',
          'تحكم في مصادر تجريبية لكل طالب على حدة. لا يوجد اتصال بأي حسابات حقيقية.',
        )}
      />
    );
  if (offer?.invite)
    return (
      <>
        <Row
          icon={CalendarDays}
          title={l('School calendar', 'التقويم المدرسي')}
          hint={l(
            'Robotics club meets tonight, 5:30 – 7 pm. This is a sample invite.',
            'يجتمع نادي الروبوتات الليلة من 5:30 إلى 7 مساءً. هذه دعوة تجريبية.',
          )}
        />
        <Row
          icon={FileText}
          title={l('Your physics report', 'تقرير الفيزياء')}
          hint={l(
            'The club overlaps the first hour of your original plan. Starting at 7 pm leaves you done by ' +
              time(offer.changes[1].end) +
              '.',
            'يتعارض النادي مع الساعة الأولى من خطتك الأصلية. ابدأ الساعة 7 مساءً لتنتهي بحلول ' +
              time(offer.changes[1].end, true) +
              '.',
          )}
        />
        <Row
          icon={ShieldCheck}
          title={l('Private to you', 'خاص بك')}
          hint={l(
            'This only changes your sample calendar. No reply goes to the club.',
            'يتغير التقويم التجريبي فقط. لن يُرسل أي رد إلى النادي.',
          )}
        />
      </>
    );
  const v = student(w);
  const p = v.journal.prefs;
  const home = upcoming(w, now.day).find((g) => g.title === 'Family time');
  const slots = offer?.changes.flatMap((c) => c.slots) ?? [];
  const minutes = slots.reduce((n, s) => n + s.end - s.at, 0);
  return (
    <>
      {v.access.teams && (
        <Row
          icon={FileText}
          title="Microsoft Teams"
          hint={l(
            '10B Physics posted a lab report due Wednesday, 30 Dec at 9 am.',
            'تقرير مختبر الفيزياء للصف 10B مطلوب الأربعاء 30 ديسمبر الساعة 9 صباحًا.',
          )}
        />
      )}
      <Row
        icon={CalendarDays}
        title={l('Your calendar', 'تقويمك')}
        hint={
          <>
            {home &&
              (ar
                ? 'ينتهي وقت العائلة الساعة ' + time(home.end, true) + '. '
                : 'Family time ends at ' + time(home.end) + '. ')}
            {l('Your study hours are ', 'ساعات دراستك ')}
            <bdi dir="ltr">{range(p.start, p.end, ar)}</bdi>.
          </>
        }
      />
      <Row
        icon={Clock3}
        title={l('Your study rhythm', 'فترات الدراسة')}
        hint={
          (slots.length
            ? l(
                minutes +
                  ' min across ' +
                  slots.length +
                  ' ' +
                  (slots.length === 1 ? 'session. ' : 'sessions. '),
                minutes + ' دقيقة موزعة على ' + slots.length + ' جلسات. ',
              )
            : '') +
          l(
            'Up to ' + p.focus + ' minutes at a time, with a five-minute break between sessions.',
            'كل جلسة لا تتجاوز ' + p.focus + ' دقيقة، مع خمس دقائق للاستراحة بين الجلسات.',
          )
        }
      />
      <Row
        icon={ShieldCheck}
        title={l('Private to you', 'خاص بك')}
        hint={l(
          'This demo uses a sample class. Your teacher can’t see your calendar or these messages.',
          'صف تجريبي. لا يستطيع المعلم رؤية تقويمك أو هذه الرسائل.',
        )}
      />
    </>
  );
}

export function Details({
  offer,
  ar,
  l,
  apply,
  change,
  cancel,
}: Locale & { offer: Offer; apply?: () => void; change?: () => void; cancel?: () => void }) {
  return (
    <>
      {offer.invite && (
        <p>
          {l(
            'This is a sample invite. Only your local calendar changes.',
            'هذه دعوة تجريبية. التغييرات في تقويمك المحلي فقط.',
          )}
        </p>
      )}
      {offer.changes.map((g, n) => (
        <section key={n} className="part">
          <h3>{titleFor(g.title, ar)}</h3>
          <p>
            {dayLabel(g.date, ar)} · {formatDay(g.date, ar)} ·{' '}
            <bdi dir="ltr">{range(g.start, g.end, ar)}</bdi>
          </p>
          {g.task && g.due && (
            <p>
              {l('Due ', 'التسليم ')}
              {dayLabel(g.due!, ar)} · <bdi dir="ltr">{time(g.by!, ar)}</bdi>
            </p>
          )}
          {g.previous && (
            <p>
              {l('Previous time ', 'الموعد السابق ')}
              <bdi dir="ltr">{g.previous}</bdi>
            </p>
          )}
          {g.removed && <p>{l('Remove from this week', 'إلغاء من هذا الأسبوع')}</p>}
          {g.slots.map((block, index) => (
            <div className="summary-line" key={block.at}>
              <span>
                {l('Session ', 'الجلسة ')}
                {index + 1}
              </span>
              <bdi dir="ltr">{range(block.at, block.end, ar)}</bdi>
            </div>
          ))}
          {g.slots.length > 1 && (
            <p>{l('Five minutes between sessions.', 'خمس دقائق استراحة بين الجلسات.')}</p>
          )}
        </section>
      ))}
      {change && (
        <Row icon={Clock3} title={l('Choose a time or duration', 'تغيير الموعد أو المدة')} action={change} />
      )}
      {apply && (
        <div className="actions">
          <button className="primary" onClick={apply}>
            {l('Apply plan', 'طبّق الخطة')}
          </button>
          <button onClick={cancel}>{l('Cancel plan', 'إلغاء الخطة')}</button>
        </div>
      )}
    </>
  );
}
export function Adjust({
  w,
  ar,
  l,
  minutes,
  current,
  save,
}: Locale & { w: Week; minutes: number; current?: EventRun; save: (o: Offer, minutes: number) => void }) {
  const [day, setDay] = useState(current?.date === dates[1] ? 1 : 0);
  const [start, set] = useState(clock(current?.start ?? 1080));
  const [value, estimate] = useState(minutes);
  const option = start && /^\d\d:\d\d$/.test(start) ? reportOffer(w, value, day, minute(start)) : undefined;
  return (
    <form
      className="fields"
      onSubmit={(e) => {
        e.preventDefault();
        if (option) save(option, value);
      }}
    >
      <label>
        {l('Study day', 'يوم الدراسة')}
        <select value={day} onChange={(e) => setDay(+e.target.value)}>
          <option value={0}>{l('Tonight', 'الليلة')}</option>
          <option value={1}>{l('Tomorrow', 'غدًا')}</option>
        </select>
      </label>
      <label>
        {l('Start time in Dubai', 'وقت البدء بتوقيت دبي')}
        <input type="time" required value={start} step="60" onChange={(e) => set(e.target.value)} />
      </label>
      <label>
        {l('Total study time', 'إجمالي وقت الدراسة')}
        <select value={value} onChange={(e) => estimate(+e.target.value)}>
          {[30, 60, 90, 120, 150].map((n) => (
            <option key={n} value={n}>
              {l(n + ' minutes', n + ' دقيقة')}
            </option>
          ))}
        </select>
      </label>
      <p aria-live="polite">
        {option
          ? l('You’d finish at ', 'ستنتهي الساعة ') + time(option.changes.at(-1)!.end, ar) + '.'
          : l(
              'That doesn’t fit. Try an earlier time, from 6 pm, or shorten your estimate.',
              'الوقت غير كافٍ. جرّب البدء من السادسة مساءً أو قلّل مدة العمل.',
            )}
      </p>
      <button className="primary full-action" type="submit" disabled={!option}>
        {l('Preview change', 'معاينة التعديل')}
      </button>
    </form>
  );
}
export function Access({
  l,
  w,
  change,
}: Locale & { w: Week; change: (id: string, key: SchoolConnector, value: boolean) => void }) {
  const v = adminView(w);
  const [id, pick] = useState('s0');
  if (v.role !== 'admin') return null;
  const grants = accessFor(w.campus, id);
  const labels = {
    teams: 'Microsoft Teams',
    email: l('School email', 'البريد المدرسي'),
    calendar: l('School calendar', 'التقويم المدرسي'),
  };
  return (
    <div className="fields">
      <label>
        {l('Student', 'الطالب')}
        <select value={id} onChange={(e) => pick(e.target.value)}>
          {v.students.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        {l(
          'These switches only affect the selected sample student.',
          'تؤثّر هذه الإعدادات على الطالب التجريبي المختار فقط.',
        )}
      </p>
      {connectorIds.map((c) => (
        <button
          key={c}
          role="switch"
          aria-checked={grants[c]}
          className="switch"
          onClick={() => change(id, c, grants[c])}
        >
          {labels[c]}
          <span aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
export function Settings({
  l,
  role,
  light,
  toggle,
  lang,
  select,
}: Locale & {
  role: Role;
  light: boolean;
  toggle: () => void;
  lang: () => void;
  select: (role: Role) => void;
}) {
  return (
    <>
      <p className="sheet-sub">{l('Sample school', 'المدرسة التجريبية')}</p>
      {(['student', 'teacher', 'admin'] as const).map((r, n) => (
        <Row
          key={r}
          icon={[BookOpen, Users, ShieldCheck][n]}
          title={[l('Student', 'الطالب'), l('Teacher', 'المعلم'), l('Admin', 'المشرف')][n]}
          hint={['Sam', 'Ms Ali', 'Ms Khan'][n]}
          action={() => select(r)}
          end={r === role ? <Check size={18} /> : undefined}
        />
      ))}
      <Row
        icon={light ? Moon : Sun}
        action={toggle}
        title={light ? l('Dark appearance', 'المظهر الداكن') : l('Light appearance', 'المظهر الفاتح')}
      />
      <Row icon={Globe} action={lang} title={l('العربية', 'English')} />
    </>
  );
}
