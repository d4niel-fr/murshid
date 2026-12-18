import { useState } from 'react';
import { Check, Plus, ArrowUpRight, Users, Copy, X } from 'lucide-react';
import { plusDay, type Staff } from '@murshid/core/compass';
import { Art, Sheet, form, val, Submit, useDesk, stamp } from './workspace-kit';
import { addSample } from './sample';
export function StaffBoard({ v }: { v: Staff }) {
  const { l, ar, send, open, close, dialog, notice, ask, tab, demo, connection, busy } = useDesk();
  const [course, setCourse] = useState(''),
    [target, choose] = useState(''),
    [minutes, size] = useState(30),
    [picked, pick] = useState('');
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
  const signals = {
    okay: l('Doing okay', 'بخير'),
    busy: l('Overwhelmed', 'مرهق'),
    support: l('Check-in requested', 'طلب متابعة'),
    off: l('No check-in', 'لا مشاركة'),
  };
  const urgent = v.students.filter((s) => s.signal === 'support' || s.signal === 'busy' || s.risk > 0);
  const work = v.work.filter(
    (w) => w.course === k?.id && group.some((p) => !w.recipients || w.recipients.includes(p.id)),
  );
  const heading = admin
    ? l('School overview', 'نظرة على المدرسة')
    : l('Find a fair deadline', 'اختر موعدًا مناسبًا');
  const filters = (
    <div className="filters">
      <label>
        {l('Class', 'الصف')}
        <select
          value={k?.id ?? ''}
          onChange={(e) => {
            setCourse(e.target.value);
            choose('');
            pick('');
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
  const roster = (
    <section className="paper stack">
      <header>
        <h2>{l('Progress checks', 'متابعة الطلاب')}</h2>
        <Users />
      </header>
      <p>
        {l(
          'School tasks marked done by students. Submission stays in Teams. Status comes directly from the student and expires today.',
          'مهام علّمها الطلاب كمنجزة. التسليم في تيمز. يشارك الطالب حالته بنفسه حتى نهاية اليوم.',
        )}
      </p>
      {list.length === 0 && <p>{l('No students linked yet.', 'لم يُربط طلاب بعد.')}</p>}
      {[...list]
        .sort((a, b) => Number(urgent.includes(b)) - Number(urgent.includes(a)))
        .map((p) => (
          <details key={p.id}>
            <summary>
              <strong>{p.name}</strong>
              <span className={urgent.includes(p) ? 'flag' : ''}>
                {signals[p.signal]} · {p.done}/{p.total}
              </span>
            </summary>
            <p>
              {p.capacity
                ? l('Scheduled', 'مجدول') +
                  ' ' +
                  p.planned.length +
                  ' · ' +
                  l('Needs more time', 'يحتاج وقتًا') +
                  ' ' +
                  p.risk
                : l('Workload estimates are private.', 'تقديرات العبء خاصة.')}
            </p>
            {p.load.map((w, i) => (
              <div key={i} className="line">
                {w.subject} · {stamp(w.due, ar)} · {w.minutes} {l('min', 'د')}
              </div>
            ))}
            {admin && (
              <div className="row">
                {p.review && (
                  <span>
                    {l('Reviewed', 'تمت المراجعة')} · {stamp(p.review, ar)}
                  </span>
                )}
                <button
                  disabled={p.review === v.now.day}
                  onClick={() => send({ kind: 'review', id: p.id }, l('Review recorded', 'سُجلت المراجعة'))}
                >
                  <Check />
                  {l('Mark reviewed', 'سجّل المراجعة')}
                </button>
              </div>
            )}
          </details>
        ))}
    </section>
  );
  const manage = (
    <section className="paper stack" data-point="privacy">
      <header>
        <h2>{admin ? l('Class allocation', 'إسناد الصفوف') : l('Team rooms', 'غرف الفرق')}</h2>
        {admin
          ? demo && (
              <button onClick={() => open('course')}>
                <Plus />
                {l('Class', 'صف')}
              </button>
            )
          : k && (
              <button onClick={() => open('room')}>
                <Plus />
                {l('New room', 'غرفة جديدة')}
              </button>
            )}
      </header>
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
              {c.name} · {c.members.length} {l('students', 'طلاب')}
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
            <button type="submit">{l('Assign', 'إسناد')}</button>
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
          {rooms.map((r) => (
            <div key={r.id} className="line">
              <button
                onClick={() => {
                  choose(r.id);
                  window.scrollTo({ top: 0 });
                }}
              >
                {r.name} · {r.members.length}
              </button>
              <button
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
    <section className="paper stack" data-point="plan">
      <header>
        <h2>{l('Capacity by due date', 'القدرة حسب الموعد')}</h2>
        <button onClick={ask}>
          {l('Ask Murshid', 'اسأل مرشد')}
          <ArrowUpRight />
        </button>
      </header>
      {filters}
      <div className="bars">
        {dates.map((d) => (
          <button key={d.date} aria-pressed={d.date === day.date} onClick={() => pick(d.date)}>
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
      <h3>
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
      <p>
        {l(
          'Estimates use the whole day, after existing work, breaks and protected time. A majority means more than half of everyone selected, including students with no estimate.',
          'تقديرات لنهاية اليوم بعد الواجبات والاستراحات والوقت الخاص. الأغلبية تعني أكثر من نصف المجموعة بما فيها من لم يشارك تقديرًا.',
        )}
      </p>
      {!admin && (
        <button className="primary" onClick={() => open('brief')}>
          {l('Prepare Teams brief', 'جهّز نص تيمز')}
          <ArrowUpRight />
        </button>
      )}
    </section>
  );
  const load = (
    <section className="paper stack">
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
          const finished = audience.filter((p) => p.finished.includes(w.id)).length;
          const planned = audience.filter((p) => p.planned.includes(w.id)).length;
          return (
            <div className="line" key={w.id}>
              <div>
                <strong>{w.title}</strong>
                <p>
                  {stamp(w.due, ar)} · {w.minutes} {l('min', 'د')}
                </p>
              </div>
              <span>
                {finished > 0 && (
                  <>
                    {finished} {l('done', 'منجز')} ·{' '}
                  </>
                )}
                {planned} / {audience.length - finished} {l('scheduled', 'مجدول')}
              </span>
            </div>
          );
        })
      ) : (
        <p>{l('No imported Teams assignments for this group.', 'لا واجبات مستوردة لهذه المجموعة.')}</p>
      )}
    </section>
  );
  return (
    <>
      <section className="staffLead" data-point="main">
        <div>
          <small>
            {heading} · {stamp(v.now.day, ar)}
          </small>
          <h1>
            {admin
              ? urgent.length
                ? l('Check in with ', 'تابع مع ') +
                  urgent.length +
                  l(urgent.length === 1 ? ' student.' : ' students.', ' طلاب.')
                : l('A look across school.', 'نظرة على المدرسة.')
              : !k
                ? l('No linked classes yet.', 'لا صفوف مرتبطة بعد.')
                : best
                  ? stamp(best.date, ar) + l(' works best.', ' هو الأنسب.')
                  : known.length
                    ? known.length <= group.length / 2
                      ? l('More estimates needed.', 'نحتاج تقديرات أكثر.')
                      : l('Give them more time.', 'امنحهم وقتًا أكثر.')
                    : l('Waiting for estimates.', 'بانتظار التقديرات.')}
          </h1>
          <p>
            {admin
              ? v.courses.length +
                l(v.courses.length === 1 ? ' class · ' : ' classes · ', ' صفوف · ') +
                v.teachers.length +
                l(v.teachers.length === 1 ? ' teacher · ' : ' teachers · ', ' معلمين · ') +
                v.students.length +
                l(v.students.length === 1 ? ' student' : ' students', ' طلاب')
              : !k
                ? l('A supervisor assigns your class.', 'يُسند لك المشرف صفّك.')
                : best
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
          {!k && demo && (
            <div className="row">
              {admin ? (
                <button className="primary" onClick={() => open('course')}>
                  <Plus />
                  {l('Set up a class', 'أنشئ صفًا')}
                </button>
              ) : (
                <a className="action" href="/demo/admin?setup=1">
                  {l('Set up in admin demo →', 'إعداد في تجربة الإدارة ←')}
                </a>
              )}
              <button
                onClick={() =>
                  send((c) => addSample(c, v.now.day), l('Sample class added', 'تمت إضافة صف تجريبي'))
                }
              >
                {l('Add a sample class', 'أضف صفًا تجريبيًا')}
              </button>
            </div>
          )}
        </div>
        <Art name={admin ? 'bag' : 'dates'} />
      </section>
      <div className="columns">
        <div className="stack">
          {tab === 'people' ? (
            <>
              {!admin && k && filters}
              {roster}
            </>
          ) : tab === 'tools' ? (
            manage
          ) : k ? (
            summary
          ) : admin ? (
            manage
          ) : (
            roster
          )}
          {k && tab === 'home' && roster}
        </div>
        <div className="stack">
          {k && tab !== 'tools' && manage}
          {k && load}
          {!k && (
            <section className="paper stack">
              <h2>{l('What staff see', 'ما تراه المدرسة')}</h2>
              <p>
                {l(
                  'School progress, voluntary check-ins and shared workload estimates. Personal events and study hours stay private.',
                  'التقدّم الدراسي والحالات الاختيارية وتقديرات العبء. المناسبات وساعات الدراسة خاصة.',
                )}
              </p>
            </section>
          )}
        </div>
      </div>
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
