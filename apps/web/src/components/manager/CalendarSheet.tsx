import { useEffect, useRef, useState } from 'react';
import {
  CalendarPlus,
  RefreshCw,
  Check,
  School,
  CalendarDays,
  ClipboardList,
  ArrowLeft,
  FileDown,
  LockKeyhole,
} from 'lucide-react';
import {
  arrange,
  clock,
  plusDay,
  type PlannerSource,
  type SourceMode,
  type Student,
} from '@murshid/core/compass';
import { form, Sheet, stamp, useDesk, type L } from './workspace-kit';
import type { CalendarChecks } from './CalendarAccess';
import {
  buildDraft,
  fileLimit,
  fetchLink,
  previewSource,
  readFile,
  sourceRows,
  type DraftSource,
} from './calendar-sources';
import { priorityLabel } from './priority';
import { PlanImpact } from './PlanImpact';

const modes = ['busy', 'classes', 'tasks'] as const;
const icons = { busy: CalendarDays, classes: School, tasks: ClipboardList };
const caption = (mode: SourceMode, l: L) =>
  ({
    busy: l('Busy time', 'وقت محجوز'),
    classes: l('Classes', 'الحصص'),
    tasks: l('Tasks', 'المهام'),
  })[mode];
const timeSpan = (a: number, b: number) => (
  <bdi dir="ltr">
    {clock(a)}–{clock(b)}
  </bdi>
);

function instructions(mode: SourceMode, l: L) {
  if (mode === 'classes')
    return l(
      'Add your school timetable. Weekly and alternating classes reserve time automatically.',
      'أضف جدول المدرسة. تُحجز مواعيد الحصص الأسبوعية والمتناوبة تلقائيًا.',
    );
  if (mode === 'tasks')
    return l(
      'Use an assignment calendar or a task list. Event starts become deadlines. Done only updates Murshid.',
      'أضف تقويم الواجبات أو قائمة المهام. تصبح بداية الموعد وقت التسليم. يُسجّل الإتمام في مرشد فقط.',
    );
  return l(
    'Reserve busy time across calendars. Free and cancelled events stay out of the plan.',
    'احجز الأوقات المشغولة في تقاويمك. لن تُضاف المواعيد المتاحة والملغاة.',
  );
}
function help(mode: SourceMode, day: string, l: L) {
  const work = mode === 'tasks';
  const template = work
    ? 'ID,Task,Due,Time,Minutes,Priority\n1,Reading,' + plusDay(day, 2) + ',20:00,20,high\n'
    : (mode === 'classes' ? 'Class' : 'Event') +
      ',Date,Start,End,Repeat,Until\n' +
      (mode === 'classes' ? 'Physics' : 'Practice') +
      ',' +
      plusDay(day, 1) +
      ',08:00,08:45,weekly,' +
      plusDay(day, 28) +
      '\n';
  return (
    <details className="calendar-format">
      <summary>{l('Supported files & CSV template', 'الملفات المدعومة وقالب CSV')}</summary>
      <p>
        {work
          ? l(
              'Use a .ics task calendar or a Todoist project CSV with dated tasks. Use YYYY-MM-DD. An optional ID keeps progress when a title changes. Add Start for the earliest work date. With Todoist Deadline, Date sets the earliest start. Missing estimates use 30 minutes. Date-only deadlines use 20:00 GST.',
              'أضف تقويم مهام ‎.ics أو ملف Todoist بتواريخ بصيغة YYYY-MM-DD. يحافظ المعرّف على التقدم عند تعديل الاسم. أضف Start لأول وقت متاح. في Todoist يحدّد Date البداية عند وجود Deadline. المدة الافتراضية ٣٠ دقيقة وموعد التسليم الافتراضي ٢٠:٠٠ بتوقيت الإمارات.',
            )
          : l(
              'Export .ics from Google, Outlook or Apple Calendar. For CSV, use YYYY-MM-DD, 24-hour times and one repeat value per row.',
              'صدّر ‎.ics من تقويم غوغل أو آوتلوك أو آبل. استخدم YYYY-MM-DD ونظام ٢٤ ساعة وقيمة تكرار واحدة لكل صف في CSV.',
            )}
      </p>
      <code dir="ltr">{template.split('\n')[0]}</code>
      <small dir="ltr">
        {work ? 'Priority · asap, high, medium, low' : 'Repeat · once, daily, weekdays, weekly, biweekly'}
      </small>
      <a
        download={'murshid-' + mode + '.csv'}
        className="action"
        href={'data:text/csv;charset=utf-8,' + encodeURIComponent(template)}
      >
        <FileDown />
        {l('CSV template', 'قالب CSV')}
      </a>
    </details>
  );
}

