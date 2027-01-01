import { Activity } from '../judges/AgentActivity';
import type { Mood } from './Companion';
import {
  CalendarDays,
  FlaskConical,
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  LockKeyhole,
  Undo2,
} from 'lucide-react';
import { allHolds, occurs, clock, plusDay, type Staff, type Student } from '@murshid/core/compass';
import {
  addReport,
  brief,
  clearAssignment,
  editedWeek,
  student,
  teacher,
  update,
  type Week,
} from '../judges/week';
import { dateLabel, suggestion } from './decisions';
import { type AgentFile } from './documents';
import type { Localise } from './Studio';

export type Sample = {
  asset?: (name: string) => string;
  week: Week;
  save: (w: Week) => void;
  go: (
    role: 'teacher' | 'student' | 'admin',
    start?: 'agent' | 'sources' | 'routine' | 'privacy' | 'support' | 'create' | 'college' | 'opportunities',
  ) => void;
  start?: 'agent' | 'sources' | 'routine' | 'privacy' | 'support' | 'create' | 'college' | 'opportunities';
  light?: boolean;
  setLight?: (n: boolean) => void;
  tryWork: (minutes: number, day: number) => void;
  reset: () => void;
  minutes: number;
  setMinutes: (value: number) => void;
  selected: number;
  pick: (day: number) => void;
};
export type Inspect = (tab?: string, dialog?: string) => void;
type Common = { ar: boolean; l: Localise; sample?: Sample; inspect: Inspect };
const intervals = [30, 60, 90, 120, 150, 180];

export function Trace({ label, rows }: { label: string; rows: string[] }) {
  return (
    <details className="ma-trace">
      <summary>
        <Check size={15} />
        {label}
        <ChevronDown size={14} />
      </summary>
      <ol>
        {rows.map((r, i) => (
          <li key={i}>
            <Check size={14} />
            {r}
          </li>
        ))}
      </ol>
    </details>
  );
}
export function Blocks({ plan, l }: { plan: ReturnType<typeof editedWeek>; l: Localise }) {
  const first = plan.blocks[0];
  const blocks = plan.blocks.filter((b) => b.date === first?.date && b.task.id === first?.task.id);
  if (!first) return null;
  return (
    <div className="ms-slots" dir="ltr">
      {blocks.slice(0, 5).map((t, i) => (
        <span key={i}>
          <b>{clock(t.at)}</b>
          <em>–</em>
          {clock(t.end)}
        </span>
      ))}
      {blocks.length > 5 && (
        <span>
          +{blocks.length - 5} {l('more', 'أخرى')}
        </span>
      )}
    </div>
  );
}

