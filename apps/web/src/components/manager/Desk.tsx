'use client';
import { useEffect, useState, useRef } from 'react';
import {
  ArrowUpRight,
  Check,
  Plus,
  School,
  FileDown,
  CalendarDays,
  ArrowRight,
  Trash2,
  Settings2,
  ListChecks,
  Clock3,
  ArrowLeftRight,
  House,
  Download,
} from 'lucide-react';
import { Clay, Compass, GUIDE_KEY, LearningTools, openAssistant, type Step } from '@murshid/design/learning';
import { useApp } from '@/components/providers/app-provider';
import Interview from './Interview';
import { Editor, Assistant, Modal } from './Tools';
import {
  KEY,
  blank,
  readSpace,
  dayKey,
  dayAfter,
  same,
  mins,
  time,
  pretty,
  visible,
  schedule,
  resourceLink,
  type Space,
  type Role,
  type Draft,
  type Profile,
  type Work,
  type Answer,
} from './plan';
import './desk.css';

const steps = (role: Role): Step[] => [
  [
    'intro',
    role === 'student' ? 'Your work, in order' : role === 'teacher' ? 'Your class' : 'Your school',
    role === 'student'
      ? 'I use the times you gave me. When work arrives, I’ll show the first available slot here.'
      : role === 'teacher'
        ? 'Assignments go to the class you chose. A student with the same class label sees your post.'
        : 'Check the classes set up in this browser. I count only dates and assignments you actually enter.',
    'مساحتك',
    'أعرض لك العمل الذي أضفته في هذه المساحة.',
  ],
  [
    'new',
    role === 'admin'
      ? 'Make room for an exam'
      : role === 'teacher'
        ? 'Compare before posting'
        : 'Start with a deadline',
    role === 'admin'
      ? 'Add a class, exam date and preparation time. I plan the preparation before exam day.'
      : role === 'teacher'
        ? 'Choose how long the work takes. I compare dates using the available time of the linked student.'
        : 'Give me a task, a deadline and an estimate. Add a link if the material is online.',
    'إضافة موعد',
    'حدد المهمة وموعدها والوقت المطلوب لها.',
  ],
  [
    'week',
    'Read the week',
    role === 'student'
      ? 'Pick a day to see your plan. Your activities stay protected. If time runs out, I flag what didn’t fit.'
      : 'Choose a day to check the workload due across your classes. I keep the student’s private plans out of this view.',
    'الأسبوع',
    'اختر يومًا للاطلاع على الخطة والمواعيد.',
  ],
  [
    'work',
    'Keep work together',
    role === 'teacher'
      ? 'Read a hand-in and leave feedback under the assignment.'
      : role === 'student'
        ? 'Hand in a teacher’s assignment, read feedback, or mark a personal task done.'
        : 'See class deadlines together. You can remove an exam date you added.',
    'المهام',
    'ستجد هنا الواجبات والملاحظات والمواعيد.',
  ],
  [
    'export',
    'Take it with you',
    'Download your plan as a PDF or open the calendar file in your own calendar app.',
    'تصدير',
    'احفظ خطتك بصيغة PDF أو أضفها إلى التقويم.',
  ],
  [
    'ask',
    'Ask me here',
    'I organise dates, tasks and materials. You can review any changes before saving. Switch roles to see the same work from another side.',
    'اسأل مرشد',
    'أرتب لك المهام والمواعيد. انتقل إلى دور آخر لرؤية نفس العمل.',
  ],
];
const addGroup = (s: Space, group: string) =>
  s.classes.some((g) => same(g, group)) ? s.classes : [...s.classes, group];