function importError(e: unknown, l: L) {
  const errors: Record<string, string> = {
    limit: l(
      'Use a file under 2 MB with up to 600 time blocks or 150 assignments in the next nine weeks.',
      'استخدم ملفًا دون ٢ ميغابايت وبحد أقصى ٦٠٠ موعد أو ١٥٠ مهمة في الأسابيع التسعة القادمة.',
    ),
    link: l(
      'Unable to read this calendar. Check the private iCal link or use an exported file. Your saved times are unchanged.',
      'تعذّرت قراءة التقويم. تحقّق من رابط iCal الخاص أو استخدم ملفًا. لم تتغير المواعيد المحفوظة.',
    ),
    timezone: l(
      'Check the time zone in the export. Use a city such as Asia/Dubai or UTC.',
      'راجع المنطقة الزمنية واستخدم Asia/Dubai أو UTC.',
    ),
    date: l(
      'Use real dates in YYYY-MM-DD format. Replace relative dates like “tomorrow”.',
      'استخدم تواريخ بصيغة YYYY-MM-DD بدلًا من «غدًا».',
    ),
    minutes: l('Estimates must be 5–600 minutes.', 'يجب أن تكون المدة بين ٥ و٦٠٠ دقيقة.'),
    time: l(
      'Check each start and end time. Use 24-hour times.',
      'تحقق من وقت البداية والنهاية بنظام ٢٤ ساعة.',
    ),
    release: l(
      'Choose a start before the deadline. Check both date and time.',
      'اختر بداية قبل التسليم. تحقق من التاريخ والوقت.',
    ),
    frequency: l(
      'Use daily or longer repeat intervals. Export exception dates separately if needed.',
      'استخدم تكرارًا يوميًا أو أطول، وصدّر الاستثناءات منفصلة إذا لزم.',
    ),
    partial: l(
      'Use a full calendar export instead of an individual change notice.',
      'استخدم تقويمًا كاملًا بدلًا من إشعار تغيير واحد.',
    ),
    duplicate: l(
      'Two rows share an ID. Give each task its own ID.',
      'صفان لهما المعرّف نفسه. استخدم معرّفًا منفصلًا لكل مهمة.',
    ),
    columns: l(
      'These columns don’t match. Check the source type and CSV template.',
      'راجع نوع المصدر وأسماء الأعمدة في قالب CSV.',
    ),
    empty: l(
      'No matching entries in the next nine weeks. Check your dates, source type and all-day setting.',
      'لا مواعيد مطابقة في الأسابيع التسعة القادمة. تحقق من التواريخ ونوع المصدر وإعداد اليوم الكامل.',
    ),
    name: l(
      'Choose a distinct name or update the existing calendar.',
      'اختر اسمًا مختلفًا أو حدّث التقويم الموجود.',
    ),
  };
  return (
    errors[e instanceof Error ? e.message : ''] ??
    l(
      'Couldn’t read that export. Check the file and format. Nothing was saved.',
      'تعذّرت قراءة الملف. تحقّق من الصيغة. لم يُحفظ شيء.',
    )
  );
}