export function StudentBrief({
  v,
  sample,
  ar,
  l,
  inspect,
  ask,
  onShare,
  onEvents,
  guide,
  minutes,
  set,
  onPlan,
  mood,
  go,
}: {
  v: Student;
  minutes: number;
  set: (n: number) => void;
  onPlan: () => void;
  mood?: Mood;
  ask: (text: string) => void;
  onShare: () => void;
  onEvents: () => void;
  guide: () => void;
  go: (p: 'calendar' | 'routine' | 'college' | 'opportunities' | 'sources' | 'create') => void;
} & Common) {
  const incoming = sample && v.access.teams && sample.week.campus.work[0].recipients !== null;
  const preview = incoming ? addReport(sample.week, minutes) : null;
  const info = suggestion(preview ? student(preview) : v, ar);
  const { plan } = info;
  const sessions = incoming ? plan.blocks.filter((b) => b.task.id === 'lab') : plan.blocks;
  const first = sessions[0];
  const all = plan.blocks.reduce((sum, b) => sum + b.end - b.at, 0);
  const current = sample?.week;
  const risk = plan.conflicts[0];

  const trace = (
    <Trace
      label={l('Checked your week', 'راجعت أسبوعك')}
      rows={[
        l(
          'Checked ' + plan.open.length + ' ' + (plan.open.length === 1 ? 'deadline.' : 'deadlines.'),
          'راجعت ' + plan.open.length + ' مهام مفتوحة.',
        ),
        l('Kept existing commitments and breaks clear.', 'حافظت على مواعيدك وفترات الراحة.'),
        l(
          all + ' minutes scheduled. ' + plan.conflicts.length + ' deadlines at risk.',
          'تم توزيع ' + all + ' دقيقة. مواعيد تحتاج مراجعة ' + plan.conflicts.length,
        ),
      ]}
    />
  );
  if (sample && !v.access.teams && !first)
    return (
      <div className="ms-conversation">
        <p>
          {l(
            'Your admin turned off Teams assignments for this account. I can still plan private tasks and protect your routine.',
            'عطّل المشرف تكليفات تيمز لحسابك. ما زلت أستطيع تنظيم مهامك الخاصة.',
          )}
        </p>
        <button className="ms-action" onClick={() => go('sources')}>
          {l('See school sources', 'اعرض مصادر المدرسة')}
          <ArrowRight size={15} />
        </button>
      </div>
    );
  if (info.intent === 'empty' && !incoming)
    return (
      <>
        <div className="ms-conversation">
          <p>
            {l(
              'What’s the next thing you need to make time for? Tell me when it’s due and how long it’ll take.',
              'ما المهمة التي تريد تخصيص وقت لها؟ أخبرني بموعدها والوقت الذي تحتاجه.',
            )}
          </p>
          <p>
            {l('Start with a deadline or ', 'ابدأ بموعد تسليم أو ')}
            <button className="ms-inline" onClick={() => go('routine')}>
              {l('set your daily routine', 'حدّد روتينك اليومي')}
            </button>
            {l(
              ' so I can leave meals, practice and family time alone.',
              ' لأترك وقتك مع العائلة والتدريب والوجبات خاليًا.',
            )}
          </p>
          <div className="ms-links">
            <button className="ms-action" onClick={() => inspect('home', 'own')}>
              {l('Add a task', 'أضف مهمة')} <ArrowRight size={15} />
            </button>
            <button className="ma-link" onClick={guide}>
              {l('Show me around', 'أرني كيف أبدأ')}
            </button>
          </div>
        </div>
        <div className="ms-conversation">
          <p>
            {l('Planning ahead? I can ', 'هل تفكّر في المستقبل؟ أستطيع ')}
            <button className="ms-inline" onClick={() => go('college')}>
              {l('compare UAE degrees', 'مقارنة برامج جامعية')}
            </button>
            {l(', ', '، ')}
            <button className="ms-inline" onClick={() => go('opportunities')}>
              {l('find a competition', 'العثور على مسابقة')}
            </button>
            {l(' or ', ' أو ')}
            <button className="ms-inline" onClick={() => go('create')}>
              {l('help with your CV', 'مساعدتك في سيرتك')}
            </button>
            .
          </p>
        </div>
      </>
    );
  if (info.intent === 'closing' && !incoming)
    return (
      <div className="ms-conversation">
        <p>
          <b>{info.title}</b> {info.detail}
        </p>
        <button className="ms-action" onClick={onEvents}>
          {l('Review opportunity', 'راجع الفرصة')}
          <ArrowRight size={15} />
        </button>
      </div>
    );
  if (incoming)
    return (
      <>
        <Activity
          mood={mood}
          ar={ar}
          l={l}
          headline={l('I found a new assignment in 10B Physics.', 'وجدت تكليفًا جديدًا في صف الفيزياء.')}
          summary={[
            l('Teams notice', 'تكليف تيمز'),
            l('Calendar checked', 'مراجعة التقويم'),
            l(sessions.length + ' sessions found', sessions.length + ' جلسات'),
          ]}
          steps={[
            l('Read the sample Teams notice', 'قرأت تكليف تيمز التجريبي'),
            l(
              'Checked ' +
                allHolds(v.journal).filter((h) => occurs(h, v.now.day)).length +
                ' commitments today',
              'راجعت مواعيد اليوم',
            ),
            l(
              'Found ' + sessions.length + ' study sessions before Wednesday',
              'وجدت ' + sessions.length + ' جلسات قبل الأربعاء',
            ),
          ]}
        />
        <section className="mj-report">
          <div className="mj-report-head">
            <span>
              {sample.asset ? (
                <img alt="" src={sample.asset('scope')} width="67" height="67" />
              ) : (
                <FlaskConical size={26} />
              )}
            </span>
            <div>
              <h3>{l('Physics lab report', 'تقرير مختبر الفيزياء')}</h3>
              <div className="mj-source">
                <span>
                  <CalendarDays size={14} />
                  {l('Due Wednesday at 9 am', 'التسليم الأربعاء ٩ صباحًا')}
                </span>
                <button onClick={() => go('sources')}>
                  {l('Teams assignment', 'تكليف تيمز')}
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
          <label className="mj-estimate">
            {l('Total focus time', 'وقت التركيز')}
            <select
              aria-label={l('Estimated work', 'الوقت المتوقع')}
              value={minutes}
              onChange={(e) => set(+e.target.value)}
            >
              {intervals.map((n) => (
                <option key={n} value={n}>
                  {n}
                  {l(' minutes', ' دقيقة')}
                </option>
              ))}
            </select>
          </label>
          {risk ? (
            <p role="alert">
              {l(
                'That estimate puts a deadline at risk. Try a shorter session or review your study hours.',
                'هذه المدة تعرّض الموعد للخطر. راجع ساعات الدراسة.',
              )}
            </p>
          ) : (
            <>
              <p>
                {l('Proposed focus sessions', 'جلسات التركيز المقترحة')}
                {sessions.length > 1 && <small>{l('5 min breaks', 'استراحات ٥ دقائق')}</small>}
              </p>
              <ol className="mj-slots">
                {sessions.map((b, i) => (
                  <li key={i + '-' + b.at + '-' + b.date} style={{ animationDelay: i * 65 + 'ms' }}>
                    <div>
                      <Clock3 size={13} />
                      {b.date === v.now.day ? l('Today', 'اليوم') : dateLabel(b.date, ar)} · {b.end - b.at}{' '}
                      {l('min', 'د')}
                    </div>
                    <bdi dir="ltr">
                      {clock(b.at)} – {clock(b.end)}
                    </bdi>
                  </li>
                ))}
              </ol>
            </>
          )}
          <div className="ms-links">
            <button className="ms-action" onClick={onPlan} disabled={!!risk}>
              {l('Plan my report', 'خطّط لتقريري')}
              <ArrowRight size={17} />
            </button>
            {trace}
            {!!sample.week.undo.length && (
              <button className="ma-link" onClick={() => sample.save(update(sample.week, 'undo'))}>
                <Undo2 size={15} />
                {l('Undo', 'تراجع')}
              </button>
            )}
          </div>
        </section>
      </>
    );
  return (
    <>
      {sample && (
        <Activity
          ar={ar}
          l={l}
          mood={mood}
          headline={l('Here’s what’s on your plan.', 'إليك خطتك.')}
          steps={[
            l('Checked your saved calendar', 'راجعت تقويمك'),
            l('Calculated ' + plan.blocks.length + ' study blocks', 'حسبت فترات الدراسة'),
          ]}
        />
      )}
      <div className="ms-conversation" key={first?.at + '-' + plan.open.length}>
        <p>
          <b>{risk?.task.title ?? first?.task.title ?? info.title}</b>
        </p>
        <p>{info.detail}</p>
        {!risk && <Blocks plan={plan} l={l} />}
        <div className="ms-links">
          <button className="ms-action" onClick={() => go('calendar')}>
            {l('See my calendar', 'اعرض تقويمي')}
            <ArrowRight size={15} />
          </button>
          {sample && current?.undo.length ? (
            <button className="ma-link" onClick={() => sample.save(update(current, 'undo'))}>
              <Undo2 size={15} />
              {l('Undo', 'تراجع')}
            </button>
          ) : null}
          {trace}
        </div>
        {sample && sample.week.campus.work.some((t) => t.id === 'practice') && (
          <button className="ma-link" onClick={() => sample.save(clearAssignment(sample.week))}>
            {l('Remove the teacher’s practice draft', 'أزل مسودة المعلم')}
          </button>
        )}
      </div>
      <div className="ms-conversation">
        <p>
          {sample && !current?.undo.length
            ? l(
                'If dinner moves to six, I can check what would change before you commit.',
                'إذا أصبح العشاء في السادسة فسأتحقق مما سيتغير قبل أن تعتمد الخطة.',
              )
            : l(
                'Your private events stay off the class view. You can share a time estimate or ask your teacher to check in.',
                'تبقى المواعيد الخاصة خارج عرض الصف. تستطيع مشاركة تقدير للوقت أو طلب متابعة المعلم.',
              )}
        </p>
        <div className="ms-links">
          {sample && !current?.undo.length ? (
            <button
              className="ms-action"
              onClick={() =>
                ask(l('Family dinner tonight from 6 to 7 pm', 'عشاء عائلي اليوم من ٦ إلى ٧ مساء'))
              }
            >
              {l('Family dinner', 'عشاء العائلة')}
              <ArrowRight size={15} />
            </button>
          ) : null}
          <button className="ma-link" onClick={onShare}>
            <LockKeyhole size={14} />
            {v.journal.prefs.share
              ? l('Sharing an estimate', 'تتم مشاركة تقدير')
              : l('Sharing controls', 'خيارات المشاركة')}
          </button>
        </div>
      </div>
    </>
  );
}
export function staffDocument(
  v: Staff,
  ar: boolean,
  minutes: number,
  day: number,
  scope?: { course?: string },
  sample?: Sample,
): AgentFile {
  const title =
    (v.courses.find((c) => c.id === scope?.course) ?? v.courses[0])?.name ?? (ar ? 'مدرستي' : 'My school');
  const date = plusDay(v.now.day, day);
  const heading = dateLabel(date, ar);
  const body = sample
    ? brief(teacher(sample.week, minutes), day, ar)
    : ar
      ? 'خصّص ' + minutes + ' دقيقة لهذه المهمة وسلّمها بنهاية ' + heading + '.'
      : 'Allow ' + minutes + ' minutes for this assignment. Submit by the end of ' + heading + '.';
  return {
    kind: 'brief',
    title,
    subtitle: ar ? 'مسودة التكليف' : 'Assignment brief',
    ar,
    sections: [{ heading, body }],
  };
}
export function Checkins({ v, l, inspect, sample, course }: { v: Staff; course: string } & Common) {
  const group = v.courses.find((k) => k.id === course) ?? v.courses[0];
  const requests = v.students.filter(
    (s) =>
      (s.signal === 'support' || s.signal === 'busy') &&
      (v.role === 'admin' || group?.members.includes(s.id)),
  );
  return (
    <div className="ms-conversation">
      <p>
        <b>
          {requests.length
            ? requests.map((s) => s.name).join(' · ')
            : l('No open requests today', 'لا توجد طلبات اليوم')}
        </b>
      </p>
      <p>
        {l(
          'Students can ask for a check-in even with workload sharing off. Contact them through your school’s approved channel.',
          'يستطيع الطلاب طلب متابعة حتى عند إيقاف مشاركة الوقت. تواصل معهم عبر قناة معتمدة من المدرسة.',
        )}
      </p>
      {(!sample || v.role === 'teacher') && (
        <button className="ms-action" onClick={() => inspect('people')}>
          {l('Review students', 'راجع الطلاب')}
          <ArrowRight size={15} />
        </button>
      )}
    </div>
  );
}
