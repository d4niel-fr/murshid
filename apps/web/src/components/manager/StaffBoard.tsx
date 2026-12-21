import { useState } from 'react';
import { PanelScene } from '@murshid/design/panels';
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  Copy,
  GraduationCap,
  HeartPulse,
  LockKeyhole,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { ProgressList } from './ProgressList';
import type { Scope } from './WorkspaceNav';
import { plusDay, clock, minute, type Course, type Staff } from '@murshid/core/compass';
import { Glyph, Sheet, form, val, Submit, useDesk, stamp, read } from './workspace-kit';
export function StaffBoard({
  v,
  scope,
  setScope,
}: {
  v: Staff;
  scope: Scope;
  setScope: React.Dispatch<React.SetStateAction<Scope>>;
}) {
  const { l, ar, send, open, close, dialog, notice, go, tab, demo, connection, busy } = useDesk();
  const { course, target, picked } = scope;
  const { effort: minutes, size, dock } = useDesk();
  const choose = (id: string) => setScope((prev) => ({ ...prev, target: id }));
  const pick = (date: string) => setScope((prev) => ({ ...prev, picked: date }));
  const admin = v.role === 'admin',
    k = v.courses.find((k) => k.id === course) ?? v.courses[0];
  const rooms = v.rooms.filter((r) => r.course === k?.id);
  const members = v.students.filter((s) => k?.members.includes(s.id));
  const room = rooms.find((r) => r.id === target),
    individual = members.find((s) => s.id === target);
  const group = room
    ? members.filter((s) => room.members.includes(s.id))
    : individual
      ? [individual]
      : members;
  const known = group.filter((s) => s.capacity);
  const dates = Array.from({ length: 7 }, (_, i) => ({
    date: plusDay(v.now.day, i),
    fits: known.filter((p) => (p.capacity?.[i]?.minutes ?? 0) >= minutes).length,
  }));
  const best = dates.find((d) => d.fits > group.length / 2);
  const day = dates.find((d) => d.date === picked) ?? best ?? dates[dates.length - 1];
  const list = admin && tab === 'people' ? v.students : group;
  const workload = new Map<string, { minutes: number; count: number }>();
  for (const p of known)
    for (const w of p.load) {
      if (w.due > day.date) continue;
      const key = w.subject + ' · ' + stamp(w.due, ar);
      const item = workload.get(key) ?? { minutes: 0, count: 0 };
      item.count++;
      item.minutes += w.minutes;
      workload.set(key, item);
    }
  const urgent = v.students.filter((s) => s.signal === 'support' || s.signal === 'busy' || s.risk > 0);
  const work = v.work.filter(
    (w) => w.course === k?.id && group.some((p) => !w.recipients || w.recipients.includes(p.id)),
  );
  const heading =
    tab === 'people'
      ? l('Students', 'الطلاب')
      : tab === 'tools'
        ? admin
          ? l('Classes', 'الصفوف')
          : l('Rooms', 'الغرف')
        : admin
          ? l('School overview', 'نظرة على المدرسة')
          : l('Deadline planner', 'تخطيط المواعيد');
  const filters = (
    <div className="filters">
      <label>
        {l('Class', 'الصف')}
        <select
          value={k?.id ?? ''}
          onChange={(e) => {
            setScope({ course: e.target.value, target: '', picked: '' });
          }}
        >
          {v.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {l('Audience', 'الفئة')}
        <select
          value={target}
          onChange={(e) => {
            choose(e.target.value);
            pick('');
          }}
        >
          <option value="">
            {l('Whole class', 'كل الصف')} · {members.length}
          </option>
          {rooms.length > 0 && (
            <optgroup label={l('Rooms', 'الغرف')}>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label={l('Students', 'الطلاب')}>
            {members.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <label>
        {l('New work', 'مهمة جديدة')}
        <select
          value={minutes}
          onChange={(e) => {
            size(+e.target.value);
            pick('');
          }}
        >
          {[15, 30, 45, 60, 90, 120, 180].map((n) => (
            <option key={n} value={n}>
              {n} {l('min', 'د')}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
  const roster = <ProgressList v={v} list={list} urgent={urgent} />;
  const newClass = demo && admin && (
    <button className="primary" onClick={() => open('course')}>
      <Plus />
      {k ? l('New class', 'صف جديد') : l('Set up a class', 'أنشئ صفًا')}
    </button>
  );
  const manage = (
    <section className="paper stack mw-manage" data-point="privacy" data-rows="">
      <header>
        <h2>
          {admin ? l('Class allocation', 'إسناد الصفوف') : l('Team rooms', 'غرف الفرق')}
          <span className="mw-count">{admin ? v.courses.length : rooms.length}</span>
        </h2>
        {!admin && k && (
          <button onClick={() => open('room')}>
            <Plus />
            {l('New room', 'غرفة جديدة')}
          </button>
        )}
      </header>
      {demo && !admin && k && (
        <button onClick={() => open('lessons')}>
          <CalendarDays />
          {l('Class timetable', 'جدول الصف')}
        </button>
      )}
      {admin && !k && (
        <div className="mw-empty">
          <Glyph name="bag" />
          <h3>{l('No classes linked', 'لا توجد صفوف مرتبطة')}</h3>
          <p>
            {demo
              ? l(
                  'Add a class, choose its teacher and enter student aliases to see their progress here.',
                  'أضف صفًا وحدد المعلّم وأدخل أسماء مستعارة للطلاب لمتابعتهم هنا.',
                )
              : l(
                  'Once Microsoft Teams syncs your roster, you can assign a teacher to each class here.',
                  'بعد مزامنة تيمز يمكنك إسناد كل صف إلى معلّمه هنا.',
                )}
          </p>
          {newClass}
        </div>
      )}
      {admin ? (
        v.courses.map((c) => (
          <form
            key={c.id + c.teacher}
            className="assignment"
            onSubmit={form((d) =>
              send(
                { kind: 'assign', course: c.id, teacher: val(d, 'teacher') },
                l('Teacher assigned', 'تم إسناد المعلم'),
              ),
            )}
          >
            <label>
              <span className="mw-class-label">
                {c.name} · {c.members.length} {l('students', 'طلاب')}
              </span>
              <select name="teacher" defaultValue={c.teacher} required>
                <option value="" disabled>
                  {l('Choose teacher', 'اختر المعلّم')}
                </option>
                {v.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <button data-row="" type="submit">
              {l('Assign', 'إسناد')}
            </button>
          </form>
        ))
      ) : (
        <>
          <p>
            {l(
              'Compare a smaller group, then select the same recipients in Teams.',
              'قارن مجموعة أصغر ثم اختر المستلمين أنفسهم في تيمز.',
            )}
          </p>
          {!rooms.length && <p className="mw-small-empty">{l('No rooms yet.', 'لا توجد غرف حتى الآن.')}</p>}
          {rooms.map((r) => (
            <div key={r.id} className="line">
              <button
                data-row=""
                aria-pressed={target === r.id}
                onClick={() => {
                  choose(r.id);
                  go('home');
                }}
              >
                {r.name} · {r.members.length}
              </button>
              <button
                className="icon"
                aria-label={l('Delete room', 'حذف الغرفة')}
                onClick={() => {
                  choose('');
                  send({ kind: 'deleteRoom', id: r.id });
                }}
              >
                <X />
              </button>
            </div>
          ))}
        </>
      )}
      {admin && !demo && connection && (
        <div className="stack">
          <h3>Microsoft Teams</h3>
          <p>
            {!connection.enabled
              ? l('Microsoft school integration is not configured.', 'لم يتم إعداد اتصال مايكروسوفت.')
              : connection.last
                ? l('Last sync', 'آخر تحديث') +
                  ' · ' +
                  new Date(connection.last).toLocaleString(ar ? 'ar-AE' : 'en-GB', { timeZone: 'Asia/Dubai' })
                : l('No sync yet', 'لم تتم المزامنة بعد')}
          </p>
          {connection.consent && (
            <a className="action" href={connection.consent}>
              {l('Approve Microsoft access', 'الموافقة على الربط')}
            </a>
          )}
          {connection.enabled && connection.connected && (
            <button disabled={busy} onClick={() => send('sync', l('Teams refreshed', 'تم تحديث تيمز'))}>
              {l('Sync Teams', 'تحديث تيمز')}
            </button>
          )}
        </div>
      )}
    </section>
  );
  const summary = (
    <section className="paper stack mw-capacity" data-point={admin ? undefined : 'plan'}>
      <header>
        <h2>{l('Capacity by due date', 'القدرة حسب الموعد')}</h2>
        <span className="mw-caption">
          {known.length}/{group.length} {l('sharing estimates', 'يشاركون التقديرات')}
        </span>
      </header>
      {filters}
      <div className="bars" data-rows="horizontal" role="group" aria-label={l('Due date', 'موعد التسليم')}>
        {dates.map((d) => (
          <button
            key={d.date}
            data-row=""
            data-fit={!known.length ? 'unknown' : d.fits > group.length / 2 ? 'majority' : 'few'}
            aria-pressed={d.date === day.date}
            onClick={() => pick(d.date)}
            aria-label={
              stamp(d.date, ar) +
              ' · ' +
              (known.length
                ? d.fits + ' ' + l('can finish', 'يمكنهم الإنجاز')
                : l('No estimates', 'لا تقديرات'))
            }
          >
            <strong>{known.length ? d.fits : '—'}</strong>
            <i>
              <b style={{ height: (known.length ? (100 * d.fits) / known.length : 0) + '%' }} />
            </i>
            <small>
              {new Date(d.date + 'T12:00').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', { weekday: 'short' })}
            </small>
            {+d.date.slice(-2)}
          </button>
        ))}
      </div>
      <h3 className="mw-day-label">
        <CalendarDays />
        {stamp(day.date, ar)} · {minutes} {l('min', 'د')}
      </h3>
      <div className="metrics">
        {[day.fits, known.length - day.fits, group.length - known.length].map((n, i) => (
          <div key={i}>
            <b>{n}</b>
            {
              [l('Can finish', 'يمكنهم الإنجاز'), l('Need time', 'يحتاجون وقتًا'), l('Unknown', 'غير معلوم')][
                i
              ]
            }
          </div>
        ))}
      </div>
      <p className="mw-caption">
        {l(
          'Estimates use the whole day, after existing work, breaks and protected time. A majority means more than half of everyone selected, including students with no estimate.',
          'تقديرات لنهاية اليوم بعد الواجبات والاستراحات والوقت الخاص. الأغلبية تعني أكثر من نصف المجموعة بما فيها من لم يشارك تقديرًا.',
        )}
      </p>
      {!admin && (
        <button className="primary" onClick={() => open('brief')}>
          <ClipboardCheck />
          {l('Prepare Teams brief', 'جهّز نص تيمز')}
        </button>
      )}
    </section>
  );
  const load = (
    <section className="paper stack mw-load">
      <h2>{l('What’s already due', 'العبء الحالي')}</h2>
      <p>
        {l('Remaining schoolwork through', 'المهام المدرسية المتبقية حتى')} {stamp(day.date, ar)} ·{' '}
        {l('across shared estimates', 'للتقديرات المشتركة')}
      </p>
      {workload.size ? (
        [...workload].map(([key, w]) => (
          <div className="line" key={key}>
            <strong>{key}</strong>
            <span>
              {w.minutes} {l('min total', 'د بالمجموع')} · {w.count}{' '}
              {l(w.count === 1 ? 'task' : 'tasks', 'مهام')}
            </span>
          </div>
        ))
      ) : (
        <p>{l('No shared work due by this date.', 'لا أعمال مشتركة قبل هذا الموعد.')}</p>
      )}
      <h3>{l('In student plans', 'في خطط الطلاب')}</h3>
      {work.length ? (
        work.map((w) => {
          const audience = group.filter((p) => !w.recipients || w.recipients.includes(p.id));
          return (
            <div className="line" key={w.id}>
              <div>
                <strong>{w.title}</strong>
                <p>
                  {stamp(w.due, ar)} · {w.minutes} {l('min', 'د')}
                </p>
              </div>
              <span>
                {audience.filter((p) => p.planned.includes(w.id)).length} / {audience.length}{' '}
                {l('scheduled', 'مجدول')}
              </span>
            </div>
          );
        })
      ) : (
        <p>{l('No imported Teams assignments for this group.', 'لا واجبات مستوردة لهذه المجموعة.')}</p>
      )}
    </section>
  );
  const stats = [
    { label: l('Students', 'الطلاب'), n: v.students.length, icon: Users },
    { label: l('Teachers', 'المعلّمون'), n: v.teachers.length, icon: GraduationCap },
    { label: l('Classes', 'الصفوف'), n: v.courses.length, icon: BookOpen },
    { label: l('Needs attention', 'بحاجة لمتابعة'), n: urgent.length, icon: CircleAlert },
  ];
  const privacy = (
    <section className="paper stack mw-info" data-point={!admin ? 'privacy' : 'plan'}>
      <h2>{l('What staff see', 'ما تراه المدرسة')}</h2>
      <div>
        <ChartNoAxesColumn />
        <div>
          <h3>{l('School progress', 'التقدّم الدراسي')}</h3>
          <p>
            {l('Tasks marked done and shared workload estimates.', 'المهام المنجزة وتقديرات العبء المشتركة.')}
          </p>
        </div>
      </div>
      <div>
        <HeartPulse />
        <div>
          <h3>{l('Student check-ins', 'حالة الطلاب')}</h3>
          <p>{l('Students choose what to share each day.', 'يختار الطلاب ما يشاركونه يوميًا.')}</p>
        </div>
      </div>
      <div>
        <LockKeyhole />
        <div>
          <h3>{l('Private time', 'الوقت الخاص')}</h3>
          <p>{l('Personal events and study hours stay private.', 'المناسبات وساعات الدراسة تبقى خاصة.')}</p>
        </div>
      </div>
    </section>
  );
  return (
    <>
      <section className="staffLead mp-stage" data-point="main">
        <PanelScene />
        <div className="mp-headline">
          <h1>{heading}</h1>
          <p>
            {new Date(v.now.day + 'T12:00').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}{' '}
            · GST
          </p>
        </div>
        {admin && (k || tab === 'people') && newClass}
        {!admin && k && tab !== 'home' && (
          <button onClick={() => go('home')}>
            <CalendarDays />
            {l('Compare dates', 'مقارنة المواعيد')}
          </button>
        )}
      </section>
      {tab === 'home' && <div ref={dock} className="manager-dock" />}
      {admin && tab === 'home' && (
        <dl className="mw-stats">
          {stats.map(({ label, n, icon: Icon }, index) => (
            <div key={label} className={index === 3 && n ? 'needs-help' : ''}>
              <dt>
                <Icon />
                {label}
              </dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
      )}
      {!admin && k && tab === 'home' && (
        <div className="mw-verdict">
          <CalendarDays />
          <div>
            <h2>
              {best
                ? stamp(best.date, ar) + l(' works best.', ' هو الأنسب.')
                : known.length
                  ? known.length <= group.length / 2
                    ? l('More estimates needed.', 'نحتاج تقديرات أكثر.')
                    : l('Give them more time.', 'امنحهم وقتًا أكثر.')
                  : l('Waiting for estimates.', 'بانتظار التقديرات.')}
            </h2>
            <p>
              {best
                ? best.fits +
                  ' / ' +
                  group.length +
                  l(
                    ' can fit the work by then. It’s the earliest majority.',
                    ' يمكنهم الإنجاز. هذا أول موعد يناسب الأغلبية.',
                  )
                : known.length
                  ? l('No majority confirmed. ', 'لم تتأكد الأغلبية. ') +
                    known.length +
                    ' / ' +
                    group.length +
                    l(' have shared an estimate.', ' شاركوا تقديرًا.')
                  : l(
                      'Students can share capacity in My rhythm. Their calendars stay private.',
                      'يمكن للطلاب مشاركة التقديرات من الإعدادات وتبقى جداولهم خاصة.',
                    )}
            </p>
          </div>
        </div>
      )}
      <div className="columns">
        <div className="stack">
          {!admin && !k && (
            <section className="paper stack mw-empty" data-point="plan">
              <Glyph name="notes" />
              <h2>{l('No linked classes yet.', 'لا صفوف مرتبطة بعد.')}</h2>
              <p>
                {l(
                  'A supervisor assigns your class. Then you can compare deadlines for the whole class, a room or one student.',
                  'يسند لك المشرف صفّك. بعدها يمكنك مقارنة المواعيد للصف أو لمجموعة أو لطالب.',
                )}
              </p>
              {demo && (
                <a href="/demo/admin?setup=1" className="action">
                  {l('Set up in admin demo', 'إعداد في تجربة الإدارة')}
                  <ChevronRight />
                </a>
              )}
            </section>
          )}
          {tab === 'people' ? (
            <>
              {!admin && k && filters}
              {roster}
            </>
          ) : tab === 'tools' ? (
            manage
          ) : k ? (
            admin ? (
              <>
                {roster}
                {summary}
              </>
            ) : (
              <>
                {summary}
                {roster}
              </>
            )
          ) : admin ? (
            <>
              {manage}
              {v.students.length > 0 && roster}
            </>
          ) : null}
        </div>
        <aside className="stack">
          {k && tab !== 'tools' && manage}
          {k ? load : privacy}
        </aside>
      </div>
      {demo && !admin && k && dialog === 'lessons' && <DemoLessons key={k.id} course={k} />}
      {dialog === 'room' && k && (
        <Sheet title={l('New team room', 'غرفة فريق جديدة')}>
          <form
            onSubmit={form(async (f) => {
              const name = val(f, 'name'),
                ids = f.getAll('member').map(String);
              if (!name || !ids.length)
                return notice(
                  l('Choose a name and at least one student.', 'اختر اسمًا وطالبًا واحدًا على الأقل.'),
                );
              const result = await send(
                { kind: 'room', name, course: k.id, members: ids },
                l('Room created', 'أنشئت الغرفة'),
              );
              if (result && result.role !== 'student') {
                choose(result.rooms.at(-1)?.id || '');
                close();
              }
            })}
          >
            <label>
              {l('Room name', 'اسم الغرفة')}
              <input name="name" required maxLength={60} />
            </label>
            {members.map((p) => (
              <label className="check" key={p.id}>
                <input type="checkbox" value={p.id} name="member" />
                {p.name}
              </label>
            ))}
            <Submit>{l('Create room', 'إنشاء غرفة')}</Submit>
          </form>
        </Sheet>
      )}
      {dialog === 'brief' && k && (
        <Sheet title={l('Prepare Teams brief', 'جهّز نص تيمز')}>
          <form
            onSubmit={form(async (f) => {
              try {
                await navigator.clipboard.writeText(val(f, 'brief'));
                notice(l('Brief copied', 'تم نسخ النص'));
              } catch {
                notice(l('Select the text and copy it.', 'حدّد النص وانسخه.'));
              }
            })}
          >
            <p>
              {l(
                'Select these recipients in Teams and publish there. Names and capacity are excluded from the copied text.',
                'حدّد المستلمين وانشر في تيمز. الأسماء والتقديرات خارج النص المنسوخ.',
              )}
            </p>
            <strong>
              {k.name} · {room?.name || individual?.name || l('Whole class', 'الصف كله')}
            </strong>
            {room && <p>{group.map((p) => p.name).join(', ')}</p>}
            <label>
              {l('Brief', 'التكليف')}
              <textarea
                rows={5}
                required
                name="brief"
                defaultValue={
                  l('Due by ', 'التسليم قبل ') + stamp(day.date, ar) + ' · ' + minutes + ' ' + l('min', 'د')
                }
              />
            </label>
            <Submit>
              <Copy />
              {l('Copy brief', 'انسخ النص')}
            </Submit>
            <a className="action" href="https://teams.microsoft.com/" target="_blank" rel="noreferrer">
              {l('Open Teams', 'افتح تيمز')} ↗
            </a>
          </form>
        </Sheet>
      )}
    </>
  );
}

// The connected workspace reads the school's teacher timetable API. This editor
// supplies the same lesson shape for the locally shared role sandbox only.
function DemoLessons({ course }: { course: Course }) {
  const { l, ar, send, close, notice, view, busy } = useDesk();
  const [initial] = useState(() => read().lessons?.[course.id] ?? []);
  const [lessons, update] = useState(initial);
  const label = (day: number) =>
    new Intl.DateTimeFormat(ar ? 'ar-AE' : 'en-GB', { weekday: 'long', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2024, 0, day)),
    );
  const add = (d: FormData) => {
    const day = +val(d, 'day'),
      start = minute(val(d, 'start')),
      end = minute(val(d, 'end'));
    if (start >= end || lessons.some((h) => h.day === day && h.start < end && h.end > start))
      return notice(l('Choose a free lesson time and a later end.', 'اختر فترة متاحة ووقت نهاية لاحقًا.'));
    notice('');
    update([...lessons, { day, start, end }].sort((a, b) => a.day - b.day || a.start - b.start));
  };
  const save = async () => {
    if (
      await send(
        (c) => {
          if (
            !c.courses.some((k) => k.id === course.id && k.teacher === view.actor.id) ||
            JSON.stringify(c.lessons?.[course.id] ?? []) !== JSON.stringify(initial)
          )
            throw new Error(l('The class changed. Reopen the timetable.', 'تغيّر الصف. أعد فتح الجدول.'));
          c.lessons = { ...c.lessons, [course.id]: lessons };
        },
        l('Timetable updated.', 'تم تحديث الجدول.'),
      )
    )
      close();
  };
  return (
    <Sheet title={l('Class timetable', 'جدول الصف')}>
      <p>
        {course.name} ·{' '}
        {l(
          'Weekly lessons in Gulf time. Enrolled students see saved changes in their plan.',
          'حصص أسبوعية بتوقيت الإمارات. تظهر التغييرات للطلاب المسجّلين عند الحفظ.',
        )}
      </p>
      {lessons.map(({ day, start, end }, i) => (
        <div key={day + '-' + start} className="line">
          <strong>{label(day)}</strong>
          <bdi dir="ltr">
            {clock(start)}–{clock(end)}
          </bdi>
          <button
            className="icon"
            aria-label={l('Remove lesson', 'حذف الحصة') + ' · ' + label(day) + ' ' + clock(start)}
            onClick={() => update(lessons.filter((_, k) => i !== k))}
          >
            <X />
          </button>
        </div>
      ))}
      <form onSubmit={form(add)}>
        <label>
          {l('Weekday', 'اليوم')}
          <select name="day">
            {[1, 2, 3, 4, 5].map((d) => (
              <option key={d} value={d}>
                {label(d)}
              </option>
            ))}
          </select>
        </label>
        <div className="pair">
          <label>
            {l('From', 'من')}
            <input name="start" type="time" defaultValue="08:00" required />
          </label>
          <label>
            {l('Until', 'حتى')}
            <input name="end" type="time" defaultValue="08:45" required />
          </label>
        </div>
        <button type="submit">
          <Plus />
          {l('Add lesson', 'أضف حصة')}
        </button>
      </form>
      <button
        className="primary"
        disabled={busy || JSON.stringify(initial) === JSON.stringify(lessons)}
        onClick={save}
      >
        {l('Save timetable', 'حفظ الجدول')}
      </button>
    </Sheet>
  );
}