type Editor = { source?: PlannerSource; mode: SourceMode; method: 'file' | 'link' | 'paste' };
function ImportForm({
  v,
  editor,
  review,
  back,
}: {
  v: Student;
  editor: Editor;
  review: (d: DraftSource) => void;
  back: () => void;
}) {
  const { l } = useDesk();
  const old = editor.source;
  const [mode, choose] = useState(editor.mode);
  const [method, select] = useState(editor.method);
  const [title, name] = useState(old?.name ?? '');
  const [error, fail] = useState('');
  const [reading, wait] = useState(false);
  const [show, reveal] = useState(old?.showNames ?? mode === 'classes');
  const [all, include] = useState(old?.allDay ?? false);
  const [file, setFile] = useState<File>();
  const [text, paste] = useState('');
  const [link, setLink] = useState('');
  const [automatic, auto] = useState(false);
  const submit = async () => {
    fail('');
    if (
      !title.trim() ||
      v.journal.sources?.some((s) => s.id !== old?.id && s.name.toLowerCase() === title.trim().toLowerCase())
    )
      return fail(importError(new Error('name'), l));
    if (file && method === 'file' && file.size > fileLimit) return fail(importError(new Error('limit'), l));
    wait(true);
    try {
      const raw =
        method === 'link' ? await fetchLink(link.trim()) : method === 'file' ? await file!.text() : text;
      const options = { mode, showNames: mode !== 'tasks' && show, allDay: mode !== 'tasks' && all };
      const rows = await readFile(raw, { day: v.now.day, ...options });
      if (!old && !rows.events.length && !rows.tasks.length) throw new Error('empty');
      review(
        buildDraft(
          { ...options, name: title.trim() },
          rows,
          old,
          method === 'link' ? link.trim() : undefined,
          automatic,
        ),
      );
    } catch (e) {
      fail(importError(e, l));
    } finally {
      wait(false);
    }
  };
  return (
    <form className="calendar-form" onSubmit={form(submit)}>
      <div className="row">
        <button
          type="button"
          className="icon"
          onClick={back}
          aria-label={l('Back to calendars', 'العودة للتقاويم')}
        >
          <ArrowLeft />
        </button>
        <h3>{old ? l('Replace source', 'استبدال المصدر') : l('Add a source', 'إضافة مصدر')}</h3>
      </div>
      {!old && (
        <div className="source-modes" role="group" aria-label={l('Import as', 'استيراد بصيغة')}>
          {modes.map((m) => {
            const Icon = icons[m];
            return (
              <button
                key={m}
                type="button"
                aria-pressed={m === mode}
                onClick={() => {
                  choose(m);
                  reveal(m === 'classes');
                  fail('');
                }}
              >
                <Icon />
                {caption(m, l)}
              </button>
            );
          })}
        </div>
      )}
      <p>{instructions(mode, l)}</p>
      <label>
        {l('Source name', 'اسم المصدر')}
        <input
          required
          maxLength={60}
          autoComplete="off"
          value={title}
          onChange={(e) => name(e.target.value)}
          placeholder={
            mode === 'classes'
              ? l('School timetable', 'الجدول المدرسي')
              : mode === 'tasks'
                ? l('Assignments', 'الواجبات')
                : l('Family calendar', 'تقويم العائلة')
          }
        />
      </label>
      <div className="source-methods" role="group" aria-label={l('Add from', 'أضف من')}>
        <button
          type="button"
          aria-pressed={method === 'file'}
          onClick={() => {
            select('file');
            fail('');
          }}
        >
          {l('File', 'ملف')}
        </button>
        {process.env.NODE_ENV === 'development' && (
          <button
            type="button"
            aria-pressed={method === 'link'}
            onClick={() => {
              select('link');
              fail('');
            }}
          >
            {l('iCal link', 'رابط iCal')}
          </button>
        )}
        <button
          type="button"
          aria-pressed={method === 'paste'}
          onClick={() => {
            select('paste');
            fail('');
          }}
        >
          {l('Paste', 'لصق')}
        </button>
      </div>
      <label className={method === 'file' ? '' : 'routine-hidden'}>
        {l('Choose .ics or .csv', 'اختر ‎.ics أو ‎.csv')}
        <input
          required={method === 'file'}
          type="file"
          accept=".ics,.csv,text/calendar,text/csv"
          onChange={(e) => {
            fail('');
            setFile(e.target.files?.[0]);
          }}
        />
      </label>
      {method === 'link' ? (
        <>
          <label>
            {l('Private calendar link', 'رابط التقويم الخاص')}
            <input
              type="password"
              autoComplete="off"
              dir="ltr"
              maxLength={4096}
              placeholder="https://…/calendar.ics"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              required
            />
          </label>
          <small>
            {l(
              'Use a subscription link you’re allowed to read. Preview contacts that provider. The link stays in this tab until you pause or close it.',
              'استخدم رابط اشتراك يحق لك قراءته. تتصل المعاينة بمزوّد التقويم. يبقى الرابط في علامة التبويب حتى إيقافه أو إغلاقها.',
            )}
          </small>
          <label className="check">
            <input type="checkbox" checked={automatic} onChange={(e) => auto(e.target.checked)} />
            {l(
              'Check every 15 minutes while open. I’ll review changes before saving.',
              'تحقق كل ١٥ دقيقة أثناء الاستخدام. سأراجع التغييرات قبل الحفظ.',
            )}
          </label>
        </>
      ) : (
        <>
          {method === 'paste' && (
            <label>
              {l('Calendar or CSV text', 'نص التقويم أو CSV')}
              <textarea
                dir="ltr"
                value={text}
                autoComplete="off"
                spellCheck={false}
                maxLength={fileLimit}
                required
                onChange={(e) => paste(e.target.value)}
              />
            </label>
          )}
          {help(mode, v.now.day, l)}
        </>
      )}
      {mode !== 'tasks' && (
        <>
          <label className="check">
            <input type="checkbox" checked={show} onChange={(e) => reveal(e.target.checked)} />
            {l('Show event titles in my plan', 'إظهار أسماء المواعيد في خطتي')}
          </label>
          <label className="check">
            <input type="checkbox" checked={all} onChange={(e) => include(e.target.checked)} />
            {l('Block all-day events too', 'احجز مواعيد اليوم الكامل أيضًا')}
          </label>
        </>
      )}
      <small>
        <LockKeyhole size={13} />{' '}
        {l(
          'Only you see imported details. Preview covers nine weeks in Gulf time.',
          'أنت وحدك ترى التفاصيل. المعاينة لتسعة أسابيع بتوقيت الإمارات.',
        )}
      </small>
      {error && (
        <p className="flag" role="alert">
          {error}
        </p>
      )}
      <button disabled={reading} className="primary" type="submit">
        {reading ? l('Reading…', 'جارٍ الفحص…') : l('Preview import', 'معاينة الاستيراد')}
      </button>
    </form>
  );
}

