import { Activity } from '../judges/AgentActivity';
import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  FilePlus2,
  Files,
  GraduationCap,
  LockKeyhole,
  Users,
  NotebookPen,
  FileText,
  Trophy,
} from 'lucide-react';
import {
  allHolds,
  occurs,
  clock,
  plusDay,
  type Listing,
  type Match,
  type Student,
} from '@murshid/core/compass';
import { dateLabel, findListings, shortlist, teamWork, type Course, type DocKind } from './decisions';
import { competitionBrief, handover, schoolList, type AgentFile } from './documents';
import type { Localise } from './Studio';

export function FileList({
  files,
  l,
  edit,
  create,
}: {
  files: AgentFile[];
  l: Localise;
  edit: (i: number) => void;
  create: () => void;
}) {
  return (
    <div className="ma-list">
      {files.map((file, i) => (
        <button key={i} onClick={() => edit(i)}>
          <FileText />
          <span>
            <b>{file.title}</b>
            <small>{file.subtitle}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
      <button onClick={create}>
        <FilePlus2 />
        <span>
          <b>{l('Create a document', 'أنشئ مستندًا')}</b>
          <small>{l('Choose a type to get started.', 'اختر نوع المستند للبدء.')}</small>
        </span>
        <ArrowRight />
      </button>
    </div>
  );
}
export function Creations({
  l,
  make,
  student,
}: {
  l: Localise;
  make: (type: DocKind) => void;
  student: boolean;
}) {
  const list = student
    ? ([
        [
          'cv',
          FileText,
          l('Student CV', 'السيرة الذاتية'),
          l('Only experience you confirm', 'خبرات تؤكدها بنفسك'),
        ],
        [
          'colleges',
          GraduationCap,
          l('College shortlist', 'قائمة جامعات'),
          l('Compare programmes and official sources', 'قارن التخصصات والمصادر الرسمية'),
        ],
        [
          'team',
          Users,
          l('Team brief', 'موجز الفريق'),
          l('Roles, next steps and a handoff', 'الأدوار والخطوات والتسليم'),
        ],
        [
          'competition',
          Trophy,
          l('Competition checklist', 'قائمة المسابقة'),
          l('Rules, closing date and preparation', 'الشروط وموعد التقديم والتحضير'),
        ],
        [
          'week',
          CalendarDays,
          l('Study plan', 'الخطة الدراسية'),
          l('Study blocks from your calendar', 'جلسات الدراسة في تقويمك'),
        ],
      ] as const)
    : ([
        [
          'brief',
          NotebookPen,
          l('Assignment brief', 'مسودة تكليف'),
          l('Check the date before sharing in Teams', 'راجع الموعد قبل المشاركة في تيمز'),
        ],
      ] as const);
  return (
    <div className="ma-list">
      {list.map(([id, Icon, title, detail]) => (
        <button key={id} onClick={() => make(id)}>
          <Icon />
          <span>
            <b>{title}</b>
            <small>{detail}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
    </div>
  );
}
export function Calendar({
  plan,
  v,
  today,
  demo,
  ar,
  l,
  open,
}: {
  plan: ReturnType<typeof import('./decisions').suggestion>['plan'];
  v: Student;
  today: boolean;
  demo?: { incoming: boolean; minutes: number; plan: () => void; ask: (q: string) => void };
  ar: boolean;
  l: Localise;
  open: () => void;
}) {
  const [index, pick] = useState(0);
  const day = plusDay(v.now.day, today ? 0 : index);
  const blocks = plan.blocks.filter((b) => b.date === day);
  const holds = allHolds(v.journal).filter((b) => occurs(b, day));
  if (demo) return <DayPlan key={day} {...{ v, plan, today, ar, l, open, demo, day, index, pick }} />;
  return (
    <>
      {!today && (
        <div className="ma-week">
          {Array.from({ length: 7 }, (_, i) => {
            const date = plusDay(v.now.day, i);
            const dateObject = new Date(date + 'T12:00:00Z');
            const count =
              plan.blocks.filter((b) => b.date === date).length +
              allHolds(v.journal).filter((h) => occurs(h, date)).length;
            return (
              <button
                key={date}
                aria-pressed={index === i}
                onClick={() => pick(i)}
                aria-label={dateLabel(date, ar) + ' · ' + count}
              >
                {dateObject.toLocaleDateString(ar ? 'ar' : 'en', { weekday: 'short', timeZone: 'UTC' })}
                <b>{dateObject.getUTCDate()}</b>
                <span data-filled={count > 0} />
              </button>
            );
          })}
        </div>
      )}
      <div className="ma-agenda" key={day}>
        <div className="ma-row">
          <b>{dateLabel(day, ar)}</b>
          <small>{l('Dubai time', 'توقيت دبي')}</small>
        </div>
        {[
          ...holds.map((b) => ({ start: b.start, end: b.end, label: b.label, private: true })),
          ...blocks.map((b) => ({ start: b.at, end: b.end, label: b.task.title, private: false })),
        ]
          .sort((a, b) => a.start - b.start)
          .map((x, i) => (
            <div key={i} className="ma-session">
              <time dir="ltr">
                {clock(x.start)} – {clock(x.end)}
              </time>
              <span>{x.label}</span>
              {x.private ? (
                <LockKeyhole size={15} />
              ) : (
                <small>
                  {x.end - x.start}
                  {l(' min', ' دقيقة')}
                </small>
              )}
            </div>
          ))}
        {!holds.length && !blocks.length && (
          <p className="ma-soft">{l('No sessions planned for this day.', 'لا توجد جلسات لهذا اليوم.')}</p>
        )}
      </div>
      <button className="ma-quiet" onClick={open}>
        {l('Open planner', 'افتح المخطط')}
        <ArrowRight size={16} />
      </button>
    </>
  );
}
export function Team({
  v,
  l,
  ar,
  make,
}: {
  v: Student;
  l: Localise;
  ar: boolean;
  make: (d: AgentFile) => void;
}) {
  const tasks = teamWork(v);
  const [choice, pick] = useState('');
  const active = tasks.find((t) => t.title === choice) ?? tasks[0];
  return (
    <div className="ma-paper">
      <div className="ma-label">
        <Users size={16} />
        {v.classes.join(' · ') || l('Project team', 'فريق المشروع')}
      </div>
      {tasks.length > 1 && (
        <select
          aria-label={l('Choose schoolwork', 'اختر عملًا مدرسيًا')}
          value={active.title}
          onChange={(e) => pick(e.target.value)}
        >
          {tasks.map((t, i) => (
            <option key={i} value={t.title}>
              {t.title}
            </option>
          ))}
        </select>
      )}
      <h3>{active?.title ?? l('Start a team brief', 'ابدأ موجز الفريق')}</h3>
      <p>
        {active
          ? l('Due ', 'التسليم ') + dateLabel(active.due, ar) + ' · ' + clock(active.by)
          : l(
              'I can draft an agenda to assign responsibilities and agree on a review time.',
              'أستطيع تنظيم الأدوار ووقت المراجعة في مسودة اجتماع.',
            )}
      </p>
      <div className="ma-row">
        <button className="ma-primary" onClick={() => make(handover(active, ar))}>
          <FilePlus2 size={16} />
          {l('Draft team brief', 'أنشئ موجز الفريق')}
        </button>
        <small>{l('Private until you share it', 'خاص حتى تشاركه')}</small>
      </div>
    </div>
  );
}
export function Colleges({
  query,
  l,
  ar,
  make,
  refine,
}: {
  query: string;
  refine: (q: string) => void;
  l: Localise;
  ar: boolean;
  make: (d: AgentFile) => void;
}) {
  const [text, set] = useState(query);
  const [omit, except] = useState<string[]>([]);
  const matches = shortlist(text);
  const visible = matches.filter((x) => !omit.includes(x.url));
  const filters = [
    l('AI in Dubai', 'ذكاء اصطناعي في دبي'),
    l('Engineering', 'هندسة'),
    l('Business', 'أعمال'),
    l('Architecture', 'عمارة'),
    l('All', 'الكل'),
  ];
  function toggle(x: Course) {
    except(omit.includes(x.url) ? omit.filter((url) => url !== x.url) : [...omit, x.url]);
  }
  return (
    <>
      <div className="ma-tags">
        {filters.map((t, i) => (
          <button
            key={t}
            aria-pressed={i === 4 ? !text : text === t}
            onClick={() => {
              set(i === 4 ? '' : t);
              refine(i === 4 ? '' : t);
              except([]);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="ma-paper">
        <div className="ma-row">
          <b>
            {visible.length} {l('selected', 'اختيارات')}
          </b>
          <small>{l('UAE undergraduate programmes', 'تخصصات البكالوريوس في الإمارات')}</small>
        </div>
        {matches.map((x) => (
          <div key={x.url} className="ma-course">
            <label>
              <input type="checkbox" checked={!omit.includes(x.url)} onChange={() => toggle(x)} />
              <span>
                <b>{x.school}</b>
                <small>
                  {x.name} · {x.city}
                </small>
              </span>
            </label>
            <a
              aria-label={l('Programme at ', 'البرنامج في ') + x.school + ' · ' + x.name}
              href={x.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ArrowUpRight size={17} />
            </a>
          </div>
        ))}
        {!matches.length && (
          <p>
            {l(
              'I don’t have a verified match in this list. Try a UAE city or subject above.',
              'لا توجد نتيجة موثقة. اختر مدينة إماراتية أو تخصصًا من القائمة.',
            )}
          </p>
        )}
        <button
          className="ma-primary"
          disabled={!visible.length}
          onClick={() => make(schoolList(visible, ar))}
        >
          <Files size={16} />
          {l('Create shortlist', 'أنشئ قائمة')}
        </button>
        <p className="ma-soft">
          {l(
            'Based on eight reviewed programme pages. Check admission dates and fees with each university.',
            'تستند القائمة إلى ثماني صفحات برامج جامعية. تحقق من المواعيد والرسوم مع كل جامعة.',
          )}
        </p>
      </div>
    </>
  );
}
export function Opportunities({
  matches,
  query,
  ar,
  l,
  make,
  show,
  refine,
}: {
  matches: Match[];
  refine: (q: string) => void;
  query: string;
  ar: boolean;
  l: Localise;
  make: (d: AgentFile) => void;
  show?: (id: string) => void;
}) {
  const [text, set] = useState(query);
  const [all, expand] = useState(false);
  const picks = findListings(matches, text);
  const filters = [
    l('All', 'الكل'),
    l('Coding', 'برمجة'),
    l('Science', 'علوم'),
    l('Business', 'أعمال'),
    l('Creative', 'إبداع'),
    l('MUN', 'الأمم المتحدة'),
  ];
  const [selected, pick] = useState('');
  const label = (x: Listing) => (ar && x.titleAr) || x.title;
  return (
    <>
      <div className="ma-tags">
        {filters.map((t, i) => (
          <button
            key={t}
            aria-pressed={i === 0 ? !text : text === t}
            onClick={() => {
              set(i ? t : '');
              refine(i ? t : '');
              pick('');
              expand(false);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {!picks.length && (
        <p>
          {l(
            'No current match for that filter. Try another topic or view all.',
            'لا توجد مطابقة لهذا الاختيار. جرّب موضوعًا آخر أو اعرض الكل.',
          )}
        </p>
      )}
      <div className="ma-results">
        {picks.slice(0, all ? picks.length : 4).map(({ item: x, conflict, byInterest, byGoal }, i) => {
          const active = selected ? selected === x.id : i === 0;
          const due = x.deadline
            ? dateLabel(x.deadline, ar) + (x.cutoff != null ? ' · ' + clock(x.cutoff) + ' GST' : '')
            : l('Check dates', 'تحقق من المواعيد');
          return (
            <section key={x.id}>
              <button
                aria-expanded={active}
                className="ma-row ma-event"
                onClick={() => pick(active ? 'none' : x.id)}
              >
                <span>
                  <b>{label(x)}</b>
                  <small>
                    {(ar && x.placeAr) || x.place} · {due}
                    {conflict
                      ? l(' · Time clash', ' · تعارض')
                      : byInterest || byGoal
                        ? l(' · Matches your goals', ' · يناسب أهدافك')
                        : ''}
                  </small>
                </span>
                <ChevronRight size={17} />
              </button>
              {active && (
                <div className="ma-event-more">
                  <p>{(ar && x.detailsAr) || x.details}</p>
                  <div className="ma-row">
                    <button className="ma-primary" onClick={() => make(competitionBrief(x, ar))}>
                      <FilePlus2 size={16} />
                      {l('Make checklist', 'أنشئ قائمة')}
                    </button>
                    {show ? (
                      <button className="ma-quiet" onClick={() => show(x.id)}>
                        {l('Review event', 'راجع الفعالية')}
                        <ArrowRight size={16} />
                      </button>
                    ) : x.url && /^https:\/\//.test(x.url) ? (
                      <a href={x.url} target="_blank" rel="noopener noreferrer">
                        {l('Organiser', 'المنظّم')} <ArrowUpRight size={15} />
                      </a>
                    ) : null}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {picks.length > 4 && (
        <button className="ma-quiet" onClick={() => expand(!all)}>
          {all ? l('Show fewer', 'عرض أقل') : l('Show all ', 'عرض الكل ') + picks.length}
        </button>
      )}
      <p className="ma-soft">
        {l(
          'Confirm dates and eligibility with the organiser. I won’t apply on your behalf.',
          'تحقق من المواعيد والشروط مع المنظّم. لن أقدّم نيابة عنك.',
        )}
      </p>
    </>
  );
}

function DayPlan({
  v,
  plan,
  today,
  ar,
  l,
  open,
  demo,
  day,
  index,
  pick,
}: Omit<Parameters<typeof Calendar>[0], 'demo'> & {
  demo: NonNullable<Parameters<typeof Calendar>[0]['demo']>;
  day: string;
  index: number;
  pick: (i: number) => void;
}) {
  const [showPast, expand] = useState(false);
  const [selected, select] = useState<number>();
  const blocks = plan.blocks.filter((b) => b.date === day);
  const holds = allHolds(v.journal).filter((h) => occurs(h, day));
  const slots = [
    ...holds.map((h) => ({
      title: h.label,
      start: h.start,
      end: h.end,
      source: h.lesson
        ? l('School calendar', 'التقويم المدرسي')
        : v.journal.holds.some((e) => e.id === h.id)
          ? l('Personal event', 'موعد شخصي')
          : l('Daily routine', 'روتينك اليومي'),
      fixed: true,
    })),
    ...blocks.map((b) => ({
      title: b.task.title,
      start: b.at,
      end: b.end,
      source: l('Study session', 'جلسة دراسة'),
      fixed: false,
    })),
  ].sort((a, b) => a.start - b.start);
  const past = day === v.now.day ? slots.filter((b) => b.end <= v.now.minute).length : 0;
  const upcoming = slots.slice(past);
  const focus = blocks.reduce((a, b) => a + b.end - b.at, 0);
  const labels: Record<string, string> = {
    'Family time': 'وقت العائلة',
    'School bus': 'حافلة المدرسة',
    '10B · Physics': 'الفيزياء 10B',
    Breakfast: 'الفطور',
    Dinner: 'العشاء',
    Lunch: 'الغداء',
    'Physics lab report': 'تقرير الفيزياء',
  };
  const name = (title: string) => (ar ? (labels[title] ?? title) : title);
  return (
    <>
      {!today && (
        <div className="mj-week">
          {Array.from({ length: 7 }, (_, i) => {
            const d = plusDay(v.now.day, i);
            return (
              <button
                key={i}
                aria-label={dateLabel(d, ar)}
                aria-pressed={index === i}
                onClick={() => pick(i)}
              >
                {new Date(d).toLocaleDateString(ar ? 'ar' : 'en-GB', { weekday: 'short', timeZone: 'UTC' })}
                <span>{Number(d.slice(-2))}</span>
              </button>
            );
          })}
        </div>
      )}
      <Activity
        ar={ar}
        l={l}
        summary={[
          l(holds.length + ' calendar events', holds.length + ' مواعيد'),
          l(focus + ' min of study', focus + ' دقيقة دراسة'),
        ]}
        headline={
          upcoming.length
            ? l(
                'Up next, ' + upcoming[0].title + ' at ' + clock(upcoming[0].start) + '.',
                'التالي ' + name(upcoming[0].title) + ' الساعة ' + clock(upcoming[0].start),
              )
            : l('Your day is clear.', 'يومك متاح.')
        }
        steps={[
          l('Found ' + holds.length + ' calendar commitments', 'راجعت مواعيدك'),
          l('Counted ' + focus + ' minutes of focus time', 'وقت التركيز ' + focus + ' دقيقة'),
        ]}
      />
      {demo.incoming && today && (
        <div className="mj-reminder">
          <FileText size={21} />
          <div>
            <b>{l('Physics lab report', 'تقرير مختبر الفيزياء')}</b>
            <small>
              {l(
                'Due Wednesday · ' + demo.minutes + ' min to plan',
                'التسليم الأربعاء · ' + demo.minutes + ' دقيقة للتخطيط',
              )}
            </small>
          </div>
          <button onClick={demo.plan}>
            {l('Review plan', 'راجع الخطة')}
            <ArrowRight size={14} />
          </button>
        </div>
      )}
      <section className="mj-day">
        <div className="mj-day-title">
          <b>{dateLabel(day, ar)}</b>
          <small>{l('Dubai time', 'توقيت دبي')}</small>
        </div>
        {!!past && (
          <button className="mj-earlier" aria-expanded={showPast} onClick={() => expand(!showPast)}>
            <ChevronRight size={14} />
            {showPast
              ? l('Hide earlier events', 'إخفاء المواعيد السابقة')
              : l('Earlier today', 'سابقًا اليوم') + ' · ' + past}
          </button>
        )}
        {slots.map((item, i) =>
          !showPast && i < past ? null : (
            <div key={i} data-old={i < past}>
              {i === past && day === v.now.day && (
                <div className="mj-now">
                  <span />
                  {l('Now', 'الآن')} {clock(v.now.minute)}
                </div>
              )}
              <button
                className="mj-event"
                data-fixed={item.fixed}
                aria-expanded={selected === i}
                onClick={() => select(selected === i ? undefined : i)}
                style={{ animationDelay: Math.min(i, 8) * 55 + 'ms' }}
              >
                <time dir="ltr">
                  {clock(item.start)} – {clock(item.end)}
                </time>
                <div>
                  <b>{name(item.title)}</b>
                  <small>{item.source}</small>
                </div>
                {item.fixed && <LockKeyhole size={14} />}
                <ChevronRight size={16} />
              </button>
              {selected === i && (
                <div className="mj-event-detail">
                  <span>
                    {item.end - item.start}
                    {l(' minutes', ' دقيقة')} ·{' '}
                    {item.fixed
                      ? l('Protected from study sessions', 'وقت محفوظ')
                      : l('Scheduled study', 'وقت الدراسة')}
                  </span>
                  {!item.fixed && i >= past && (
                    <button
                      onClick={() =>
                        demo.ask(l('Move ' + item.title + ' to tomorrow', 'انقل ' + item.title + ' إلى الغد'))
                      }
                    >
                      {l('Try tomorrow', 'جرّب الغد')}
                    </button>
                  )}
                </div>
              )}
            </div>
          ),
        )}
        {!upcoming.length && <p>{l('No more events for this day.', 'لا مواعيد أخرى لهذا اليوم.')}</p>}
      </section>
      <button className="ma-quiet" onClick={open}>
        {l('Open planner', 'افتح المخطط')}
        <ArrowRight size={16} />
      </button>
    </>
  );
}