export default function Desk({ role }: { role: Role }) {
  const { locale } = useApp();
  const ar = locale === 'ar';
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  const [space, show] = useState<Space>();
  const [error, alert] = useState('');
  const [now, tick] = useState(() => new Date());
  const [active, pick] = useState('');
  const [dialog, open] = useState<'setup' | 'reset' | 'switch' | 'remove' | 'edit' | 'handin' | 'review' | ''>(
    '',
  );
  const [draft, seed] = useState<Draft>({});
  const [item, choose] = useState('');
  const [busy, wait] = useState(false);
  const [toast, tell] = useState('');
  const section = useRef<HTMLDivElement>(null);
  const student = role === 'student',
    teacher = role === 'teacher',
    admin = role === 'admin';
  const names = {
    student: l('Student', 'طالب'),
    teacher: l('Teacher', 'معلّم'),
    admin: l('School admin', 'الإدارة'),
  };
  const action = student
    ? l('Add schoolwork', 'إضافة مهمة')
    : teacher
      ? l('Post an assignment', 'نشر واجب')
      : l('Add a school date', 'إضافة اختبار');
  useEffect(() => {
    function load() {
      try {
        show(readSpace());
        tick(new Date());
        alert('');
      } catch {
        alert(
          l(
            'This workspace needs browser storage. Check your browser settings.',
            'هذه المساحة تحتاج إلى التخزين في المتصفح.',
          ),
        );
      }
    }
    function sync(e: StorageEvent) {
      if (e.key === KEY || e.key === null) {
        load();
        if (!e.newValue || !JSON.parse(e.newValue).profiles?.[role]) open('');
      }
    }
    const url = new URL(location.href);
    if (url.searchParams.get('tour') === '1') {
      try {
        sessionStorage.setItem(GUIDE_KEY, role);
        url.searchParams.delete('tour');
        history.replaceState(history.state, '', url);
      } catch {}
    }
    load();
    const timer = setInterval(() => tick(new Date()), 60000);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', load);
    };
  }, [ar]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => tell(''), 4000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (error) open('');
  }, [error]);
  function save(next: Space) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      show(next);
      tick(new Date());
      open('');
      alert('');
    } catch {
      alert(
        l(
          'The browser could not save this change. Check storage space.',
          'تعذّر حفظ التغيير. تحقق من مساحة التخزين.',
        ),
      );
    }
  }
  function profile(p: Profile) {
    if (!space) return;
    save({ ...space, classes: addGroup(space, p.group), profiles: { ...space.profiles, [role]: p } });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  const p = space?.profiles[role];
  const brand = (
    <a href="/" className="deskLogo" aria-label="Murshid">
      <Compass />
      Murshid
    </a>
  );
  if (!space)
    return (
      <main id="main" className="learning-app desk pending">
        <Clay size={70} />
        <h1>{error || l('Opening your workspace…', 'جارٍ فتح المساحة…')}</h1>
      </main>
    );
  if (!p || dialog === 'setup')
    return (
      <main className="learning-app desk interviewPage" id="main">
        <header>
          {brand}
          <a href="/demo?view=self">
            {names[role]} <ArrowLeftRight size={17} />
          </a>
        </header>
        {error && <p role="alert">{error}</p>}
        <Interview role={role} space={space} ar={ar} finish={profile} cancel={p ? () => open('') : undefined} />
      </main>
    );
  const today = dayKey(now);

  const items = visible(space, role);
  const selected = items.find((w) => w.id === item);
  const plan = student ? schedule(p, items, now) : { blocks: [], conflicts: [], closed: [] };
  const next = plan.blocks[0];
  const upcoming = items.filter((x) => x.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const day = active || today;
  const pageStart =
    day < today ? today : dayAfter(today, 7 * Math.floor((Date.parse(day) - Date.parse(today)) / 604800000));
  const days = Array.from({ length: 7 }, (_, i) => dayAfter(pageStart, i));
  const classLoad = admin
    ? space.classes
        .map((group) => {
          const matching = items.filter((item) => same(item.group, group) && days.includes(item.date));
          return {
            group,
            total: matching.reduce((n, t) => n + t.minutes, 0),
            count: matching.length,
            first: matching[0]?.date,
          };
        })
        .sort((a, b) => b.total - a.total)
    : [];

  const blocks = plan.blocks.filter((b) => b.date === day);
  const due = items.filter((t) => t.date === day);
  const rest = plan.closed.filter((b) => b.date === day);
  const available = student && p.place ? l('At ', 'في ') + p.place : '';
  const go = (target: string) => {
    document.getElementById(target)?.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };
  function add(d: Draft = {}) {
    seed(d);
    open('edit');
  }
  function change(task: Work, props: Partial<Work>) {
    save({ ...space!, tasks: space!.tasks.map((w) => (w.id === task.id ? { ...w, ...props } : w)) });
  }
  async function exportFile(kind: 'pdf' | 'calendar') {
    if (busy) return;
    if (!items.length && !plan.closed.length) {
      tell(l('Add a deadline first.', 'أضف موعدًا أولاً.'));
      return;
    }
    wait(true);
    try {
      const tools = await import('./files');
      if (kind === 'pdf') await tools.pdf(plan, items, p?.place || '', ar, !student);
      else tools.calendar(plan, items, p?.place || '');
    } catch {
      tell(l('Couldn’t create the file. Please try again.', 'تعذّر تصدير الملف. حاول مجددًا.'));
    } finally {
      wait(false);
    }
  }
  function act(type: Answer['action'], d?: Draft) {
    section.current?.querySelector<HTMLButtonElement>('.learn-sheet[open] .sheet-heading button')?.click();
    if (type === 'calendar' || type === 'pdf') void exportFile(type);
    if (type === 'setup') open('setup');
    if (type === 'plan') {
      pick(next?.date || upcoming?.date || today);
      go('week');
    }
    if (type === 'add') add(d);
  }
  function showItem(w: Work, kind: 'handin' | 'review' | 'remove') {
    choose(w.id);
    open(kind);
  }
  const controls = (
    <>
      <button onClick={() => go('overview')}>
        <House />
        {l('Home', 'الرئيسية')}
      </button>
      <button onClick={() => go('week')}>
        <CalendarDays />
        {l('Week', 'الأسبوع')}
      </button>
      <button onClick={openAssistant}>
        <Clay size={29} />
        {l('Ask', 'اسأل')}
      </button>
      <button onClick={() => go('work')}>
        <ListChecks />
        {l('Work', 'المهام')}
      </button>
      <button onClick={() => open('setup')}>
        <Settings2 />
        {l('Setup', 'الإعدادات')}
      </button>
    </>
  );
  const unit = l('min', 'د');
  return (
    <div className="learning-app desk" ref={section}>
      <div className="deskLayout">
        <aside className="deskSide">
          {brand}
          <small>{names[role]}</small>
          <nav>{controls}</nav>
          <div className="sideFoot">
            <button onClick={() => open('switch')}>
              <ArrowLeftRight />
              {l('Switch role', 'تغيير الدور')}
            </button>
            <div>
              <strong>{p.name}</strong>
              <p>{admin ? l('School office', 'الإدارة') : p.group}</p>
            </div>
          </div>
        </aside>
        <main id="main">
          <header data-chrome className="deskHead">
            <button className="rolePick" onClick={() => open('switch')}>
              <ArrowLeftRight size={16} />
              {names[role]}
            </button>
            <div className="headActions">
              <LearningTools role={role} arabic={ar} steps={steps(role)}>
                <Assistant role={role} ar={ar} work={items} plan={plan} act={act} />
              </LearningTools>
              <button
                className="avatar"
                aria-label={l('Edit profile', 'تعديل الملف')}
                onClick={() => open('setup')}
              >
                {p.name.slice(0, 1).toUpperCase()}
              </button>
            </div>
          </header>
          {error && <p role="alert">{error}</p>}
          <div id="overview" className="topRow">
            <section className={'leadDesk ' + role}>
              <div data-guide="intro">
                <small>
                  {pretty(today, ar)} &nbsp; / &nbsp; {admin ? l('School overview', 'المدرسة') : p.group}
                </small>
                <h1>
                  {student ? l('Hi, ', 'مرحبًا، ') : teacher ? l('Hi, ', 'مرحبًا، ') : ''}
                  {p.name}
                  {admin ? '' : '.'}
                </h1>
                <p>
                  {student
                    ? next
                      ? l('Up next', 'التالي') +
                        ' · ' +
                        next.task.title +
                        ' · ' +
                        pretty(next.date, ar) +
                        ' ' +
                        time(next.at)
                      : plan.conflicts.length
                        ? l('Let’s find more time for your work.', 'لنجد وقتًا للمهام.')
                        : l(
                            'What’s coming up? Give me a deadline and I’ll find the time.',
                            'أضف موعدًا وسأجد وقتًا له.',
                          )
                    : upcoming
                      ? l('Next deadline', 'الموعد التالي') +
                        ' · ' +
                        upcoming.title +
                        ' · ' +
                        pretty(upcoming.date, ar)
                      : teacher
                        ? l('Check a deadline before you give the class work.', 'قارن المواعيد قبل نشر الواجب.')
                        : l(
                            'Add exams so students can make room for preparation.',
                            'أضف الاختبارات ليتسنى للطلاب الاستعداد لها.',
                          )}
                </p>
              </div>
              <button className="mainBtn" data-guide="new" onClick={() => add()}>
                <Plus size={17} />
                {action}
              </button>
              <Clay name={student ? 'study' : teacher ? 'dates' : 'balance'} size={148} />
            </section>
            <section className="cardDesk rhythm">
              <div className="row">
                <h2>
                  {student
                    ? l('Time for you', 'وقتك الخاص')
                    : teacher
                      ? l('Class overview', 'نظرة عامة')
                      : l('Classes', 'الصفوف')}
                </h2>
                <button
                  className="face"
                  aria-label={l('Preferences', 'التفضيلات')}
                  onClick={() => open('setup')}
                >
                  <Settings2 size={18} />
                </button>
              </div>
              {student ? (
                <>
                  <small>{l('Work window', 'وقت العمل')}</small>
                  <strong dir="ltr">
                    {p.start} – {p.end}
                  </strong>
                  <div className="track">
                    {plan.blocks
                      .filter((b) => b.date === today)
                      .map((b) => (
                        <i key={b.at} style={{ flex: b.end - b.at }} />
                      ))}
                    <i
                      className="free"
                      style={{
                        flex: Math.max(
                          0,
                          mins(p.end) -
                            mins(p.start) -
                            plan.blocks.filter((b) => b.date === today).reduce((s, b) => s + b.end - b.at, 0),
                        ),
                      }}
                    />
                  </div>
                  <p>
                    {p.activity
                      ? p.activity + ' · ' + p.from + ' – ' + p.to
                      : l('Keep a regular activity free in Setup.', 'احجز وقتًا لنشاطك من الإعدادات.')}
                  </p>
                  <button className="softBtn" onClick={openAssistant}>
                    <Clay size={33} />
                    {l('Ask about my plan', 'اسأل عن خطتي')} <ArrowUpRight size={16} />
                  </button>
                </>
              ) : (
                <>
                  <strong>
                    {teacher ? items.filter((w) => w.handin && !w.feedback).length : space.classes.length}
                  </strong>
                  <p>
                    {teacher
                      ? l('Hand-ins awaiting feedback', 'تسليمات تنتظر الملاحظات')
                      : space.classes.join(' · ')}
                  </p>
                  <p>
                    {teacher
                      ? space.profiles.student && same(p.group, space.profiles.student.group)
                        ? l('One student linked in this browser.', 'طالب واحد مرتبط في المتصفح.')
                        : l(
                            'Choose this class during student setup to link the two views.',
                            'اختر نفس الصف عند إعداد الطالب.',
                          )
                      : l(
                          'Assignments and exams appear together below.',
                          'الواجبات والاختبارات تظهر معًا أدناه.',
                        )}
                  </p>
                  {teacher && !space.profiles.student ? (
                    <a className="softBtn" href="/demo/student?join=teacher" target="_blank" rel="noreferrer">
                      <School size={17} />
                      {l('Set up a student', 'إعداد طالب')} ↗
                    </a>
                  ) : (
                    <button className="softBtn" onClick={() => open('switch')}>
                      <School size={17} />
                      {l('Switch role', 'تغيير الدور')}
                    </button>
                  )}
                </>
              )}
            </section>
          </div>
          <div className="exportRow" data-guide="export">
            <button onClick={() => go('work')}>
              <ListChecks />
              {l('Work', 'المهام')} · {items.length}
              <ArrowRight />
            </button>
            <button disabled={busy} onClick={() => void exportFile('calendar')}>
              <Download />
              {l('Calendar', 'التقويم')}
            </button>
            <button disabled={busy} onClick={() => void exportFile('pdf')}>
              <FileDown />
              {l('Save PDF', 'حفظ PDF')}
            </button>
          </div>
          <section className="cardDesk" id="week">
            <div data-guide="week">
              <div className="row">
                <h2>{student ? l('Your week', 'أسبوعك') : l('Deadlines this week', 'مواعيد الأسبوع')}</h2>
                <div className="weekNav">
                  <button
                    className="face"
                    disabled={pageStart === today}
                    aria-label={l('Previous week', 'الأسبوع السابق')}
                    onClick={() => pick(dayAfter(pageStart, -7))}
                  >
                    ‹
                  </button>
                  <button className="linkDesk" onClick={() => pick('')}>
                    {l('Today', 'اليوم')}
                  </button>
                  <button
                    className="face"
                    disabled={pageStart >= dayAfter(today, 84)}
                    aria-label={l('Next week', 'الأسبوع القادم')}
                    onClick={() => pick(dayAfter(pageStart, 7))}
                  >
                    ›
                  </button>
                </div>
              </div>
              {!student && (
                <p>
                  {l(
                    'Minutes are grouped by due date. Exam preparation is scheduled before that date.',
                    'الدقائق مجمّعة حسب الموعد. يُجدول التحضير قبل يوم الاختبار.',
                  )}
                </p>
              )}
              <p className="weekLabel">
                {pretty(days[0]!, ar)} – {pretty(days[6]!, ar)}
              </p>
              <div className="seven">
                {days.map((d) => {
                  const n = student
                    ? plan.blocks.filter((b) => b.date === d).reduce((a, b) => a + b.end - b.at, 0)
                    : items.filter((x) => x.date === d).reduce((a, b) => a + b.minutes, 0);
                  return (
                    <button key={d} aria-pressed={day === d} onClick={() => pick(d)}>
                      <span>
                        {new Date(d + 'T12:00').toLocaleDateString(ar ? 'ar' : 'en', { weekday: 'short' })}
                      </span>
                      <b>{Number(d.slice(-2))}</b>
                      <span>{n ? n + 'm' : '—'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {admin && (
              <div className="classLoads">
                <small>{l('Time due by class', 'الوقت المطلوب لكل صف')}</small>
                {classLoad.map((row) => (
                  <button type="button" key={row.group} disabled={!row.first} onClick={() => pick(row.first!)}>
                    <b>{row.group}</b>
                    <span>
                      <i style={{ width: (100 * row.total) / Math.max(1, classLoad[0]!.total) + '%' }} />
                    </span>
                    <span>
                      {row.count} {l('due', 'مهمة')} · {row.total} {unit}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {blocks.map((b) => (
              <div className="taskRow" key={b.at}>
                <span dir="ltr">
                  {time(b.at)} – {time(b.end)}
                </span>
                <div>
                  <b>{b.task.title}</b>
                  <p>{[b.task.subject, available].filter(Boolean).join(' · ')}</p>
                </div>
                {b.task.resource && (
                  <a href={resourceLink(b.task.resource)} target="_blank" rel="noreferrer">
                    {l('Open material', 'افتح المادة')} ↗
                  </a>
                )}
              </div>
            ))}
            {rest.map((r) => (
              <div className="taskRow" key={r.at}>
                <span dir="ltr">
                  {time(r.at)} – {time(r.end)}
                </span>
                <b>
                  {r.title} · {l('Protected', 'محجوز')}
                </b>
              </div>
            ))}
            {due.map((t) => (
              <div key={t.id} className="taskRow">
                <Clock3 size={17} />
                <span>
                  {t.owner === 'admin' ? l('Exam', 'اختبار') : l('Due', 'موعد')} · {t.title} · {t.group}
                </span>
              </div>
            ))}
            {!blocks.length && !rest.length && !due.length && (
              <p className="quiet">
                {l('Nothing scheduled for ', 'لا شيء مجدول ليوم ')}
                {pretty(day, ar)}.
              </p>
            )}
            {plan.conflicts.map(({ task, minutes }) => (
              <p className="clash" key={task.id}>
                {task.title} · {minutes}{' '}
                {l(
                  'min won’t fit. Change your work window or ask for more time.',
                  'دقيقة لا تتّسع لها الخطة. عدّل الوقت أو اطلب مهلة.',
                )}
              </p>
            ))}
          </section>
          <section id="work" className="cardDesk">
            <div className="row" data-guide="work">
              <h2>{student ? l('Homework & feedback', 'المهام والملاحظات') : l('Class work', 'مهام الصف')}</h2>
              <button className="face" aria-label={action} onClick={() => add()}>
                <Plus size={18} />
              </button>
            </div>
            {!items.length && (
              <div className="emptyLine">
                <Clay name="dates" size={64} />
                <p>
                  {l('No deadlines yet. Add one to see how it fits.', 'لا توجد مواعيد. أضف موعدًا لترى الخطة.')}
                </p>
              </div>
            )}
            {items.map((w) => (
              <div className="taskRow" key={w.id}>
                <div className="taskCopy">
                  <small>
                    {names[w.owner]} · {w.group}
                  </small>
                  <h3>{w.title}</h3>
                  <p>
                    {[
                      w.subject,
                      pretty(w.date, ar),
                      w.minutes +
                        ' ' +
                        unit +
                        (w.owner === 'admin' ? l(' prep before exam day', ' للتحضير قبل الاختبار') : ''),
                      w.handin ? l('Submitted', 'تم التسليم') : w.done ? l('Done', 'منجز') : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {w.resource && (
                    <a href={resourceLink(w.resource)} target="_blank" rel="noreferrer">
                      {l('Open material', 'افتح المادة')} ↗
                    </a>
                  )}
                  {!admin && w.handin && (
                    <p>
                      {l('Hand-in', 'التسليم')} · {w.handin}
                    </p>
                  )}
                  {!admin && w.feedback && (
                    <p className="clash">
                      {l('Feedback', 'الملاحظات')} · {w.feedback}
                    </p>
                  )}
                </div>
                {student && w.owner !== 'teacher' && (
                  <button className="softBtn" onClick={() => change(w, { done: !w.done })}>
                    <Check size={18} />
                    {w.done ? l('Reopen', 'إعادة') : l('Done', 'تم')}
                  </button>
                )}
                {student && w.owner === 'teacher' && (
                  <button className="softBtn" onClick={() => showItem(w, 'handin')}>
                    {w.handin ? l('Resubmit', 'إعادة التسليم') : l('Hand in', 'تسليم')}
                  </button>
                )}
                {teacher && w.owner === 'teacher' && w.handin && (
                  <button className="softBtn" onClick={() => showItem(w, 'review')}>
                    {l('Feedback', 'ملاحظات')}
                  </button>
                )}
                {role === w.owner && (
                  <button
                    aria-label={l('Remove ', 'إزالة ') + w.title}
                    className="face"
                    onClick={() => showItem(w, 'remove')}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
            {student && plan.blocks.some((b) => b.date > days[6]!) && (
              <button
                className="softBtn"
                onClick={() => pick(plan.blocks.find((b) => b.date > days[6]!)!.date)}
              >
                {l('See next week’s first session', 'أول جلسة للأسبوع التالي')}
              </button>
            )}
          </section>
          <footer>
            <button onClick={() => open('switch')}>
              {l('Shared on this browser · Switch role', 'متاح في هذا المتصفح · تغيير الدور')}
            </button>
            <button onClick={() => open('reset')}>{l('Reset demo', 'إعادة ضبط التجربة')}</button>
          </footer>
        </main>
      </div>
      <nav className="deskTabs">{controls}</nav>
      {dialog === 'edit' && (
        <Editor
          role={role}
          space={space}
          ar={ar}
          draft={draft}
          close={() => open('')}
          save={(t) => {
            save({ ...space, tasks: [...space.tasks, t], classes: addGroup(space, t.group) });
            pick(
              student
                ? (schedule(p, [...items, t], new Date()).blocks.find((b) => b.task.id === t.id)?.date ??
                    t.date)
                : t.date,
            );
            tell(l('Saved. The plan is up to date.', 'تم حفظ الخطة وتحديثها.'));
          }}
        />
      )}
      {dialog === 'switch' && (
        <Modal title={l('Switch role', 'تغيير الدور')} close={() => open('')}>
          <p>
            {l(
              'This demo shares one workspace across these three views in this browser.',
              'تتشارك الأدوار الثلاثة مساحة واحدة في هذا المتصفح.',
            )}
          </p>
          {(['student', 'teacher', 'admin'] as const).map((r) => (
            <a key={r} className="choiceDesk" href={'/demo/' + r}>
              {names[r]}
              <ArrowRight size={18} />
            </a>
          ))}
        </Modal>
      )}
      {dialog === 'reset' && (
        <Modal title={l('Clear this demo?', 'حذف التجربة؟')} close={() => open('')}>
          <p>
            {l(
              'This deletes all three demo profiles and their work in this browser.',
              'سيتم حذف ملفات الأدوار الثلاثة ومهامها في المتصفح.',
            )}
          </p>
          <button
            className="mainBtn"
            onClick={() => {
              save(blank());
              location.assign('/demo?view=self');
            }}
          >
            {l('Clear all three roles', 'حذف الأدوار الثلاثة')}
          </button>
        </Modal>
      )}
      {selected && dialog === 'remove' && (
        <Modal title={l('Remove this item?', 'إزالة المهمة؟')} close={() => open('')}>
          <p>{selected.title}</p>
          <button
            className="mainBtn"
            onClick={() => save({ ...space, tasks: space.tasks.filter((t) => t.id !== item) })}
          >
            {l('Remove', 'إزالة')}
          </button>
        </Modal>
      )}
      {selected && (dialog === 'handin' || dialog === 'review') && (
        <Modal title={selected.title} close={() => open('')}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const text = String(new FormData(e.currentTarget).get('text')).trim();
              if (text) change(selected, teacher ? { feedback: text } : { handin: text });
            }}
          >
            <label>
              {teacher ? l('Your feedback', 'ملاحظاتك') : l('Your work or a link', 'عملك أو رابطك')}
              <textarea
                required
                name="text"
                maxLength={2000}
                defaultValue={teacher ? selected.feedback : selected.handin}
              />
            </label>
            <button type="submit" className="mainBtn">
              {teacher ? l('Return feedback', 'إرسال الملاحظات') : l('Submit work', 'تسليم العمل')}
            </button>
          </form>
        </Modal>
      )}
      {toast && (
        <div className="deskToast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