function Review({
  v,
  draft,
  back,
  apply,
}: {
  v: Student;
  draft: DraftSource;
  back: () => void;
  apply: () => void;
}) {
  const { l, ar, busy, focus } = useDesk();
  const { action, rows } = draft;
  const preview = previewSource(v, action);
  const next = action.value;
  const previous = preview?.old;
  const saved = next ?? previous;
  const title = saved?.name;
  const group = (label: string, entries: ReturnType<typeof sourceRows>, open = false) =>
    entries.length > 0 && (
      <details open={open}>
        <summary>
          {label} · {entries.length}
        </summary>
        <div className="routine-dates">
          {entries.map((e) => (
            <div key={e.key} className="line">
              {'date' in e ? (
                <>
                  <strong>{e.label || title}</strong>
                  <span>
                    {stamp(e.date, ar)} · {timeSpan(e.start, e.end)}
                  </span>
                </>
              ) : (
                <>
                  <strong>{e.title}</strong>
                  <span>
                    {stamp(e.due, ar)} · {clock(e.by)} · {e.minutes}
                    {l(' min', ' د')} · {priorityLabel(e.priority, ar)}
                    {e.available && (
                      <>
                        <br />
                        {l('Available ', 'متاح من ')}
                        {stamp(e.available.day, ar)}
                        {e.available.minute ? ' · ' + clock(e.available.minute) : ''}
                      </>
                    )}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      </details>
    );
  const active = v.jobs.some((w) => w.sourceId === action.id && w.id === focus.activeId);
  if (!preview || !saved)
    return (
      <div className="stack">
        <p className="flag" role="alert">
          {l(
            'Can’t apply this import. Check for a task already connected, a changed source, or more than 300 tasks.',
            'تعذّر الاستيراد. تحقّق من تكرار المهام أو تغيير المصدر أو تجاوز ٣٠٠ مهمة.',
          )}
        </p>
        <button onClick={back}>{l('Back', 'رجوع')}</button>
      </div>
    );
  const { diff, before, after, overlaps, newBlocks, shortfalls } = preview;
  const empty = !!next && !sourceRows(next).length;
  const updated = new Set(diff.changed.map((e) => e.key));
  return (
    <div className="stack calendar-review">
      <h3>{next ? l('Review changes', 'مراجعة التغييرات') : l('Disconnect source?', 'إلغاء ربط المصدر؟')}</h3>
      <div className="source-summary">
        <strong>{title}</strong>
        <span>
          {diff.added.length}
          {l(' added · ', ' جديدة · ')}
          {diff.changed.length}
          {l(' changed · ', ' معدّلة · ')}
          {diff.removed.length}
          {l(' removed', ' محذوفة')}
        </span>
        {next && (
          <small>
            {l('Through ', 'حتى ')}
            {stamp(next.through, ar)} · GST
          </small>
        )}
      </div>
      {!diff.total && next && (
        <p>
          {l(
            'No schedule changes. Saving refreshes this source without adding copies.',
            'لم تتغير الخطة. يحدّث الحفظ المصدر دون تكرار.',
          )}
        </p>
      )}
      {(empty || !next) && (
        <p role="alert" className="flag">
          {empty && l('The replacement is empty. ', 'المصدر البديل فارغ. ')}
          {saved.mode === 'tasks'
            ? l(
                'Unstarted imports will leave the plan. Tasks with progress or a completion stay personal.',
                'ستُحذف المهام المستوردة التي لم تبدأ. ستبقى المهام التي بدأت أو اكتملت في مهامك الشخصية.',
              )
            : l(
                'These times will be released. Your other calendars stay connected.',
                'ستُتاح هذه الأوقات، وستبقى تقاويمك الأخرى مرتبطة.',
              )}
        </p>
      )}
      {overlaps.length > 0 && (
        <p className="overlap-note">
          {overlaps.length}
          {l(
            overlaps.length === 1
              ? ' overlap. Busy time is counted once.'
              : ' overlaps. Busy time is counted once.',
            ' مواعيد متداخلة. يُحسب الوقت مرة واحدة.',
          )}
          <br />
          {stamp(overlaps[0].date, ar)} · {timeSpan(overlaps[0].start, overlaps[0].end)}
        </p>
      )}
      {before !== after && (
        <p>
          <strong>{l('Finish today', 'نهاية اليوم')} </strong>
          {before ? clock(before) : l('Free', 'متاح')} → {after ? clock(after) : l('Free', 'متاح')}
        </p>
      )}
      <PlanImpact moved={preview.moved} />
      {!!newBlocks.length && (
        <details>
          <summary>
            {l('New study times', 'مواعيد الدراسة الجديدة')} · {newBlocks.length}
          </summary>
          <div className="routine-dates">
            {newBlocks.map((b) => (
              <div className="line" key={b.date + b.at}>
                <strong>{b.task.title}</strong>
                <span>
                  {stamp(b.date, ar)} · {timeSpan(b.at, b.end)}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
      {!!preview.newOverdue.length && (
        <p className="flag" role="alert">
          {l('Already past due', 'فات موعد التسليم')}
          {preview.newOverdue.slice(0, 4).map((t) => (
            <span key={t.id}>
              <br />
              <bdi>{t.title}</bdi> · {stamp(t.due, ar)} · {clock(t.by)}
            </span>
          ))}
        </p>
      )}
      {!!shortfalls.length && (
        <p className="flag" role="alert">
          {l('Needs time before the deadline', 'وقت إضافي قبل الموعد')}
          {shortfalls.slice(0, 4).map((c) => (
            <span key={c.task.id}>
              <br />
              {c.task.title} · {stamp(c.task.due, ar)} · {c.minutes}
              {l(' min short', ' د ناقصة')}
              {preview.restricted.includes(c.task.id) && (
                <>
                  <br />
                  {l(
                    'Your chosen study time stays in place. Review other times in Today after saving.',
                    'سيبقى وقت الدراسة الذي اخترته. راجع أوقاتًا أخرى في «اليوم» بعد الحفظ.',
                  )}
                </>
              )}
            </span>
          ))}
        </p>
      )}
      {group(
        l('Previous values', 'القيم السابقة'),
        sourceRows(previous).filter((e) => updated.has(e.key)),
      )}
      {group(l('Updated', 'تعديلات'), diff.changed, true)}
      {group(l('Added', 'الإضافات'), diff.added, !diff.changed.length)}
      {group(l('Removed', 'المحذوفات'), diff.removed, !next || empty)}
      {rows && rows.skipped + rows.outside + rows.defaulted + rows.allDaySkipped > 0 && (
        <small>
          {[
            rows.skipped ? rows.skipped + l(' skipped', ' لم تُضف') : '',
            rows.allDaySkipped ? rows.allDaySkipped + l(' all-day excluded', ' يوم كامل مستبعد') : '',
            rows.outside ? rows.outside + l(' outside the date range', ' خارج الفترة') : '',
            rows.defaulted ? rows.defaulted + l(' estimated at 30 min', ' بمدة افتراضية ٣٠ د') : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
      )}
      {active && (
        <p role="status">
          {l(
            'Finish or save your current focus session before refreshing this list.',
            'احفظ جلسة التركيز قبل تحديث القائمة.',
          )}
        </p>
      )}
      <div className="row">
        <button className="primary" disabled={busy || active} onClick={apply}>
          {!next
            ? l('Confirm disconnect', 'تأكيد الإلغاء')
            : empty
              ? l('Remove entries', 'حذف المواعيد')
              : previous
                ? l('Apply update', 'اعتماد التحديث')
                : l('Add to plan', 'إضافة للخطة')}
        </button>
        <button onClick={back}>{l('Back', 'رجوع')}</button>
      </div>
    </div>
  );
}

export default function CalendarSheet({ v, checks }: { v: Student; checks: CalendarChecks }) {
  const { l, ar, send, close, notice, go } = useDesk();
  const sources = v.journal.sources ?? [];
  const [editor, edit] = useState<Editor>();
  const [draft, review] = useState<DraftSource>();
  const [saved, mark] = useState('');
  const [attention, flag] = useState('');
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const parent = root.current?.closest('dialog');
    parent?.scrollTo(0, 0);
    root.current?.focus({ preventScroll: true });
  }, [draft, editor]);
  const reset = () => {
    notice('');
    mark('');
    flag('');
  };
  const add = (mode: SourceMode, source?: PlannerSource) => {
    reset();
    edit({ mode, source, method: source?.linked ? 'link' : 'file' });
  };
  const apply = async () => {
    if (!draft) return;
    const result = await send(draft.action);
    if (result?.role !== 'student') return;
    const remembered = checks.remember(draft);
    const plan = arrange(result.journal, result.jobs, result.now);
    const risk = plan.shortfalls[0]?.task ?? plan.overdue[0];
    flag(risk?.title ?? '');
    review(undefined);
    edit(undefined);
    notice('');
    mark(
      !remembered
        ? l('Times saved. The browser could not retain the link.', 'حُفظت الأوقات وتعذّر حفظ الرابط.')
        : draft.action.value
          ? draft.action.value.name +
            (risk
              ? l(' saved. Check the timing below.', ' حُفظ. راجع التوقيت أدناه.')
              : l(' saved. Your plan is up to date.', ' حُفظ. تم تحديث الخطة.'))
          : l('Disconnected. I checked your week again.', 'أُلغي الربط وراجعت الأسبوع.'),
    );
  };
  return (
    <Sheet title={l('Calendars & tasks', 'التقاويم والمهام')}>
      <div ref={root} className="calendar-sheet" tabIndex={-1}>
        {editor && (
          <div className={draft ? 'routine-hidden' : ''}>
            <ImportForm
              v={v}
              editor={editor}
              review={review}
              back={() => {
                reset();
                edit(undefined);
              }}
            />
          </div>
        )}
        {draft ? (
          <Review
            v={v}
            draft={draft}
            apply={apply}
            back={() => {
              reset();
              review(undefined);
            }}
          />
        ) : (
          !editor && (
            <div className="stack calendar-hub">
              {saved && (
                <p className="calendar-saved" role="status">
                  <Check />
                  {saved}
                </p>
              )}
              {attention && (
                <button
                  className="tint"
                  onClick={() => {
                    close();
                    go('home');
                  }}
                >
                  <CalendarDays />
                  <span>
                    {l('Review in Today', 'راجع في اليوم')} · <bdi>{attention}</bdi>
                  </span>
                </button>
              )}
              <p>
                {l(
                  'Bring classes, busy time and deadlines into one plan. Murshid only reads from your sources.',
                  'اجمع الحصص والمواعيد والتسليمات في خطة واحدة. يقرأ مرشد المصادر فقط.',
                )}
              </p>
              {!!v.journal.school?.length && (
                <details>
                  <summary>
                    <School />
                    {l('School timetable', 'جدول المدرسة')} · {v.journal.school.length}
                  </summary>
                  <p>
                    {l(
                      'From enrolled classes. Teacher edits arrive on the next refresh.',
                      'من صفوفك المسجلة. تظهر تعديلات المعلم عند التحديث.',
                    )}
                  </p>
                  {v.journal.school.map((h) => (
                    <div key={h.id} className="line">
                      <strong>{h.label}</strong>
                      <span>
                        {new Date(h.date + 'T12:00Z').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', {
                          weekday: 'short',
                        })}{' '}
                        · {timeSpan(h.start, h.end)}
                      </span>
                    </div>
                  ))}
                </details>
              )}
              {sources.map((s) => {
                const Icon = icons[s.mode];
                const link = checks.read(s.id);
                const state = checks.results[s.id];
                const status = state?.version === s.version ? state : undefined;
                const pending = status?.pending;
                return (
                  <div key={s.id} className="source-record">
                    <div className="source-heading">
                      <Icon />
                      <div>
                        <strong>{s.name}</strong>
                        <small>
                          {caption(s.mode, l)} · {sourceRows(s).length} · {l('Through ', 'حتى ')}
                          {stamp(s.through, ar)}
                        </small>
                      </div>
                    </div>
                    {s.through < v.now.day && (
                      <p className="overlap-note">
                        {l('Expired. Refresh to cover this week.', 'انتهت الفترة. حدّث للأسبوع الحالي.')}
                      </p>
                    )}
                    {s.linked && (
                      <small role="status">
                        {!link ? (
                          l('Paused. Reconnect the link to check again.', 'متوقف. أعد ربط المصدر للتحديث.')
                        ) : status?.failed ? (
                          l(
                            'Check failed. Your saved plan is unchanged.',
                            'فشل التحقق. لم تتغير خطتك المحفوظة.',
                          )
                        ) : status?.checking ? (
                          l('Checking…', 'جارٍ التحقق…')
                        ) : pending ? (
                          l('Changes waiting for review', 'تغييرات بانتظار المراجعة')
                        ) : (
                          <>
                            {link.automatic
                              ? l('Every 15 min while open', 'كل ١٥ دقيقة أثناء الاستخدام')
                              : l('Manual refresh', 'تحديث يدوي')}
                            {status &&
                              ' · ' +
                                l('Checked ', 'آخر فحص ') +
                                new Date(status.at).toLocaleTimeString(ar ? 'ar-AE' : 'en-GB', {
                                  timeZone: 'Asia/Dubai',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                }) +
                                ' GST'}
                          </>
                        )}
                      </small>
                    )}
                    <div className="row">
                      {link &&
                        (pending ? (
                          <button
                            className="tint"
                            onClick={() => {
                              reset();
                              review(pending);
                            }}
                          >
                            {l('Review changes', 'مراجعة التغييرات')}
                          </button>
                        ) : (
                          <button
                            disabled={status?.checking}
                            onClick={async () => {
                              reset();
                              const d = await checks.check(s);
                              if (d) review(d);
                            }}
                          >
                            <RefreshCw />
                            {l('Refresh', 'تحديث')}
                          </button>
                        ))}
                      <button onClick={() => add(s.mode, s)}>
                        {s.linked && !link ? l('Reconnect', 'إعادة الربط') : l('Replace', 'استبدال')}
                      </button>
                      {link && <button onClick={() => checks.pause(s.id)}>{l('Pause', 'إيقاف مؤقت')}</button>}
                      <button
                        onClick={() => {
                          reset();
                          review({ action: { kind: 'source', id: s.id, before: s.version, value: null } });
                        }}
                      >
                        {l('Disconnect', 'إلغاء الربط')}
                      </button>
                    </div>
                  </div>
                );
              })}
              {sources.length < 8 && (
                <button className="primary" onClick={() => add('busy')}>
                  <CalendarPlus />
                  {l('Add calendar or tasks', 'إضافة تقويم أو مهام')}
                </button>
              )}
              {!sources.length && (
                <div className="source-starts">
                  <button onClick={() => add('classes')}>
                    <School />
                    {l('School timetable', 'جدول المدرسة')}
                  </button>
                  <button onClick={() => add('tasks')}>
                    <ClipboardList />
                    {l('Import tasks', 'استيراد المهام')}
                  </button>
                </div>
              )}
              {!!sources.length && (
                <button
                  onClick={() => {
                    close();
                    go('week');
                  }}
                >
                  {l('View week', 'عرض الأسبوع')}
                </button>
              )}
              <small>
                {l(
                  'File imports are snapshots. Replace a file to update it. Link checks run only in this tab. You approve changes.',
                  'استبدل الملف لتحديث المواعيد. تُفحص الروابط في هذه الصفحة فقط وتراجع التغييرات قبل حفظها.',
                )}
              </small>
            </div>
          )
        )}
      </div>
    </Sheet>
  );
}
