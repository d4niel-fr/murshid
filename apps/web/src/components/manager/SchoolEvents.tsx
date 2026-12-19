import { useState } from 'react';
import { ArrowUpRight, ChevronDown, Plus, Users } from 'lucide-react';
import {
  clock,
  minute,
  organizerHost,
  topics,
  type Posting,
  type Staff,
  type Topic,
} from '@murshid/core/compass';
import { Glyph, Sheet, Submit, form, useDesk, val } from './workspace-kit';
import { artFor, short, topicName } from './discovery';

function NewEvent({ v }: { v: Staff }) {
  const { l, notice, send, close, demo } = useDesk();
  const [link, external] = useState(false),
    [day, date] = useState('');
  return (
    <Sheet title={l('New opportunity', 'فرصة جديدة')}>
      <form
        onSubmit={form(async (f) => {
          const title = val(f, 'title'),
            details = val(f, 'details'),
            place = val(f, 'place'),
            course = val(f, 'course') || null;
          const start = minute(val(f, 'start')),
            end = minute(val(f, 'end')),
            deadline = val(f, 'deadline');
          const url = link ? val(f, 'url') : '',
            seats = !link && val(f, 'seats') ? Number(val(f, 'seats')) : null;
          if (!title || !place || !details)
            return notice(
              l('Add a name, location and entry requirements.', 'أضف الاسم والمكان وشروط المشاركة.'),
            );
          if (start >= end || deadline > day || (day === v.now.day && start <= v.now.minute))
            return notice(l('Check times and the signup deadline.', 'تحقق من الأوقات وآخر موعد للتسجيل.'));
          if (link && !organizerHost(url))
            return notice(
              l('Enter the organizer’s public HTTPS link.', 'أدخل رابط المنظّم العام بصيغة HTTPS.'),
            );
          const result = await send(
            {
              kind: 'discover',
              command: {
                op: 'publish',
                value: {
                  title,
                  details,
                  place,
                  course,
                  start,
                  end,
                  deadline,
                  date: day,
                  seats,
                  url,
                  topic: val(f, 'topic') as Topic,
                },
              },
            },
            l('Published to the selected audience.', 'تم النشر للمجموعة المحددة.'),
          );
          if (result) close();
        })}
      >
        <label>
          {l('Event name', 'اسم الفعالية')}
          <input
            required
            name="title"
            maxLength={100}
            placeholder={l('School science fair', 'معرض العلوم المدرسي')}
          />
        </label>
        <div className="opp-pair">
          <label>
            {l('Who can see it?', 'مَن يراها؟')}
            <select name="course" required={v.role !== 'admin'}>
              {v.role === 'admin' && <option value="">{l('Whole school', 'كل المدرسة')}</option>}
              {v.courses.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {l('Interest', 'المجال')}
            <select name="topic" required defaultValue="">
              <option value="" disabled>
                {l('Select', 'اختر')}
              </option>
              {topics.map((t) => (
                <option value={t} key={t}>
                  {topicName(t, l)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {l('What will students do?', 'ماذا سيفعل الطلاب؟')}
          <textarea
            required
            rows={3}
            name="details"
            maxLength={480}
            placeholder={l(
              'Add eligibility, cost and any permission needed.',
              'اذكر الشروط والرسوم والموافقات المطلوبة.',
            )}
          />
        </label>
        <label>
          {l('Location', 'المكان')}
          <input required name="place" maxLength={100} placeholder={l('School auditorium', 'مسرح المدرسة')} />
        </label>
        <div className="opp-pair">
          <label>
            {l('Event date', 'تاريخ الفعالية')}
            <input
              type="date"
              required
              min={v.now.day}
              value={day}
              name="date"
              onChange={(e) => date(e.target.value)}
            />
          </label>
          <label>
            {l('Sign up by', 'آخر موعد')}
            <input type="date" required name="deadline" min={v.now.day} max={day || undefined} />
          </label>
          <label>
            {l('Start · GST', 'البداية · دبي')}
            <input type="time" name="start" required />
          </label>
          <label>
            {l('End · GST', 'النهاية · دبي')}
            <input type="time" name="end" required />
          </label>
        </div>
        <label>
          {l('How do students sign up?', 'طريقة التسجيل')}
          <select
            name="mode"
            value={link ? 'link' : 'list'}
            onChange={(e) => external(e.target.value === 'link')}
          >
            <option value="list">{l('Join a school list in Murshid', 'قائمة مدرسية داخل مرشد')}</option>
            <option value="link">{l('Apply on organizer’s website', 'على موقع المنظّم')}</option>
          </select>
        </label>
        {link ? (
          <label>
            {l('Registration link', 'رابط التسجيل')}
            <input dir="ltr" required type="url" maxLength={800} name="url" placeholder="https://…" />
          </label>
        ) : (
          <label>
            {l('Places available (optional)', 'عدد الأماكن (اختياري)')}
            <input name="seats" type="number" min={1} max={10000} placeholder={l('No limit', 'دون حد')} />
          </label>
        )}
        <p>
          {demo
            ? l(
                'This demo publishes only in this browser. Use sample details.',
                'ستنشر التجربة في هذا المتصفح فقط. استخدم معلومات تجريبية.',
              )
            : link
              ? l('External applications stay private.', 'تبقى الطلبات الخارجية خاصة.')
              : l(
                  'Students must confirm before their name appears on the list.',
                  'يجب أن يؤكد الطلاب قبل ظهور أسمائهم في القائمة.',
                )}
        </p>
        <Submit>{l('Publish opportunity', 'انشر الفرصة')}</Submit>
      </form>
    </Sheet>
  );
}
function Roster({ p, v }: { p: Posting; v: Staff }) {
  const { l, ar, send, busy } = useDesk();
  const course = v.courses.find((k) => k.id === p.course);
  const past =
    p.deadline < v.now.day || p.date < v.now.day || (p.date === v.now.day && p.start <= v.now.minute);
  const full = p.seats != null && p.entries.length >= p.seats;
  const state = p.closed || past ? l('Closed', 'مغلق') : full ? l('Full', 'مكتمل') : l('Open', 'مفتوح');
  return (
    <article className={'opp-staff-line paper stack tone-' + p.topic}>
      <div className="opp-staff-main">
        <span className="opp-block">
          <Glyph name={artFor(p.topic)} />
        </span>
        <div className="opp-desc">
          <small>
            {course?.name ?? l('Whole school', 'كل المدرسة')} · {state}
          </small>
          <h2 dir="auto">{p.title}</h2>
          <span>
            {p.place} · {short(p.date, ar)} · {clock(p.start)}–{clock(p.end)} GST
          </span>
        </div>
        {!past && (
          <button
            disabled={busy}
            onClick={() =>
              send(
                { kind: 'discover', command: { op: 'close', id: p.id, closed: !p.closed } },
                p.closed
                  ? l('Signups reopened.', 'أعيد فتح التسجيل.')
                  : l(
                      'Signups closed. Existing registrations remain.',
                      'أُغلق التسجيل. تبقى الأسماء المسجّلة.',
                    ),
              )
            }
          >
            {p.closed ? l('Reopen', 'إعادة الفتح') : l('Close signups', 'إغلاق التسجيل')}
          </button>
        )}
      </div>
      <p dir="auto">{p.details}</p>
      <div className="line">
        <span>
          {l('Apply by ', 'آخر موعد ')}
          {short(p.deadline, ar)}
        </span>
        {p.url ? (
          <a
            className="action"
            target="_blank"
            rel="noopener noreferrer"
            href={organizerHost(p.url) ? p.url : undefined}
          >
            {l('External signup', 'تسجيل خارجي')}
            <ArrowUpRight />
          </a>
        ) : (
          <span>
            <Users /> {p.entries.length}
            {p.seats ? ' / ' + p.seats : ''} {l('registered', 'مسجّل')}
          </span>
        )}
      </div>
      {!p.url && (
        <details>
          <summary data-row="">
            {l('Registration list', 'قائمة التسجيل')} <ChevronDown />
          </summary>
          {!p.entries.length && <p>{l('No confirmed signups yet.', 'لا تسجيلات مؤكدة بعد.')}</p>}
          {p.entries.map((id) => (
            <div key={id} className="line">
              <span>{v.students.find((s) => s.id === id)?.name}</span>
              <small>
                {v.courses
                  .filter((k) => k.members.includes(id) && (!p.course || p.course === k.id))
                  .map((c) => c.name)
                  .join(', ')}
              </small>
            </div>
          ))}
        </details>
      )}
    </article>
  );
}
export function SchoolEvents({ v }: { v: Staff }) {
  const { l, open, dialog, demo } = useDesk();
  const available = v.role === 'admin' || v.courses.length > 0;
  return (
    <div className="opp opp-staff">
      <section className="opp-hero">
        <div className="opp-visual">
          <Glyph name="cup" />
        </div>
        <small>{l('School activities', 'أنشطة المدرسة')}</small>
        <h1>{l('Opportunities', 'الفرص')}</h1>
        <p>
          {available
            ? l(
                'Share a tournament, a competition or a club. Collect signups here or link to the organizer.',
                'شارك بطولة أو مسابقة أو ناديًا. استقبل التسجيلات هنا أو أضف رابط المنظّم.',
              )
            : l(
                'Ask your supervisor to assign a class before sharing an event.',
                'اطلب من المشرف إسناد صف لك قبل نشر فعالية.',
              )}
        </p>
        <div className="row">
          {available ? (
            <button className="primary" onClick={() => open('publish')}>
              <Plus />
              {l('New opportunity', 'فرصة جديدة')}
            </button>
          ) : demo ? (
            <button className="primary" onClick={() => open('sandbox')}>
              {l('Open demo controls', 'إعدادات التجربة')}
            </button>
          ) : null}
        </div>
      </section>
      {dialog === 'publish' && available && <NewEvent v={v} />}
      <div className="opp-layout">
        <div className="stack" data-rows="">
          <h2>{l('Your school events', 'فعاليات المدرسة')}</h2>
          {v.events.length ? (
            v.events.map((p) => <Roster p={p} v={v} key={p.id} />)
          ) : (
            <section className="paper stack">
              <h3>{l('No events shared yet', 'لم تُنشر أي فعالية بعد')}</h3>
              <p>
                {l(
                  'When you publish, eligible students will find the event under Explore. Students decide whether to join.',
                  'بعد النشر، تظهر الفعالية للطلاب المعنيين في «استكشف». يختار كل طالب إن كان سيشارك.',
                )}
              </p>
            </section>
          )}
        </div>
        <aside className="paper stack">
          <h3>{l('What you can see', 'ما يمكنك رؤيته')}</h3>
          <p>
            {l(
              'Only students who confirm a school signup appear on a list. Saved events, outside applications, personal schedules and CV notes stay private.',
              'تظهر فقط أسماء من أكّدوا التسجيل في المدرسة. تبقى المحفوظات والطلبات الخارجية والجداول والسيرة خاصة.',
            )}
          </p>
          <p>
            {l(
              'Closing signups stops new entries. Students already on the list keep their place.',
              'إغلاق التسجيل يمنع الطلبات الجديدة ويحفظ أماكن المسجّلين.',
            )}
          </p>
        </aside>
      </div>
    </div>
  );
}
