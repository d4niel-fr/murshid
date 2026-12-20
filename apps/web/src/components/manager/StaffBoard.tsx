import { PanelScene } from '@murshid/design/panels';
import { useState } from 'react';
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
import { plusDay, type Staff } from '@murshid/core/compass';
import { Glyph, Sheet, form, val, Submit, useDesk, stamp } from './workspace-kit';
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
  const [minutes, size] = useState(30);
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
  // UAE schools set work for school days (Monday to Friday), so the suggestion skips the weekend.
  // ...and never on National Day or in the end-of-year winter break
  const closed = (date: string) => {
    const md = date.slice(5);
    return md === '12-02' || md === '12-03' || md >= '12-21' || md === '01-01';
  };
  const schoolDay = (date: string) => ![0, 6].includes(new Date(date + 'T00:00Z').getUTCDay()) && !closed(date);
  // Aim for nearly the whole group (80%), with at least two days' notice; fall back to a simple majority.
  const goal = Math.max(1, Math.ceil(group.length * 0.8));
  const ahead = (i: number) => i >= 2;
  const strong = dates.find((d, i) => ahead(i) && schoolDay(d.date) && d.fits >= goal);
  // otherwise the school day (with notice) that fits the most students, earliest on a tie
  const best =
    strong ??
    dates
      .filter((d, i) => ahead(i) && schoolDay(d.date) && d.fits > group.length / 2)
      .reduce<(typeof dates)[number] | undefined>((a, d) => (!a || d.fits > a.fits ? d : a), undefined);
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
  // once a supervisor has followed up today, the student leaves the "needs attention" count
  const urgent = v.students.filter(
    (s) => (s.signal === 'support' || s.signal === 'busy' || s.risk > 0) && s.review !== v.now.day,
  );
  const work = v.work.filter(
    (w) => w.course === k?.id && group.some((p) => !w.recipients || w.recipients.includes(p.id)),
  );
  const heading =
    tab === 'people'
      ? l('Students', 'الطلاب')
      : tab === 'tools'
        ? admin
          ? l('Classes', 'الصفوف')
          : l('Groups', 'المجموعات')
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
            <optgroup label={l('Groups', 'المجموعات')}>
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
          {admin ? l('Class allocation', 'إسناد الصفوف') : l('Groups', 'المجموعات')}
          <span className="mw-count">{admin ? v.courses.length : rooms.length}</span>
        </h2>
        {!admin && k && (
          <button onClick={() => open('room')}>
            <Plus />
            {l('New group', 'مجموعة جديدة')}
          </button>
        )}
      </header>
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
          {!rooms.length && <p className="mw-small-empty">{l('No groups yet.', 'لا توجد مجموعات حتى الآن.')}</p>}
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
                aria-label={l('Delete group', 'حذف المجموعة')}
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
            data-fit={!schoolDay(d.date) ? 'weekend' : !known.length ? 'unknown' : d.fits >= goal ? 'majority' : 'few'}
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
          'Estimates use the whole day, after existing work, breaks and protected time. Green means at least 4 in 5 of the group can fit it, counting students with no estimate as not yet. Suggestions give at least two days’ notice and skip the weekend.',
          'تقديرات لنهاية اليوم بعد الواجبات والاستراحات والوقت الخاص. الأخضر يعني أن 4 من كل 5 على الأقل يمكنهم إنجازها. الاقتراحات تمنح مهلة يومين على الأقل وتتجاوز العطلة.',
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
                {audience.filter((p) => p.finished.includes(w.id)).length
                  ? audience.filter((p) => p.finished.includes(w.id)).length + ' ' + l('done', 'منجز') + ' · '
                  : ''}
                {audience.filter((p) => p.planned.includes(w.id)).length} /{' '}
                {audience.filter((p) => !p.finished.includes(w.id)).length} {l('scheduled', 'مجدول')}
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
                ? strong
                  ? stamp(best.date, ar) + l(' works best.', ' هو الأنسب.')
                  : l('Best this week: ', 'الأفضل هذا الأسبوع: ') + stamp(best.date, ar)
                : !dates.some((d, i) => i >= 2 && schoolDay(d.date))
                  ? l('No school days in the next week.', 'لا أيام دراسية في الأسبوع القادم.')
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
                  (strong
                    ? l(
                        ' can fit the work by then, with two days’ notice.',
                        ' يمكنهم الإنجاز مع مهلة يومين.',
                      )
                    : l(
                        ' can fit it. Fewer than 4 in 5 have time this week, so consider less work or a later date.',
                        ' يمكنهم الإنجاز. أقل من 4 من كل 5 لديهم وقت هذا الأسبوع، ففكّر بعمل أقل أو موعد لاحق.',
                      )) +
                  (group.some((s) => s.signal === 'support' || s.signal === 'busy')
                    ? l(' ', ' ') +
                      group.filter((s) => s.signal === 'support' || s.signal === 'busy').length +
                      l(' in this group flagged a heavy load today.', ' في المجموعة أشاروا إلى ضغط اليوم.')
                    : '')
                : !dates.some((d, i) => i >= 2 && schoolDay(d.date))
                  ? l(
                      'The school is on a break or weekend for the coming days, so I won’t suggest a due date in it. Pick a date after the break.',
                      'المدرسة في عطلة خلال الأيام القادمة، لذا لن أقترح موعدًا فيها. اختر موعدًا بعد العطلة.',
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
      {dialog === 'room' && k && (
        <Sheet title={l('New group', 'مجموعة جديدة')}>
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
                l('Group created', 'أنشئت المجموعة'),
              );
              if (result && result.role !== 'student') {
                choose(result.rooms.at(-1)?.id || '');
                close();
              }
            })}
          >
            <label>
              {l('Group name', 'اسم المجموعة')}
              <input name="name" required maxLength={60} />
            </label>
            {members.map((p) => (
              <label className="check" key={p.id}>
                <input type="checkbox" value={p.id} name="member" />
                {p.name}
              </label>
            ))}
            <Submit>{l('Create group', 'إنشاء مجموعة')}</Submit>
          </form>
        </Sheet>
      )}
      {dialog === 'brief' && k && (
        <Sheet title={l('Prepare Teams brief', 'جهّز نص تيمز')}>
          <form
            onSubmit={form(async (f) => {
              try {
                const title = val(f, 'title').trim(),
                  steps = val(f, 'steps').trim();
                let text = val(f, 'brief');
                if (title) text = text.replace(/^(Title: |العنوان: ).*$/m, (_m, a) => a + title);
                if (steps) text = text.replace(/^(Instructions: |التعليمات: ).*$/m, (_m, a) => a + steps);
                await navigator.clipboard.writeText(text);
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
              {l('Assignment title', 'عنوان المهمة')}
              <input name="title" maxLength={120} placeholder={l('Pendulum lab: timing 20 swings', 'مختبر البندول: توقيت 20 تأرجحًا')} />
            </label>
            <label>
              {l('What students should do', 'ما المطلوب من الطلاب')}
              <textarea name="steps" rows={3} maxLength={1200} placeholder={l('Answer questions 1 to 6 and upload a photo of your table.', 'أجب عن الأسئلة 1 إلى 6 وارفع صورة لجدولك.')} />
            </label>
            <label>
              {l('Brief (copied with your title and steps filled in)', 'النص (يُنسخ مع العنوان والمطلوب)')}
              <textarea
                rows={8}
                required
                name="brief"
                defaultValue={[
                  l('Title: ', 'العنوان: '),
                  l('Due: ', 'التسليم: ') + stamp(day.date, ar) + ', 08:00',
                  l('Time needed: about ', 'الوقت المطلوب: حوالي ') + minutes + ' ' + l('minutes', 'دقيقة'),
                  l(
                    'Why this date: it leaves time after the work already due, and Murshid will plan it into your evenings.',
                    'لماذا هذا الموعد: يترك وقتًا بعد الواجبات المستحقة، وسيخطط مرشد له في أمسياتكم.',
                  ),
                  workload.size
                    ? l('Already due before it: ', 'مستحق قبله: ') +
                      [...workload.keys()].map((x) => x.slice(0, x.lastIndexOf(' · '))).filter((x, i, a) => a.indexOf(x) === i).join(', ')
                    : l('Nothing else is due before it.', 'لا شيء آخر مستحق قبله.'),
                  '',
                  l('Instructions: ', 'التعليمات: '),
                ].join('\n')}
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
