import { Activity } from '../judges/AgentActivity';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, FilePenLine, LockKeyhole, RefreshCw } from 'lucide-react';
import { plusDay, type ClassResult, type CheckReply, type Staff } from '@murshid/core/compass';
import { dateLabel, teacherCommand } from './decisions';
import { explainReply, type AskClass } from './class-check';
import type { Localise } from './Studio';
import type { AgentFile } from './documents';
import { staffDocument, type Sample } from './Brief';
import { adviceLabel, askJudge, classFacts, hostedAI, type Advice } from '../judges/cloud';

export type TeacherAsk = { id: number; query: string };
type Props = {
  v: Staff;
  ar: boolean;
  l: Localise;
  askClass: AskClass;
  course: string;
  sample?: Sample;
  effort: number;
  setEffort: (n: number) => void;
  request?: TeacherAsk;
  make: (f: AgentFile) => void;
  busy: (b: boolean) => void;
  follow: () => void;
  open: () => void;
};
type Answer = { result: ClassResult; cached: boolean; elapsed: number };
const label = (iso: string, ar: boolean) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', {
    weekday: 'long',
    timeZone: 'UTC',
  });
const asksWhy = (s: string) =>
  /\b(?:why|reason|explain|what about|how about|who can.t|how is)\b|لماذا|ليش|لمَ|ماذا عن|ما السبب/i.test(s);
const nameFor = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export function ClassThread({
  v,
  ar,
  l,
  request,
  askClass,
  course,
  sample,
  make,
  effort,
  setEffort,
  busy,
  follow,
  open,
}: Props) {
  const current = v.courses.find((k) => k.id === course) ?? v.courses[0];
  const roster = v.students.filter((p) => current?.members.includes(p.id));
  const [day, setDay] = useState(sample && sample.selected >= 0 ? sample.selected : 1);
  const [history, update] = useState<Answer[]>([]);
  const active = history.at(-1);
  const [asked, question] = useState('');
  const [further, answer] = useState('');
  const [followUp, append] = useState('');
  const [pending, run] = useState(false);
  const [advice, setAdvice] = useState<Advice | 'pending'>();
  const [failure, reject] = useState('');
  const [seen, receive] = useState<CheckReply[]>([]);
  const [expanded, expand] = useState(false);
  const checked = useRef(0);
  const aborted = useRef<AbortController | undefined>(undefined);
  const days = Array.from({ length: 7 }, (_, i) => plusDay(v.now.day, i));
  const date = days[day];
  const minutes = sample?.minutes ?? effort;
  const understood = active && active.result.date === date && active.result.minutes === minutes;
  const pickDay = (i: number) => {
    setDay(i);
    sample?.pick(i);
  };
  const chooseTime = (n: number) => {
    if (sample) sample.setMinutes(n);
    else setEffort(n);
  };
  function explain(result: ClassResult, q: string, exactId?: string) {
    const mentioned = roster.filter((person) => {
      if (exactId) return exactId === person.id;
      const text = ' ' + nameFor(q) + ' ';
      const clean = nameFor(person.name);
      return (
        clean &&
        (text.includes(' ' + clean + ' ') ||
          text.includes(' ' + clean.split(' ')[0] + ' ') ||
          (clean === 'alex' && /أليكس|اليكس/.test(q)))
      );
    });
    if (mentioned.length === 1) {
      const person = mentioned[0],
        r = result.replies.find((x) => x.id === person.id);
      if (r) {
        answer(
          person.name +
            (r.score === null ? '' : l(' can fit ' + r.score + '%', ' يتسع وقته لـ ' + r.score + '%')) +
            ' · ' +
            explainReply(r, ar) +
            (r.score !== null && r.score < 100 && result.alternative
              ? l(
                  ' I can check ' + label(result.alternative.date, false) + ' for the class.',
                  ' يمكنني فحص يوم ' + label(result.alternative.date, true) + ' للصف.',
                )
              : ''),
        );
        return;
      }
    }
    answer(
      mentioned.length > 1
        ? l(
            'Choose a name from these replies so I can tell them apart.',
            'اختر الاسم من الردود للتأكد من الهوية.',
          )
        : l(
            'I can only explain a reply from this class. Select a name below.',
            'أستطيع شرح رد من هذا الصف فقط. اختر اسمًا أدناه.',
          ),
    );
    expand(true);
  }
  async function check(i = day, duration = minutes, q = '', refresh = false) {
    if (!current || !roster.length) return;
    aborted.current?.abort();
    const controller = new AbortController();
    aborted.current = controller;
    const when = days[i];
    pickDay(i);
    chooseTime(duration);
    run(true);
    setAdvice(undefined);
    busy(true);
    reject('');
    receive([]);
    answer('');
    append('');
    expand(false);
    question(
      q ||
        l(
          'Can my class fit ' + duration + ' minutes by ' + label(when, false) + '?',
          'هل يستطيع الصف إكمال ' + duration + ' دقيقة بحلول ' + label(when, true) + '؟',
        ),
    );
    const start = performance.now();
    try {
      const result = await askClass(
        { course: current.id, minutes: duration, date: when },
        {
          signal: controller.signal,
          refresh,
          onReply: (reply) => {
            if (!controller.signal.aborted) receive((old) => [...old, reply]);
          },
        },
      );
      if (controller.signal.aborted) return;
      update((old) => [...old.slice(-2), { ...result, elapsed: Math.ceil(performance.now() - start) }]);
      // Never forward the roster, individual replies, names or free-text reasons.
      if (sample && hostedAI && !asksWhy(q)) {
        setAdvice('pending');
        void askJudge(
          {
            role: 'teacher',
            ar,
            facts: classFacts(result.result),
            message: l(
              'What should I consider before setting this deadline?',
              'ما الذي ينبغي مراعاته قبل تحديد موعد التسليم؟',
            ),
          },
          controller.signal,
        ).then((value) => {
          if (!controller.signal.aborted) setAdvice(value);
        });
      }
      if (asksWhy(q)) explain(result.result, q);
    } catch {
      if (!controller.signal.aborted)
        reject(
          l(
            'I couldn’t reach this class. Check your connection and class access, then try again.',
            'تعذّر الوصول لهذا الصف. تحقّق من الاتصال والصلاحيات.',
          ),
        );
    } finally {
      if (!controller.signal.aborted) {
        run(false);
        busy(false);
        follow();
      }
    }
  }
  useEffect(
    () => () => {
      aborted.current?.abort();
      busy(false);
    },
    [],
  );
  useEffect(() => {
    if (!request || request.id === checked.current) return;
    checked.current = request.id;
    const q = request.query;
    const cmd = teacherCommand(q, v.now.day);
    if (asksWhy(q) && understood && active && cmd.day < 0 && !cmd.minutes) {
      append(q);
      explain(active.result, q);
      follow();
      return;
    }
    void check(cmd.day < 0 ? day : cmd.day, cmd.minutes ?? minutes, q);
  }, [request?.id]);
  if (!current || !roster.length)
    return (
      <div className="ms-conversation">
        <p>
          {l(
            'There are no students linked to this class yet. Your school admin can connect the roster.',
            'لا يوجد طلاب مرتبطون بهذا الصف. يستطيع المشرف ربط قائمة الطلاب.',
          )}
        </p>
        <button className="ms-action" onClick={open}>
          {l('Open class settings', 'افتح إعدادات الصف')}
          <ArrowRight size={15} />
        </button>
      </div>
    );
  const last = active?.result;
  const pulse = last && (
    <span aria-hidden="true" className="ms-pulse">
      {last.replies.slice(0, 12).map((r, i) => (
        <i
          key={r.id}
          style={{ animationDelay: i * 55 + 'ms' }}
          data-status={r.score === null ? 'private' : r.score === 100 ? 'full' : 'partial'}
        />
      ))}
    </span>
  );
  const previous = history
    .slice(0, -1)
    .reverse()
    .find((a) => a.result.minutes === last?.minutes && a.result.date !== last.date)?.result;
  return (
    <div className="ms-class">
      <div className="ms-conversation">
        {sample && <img className="mj-art" src={sample.asset?.('dates')} width="112" height="112" alt="" />}
        <p>
          <b>{current.name}</b> · {roster.length} {l('students', 'طلاب')}
        </p>
        <p>
          {l(
            'Pick a deadline. I’ll ask each student’s Murshid whether the work fits around their day. Their calendars stay private.',
            'اختر موعدًا. سأسأل مرشد كل طالب إن كانت المهمة تناسب يومه. تبقى التقويمات خاصة.',
          )}
        </p>
        <div className="ms-check-when">
          <label>
            {l('Work', 'المهمة')}
            <select
              aria-label={l('Workload estimate', 'مدة المهمة')}
              disabled={pending}
              value={minutes}
              onChange={(e) => chooseTime(+e.target.value)}
            >
              {[30, 60, 90, 120, 150, 180].map((n) => (
                <option key={n} value={n}>
                  {n} {l('min', 'دقيقة')}
                </option>
              ))}
            </select>
          </label>
          <label>
            {l('Due by', 'موعد التسليم')}
            <select
              aria-label={l('Check date', 'موعد الفحص')}
              disabled={pending}
              value={day}
              onChange={(e) => pickDay(+e.target.value)}
            >
              {days.map((d, i) => (
                <option key={d} value={i}>
                  {dateLabel(d, ar)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="ms-action" disabled={pending} onClick={() => check()}>
          {l('Check ', 'افحص ') + label(date, ar)} <ArrowRight size={15} />
        </button>
      </div>
      {asked && (
        <p className="ma-mine ms-question" dir="auto">
          {asked}
        </p>
      )}
      {pending && (
        <p className="ms-running" role="status">
          {l('Checking private schedules', 'مراجعة الجداول الخاصة')} · {seen.length}/{roster.length}
        </p>
      )}
      {failure && <p role="alert">{failure}</p>}
      {active && last && !pending && !failure && (
        <article
          className="ms-conversation ms-insight"
          key={history.length + '-' + last.date + '-' + last.minutes}
        >
          <button
            className="ms-disclose"
            onClick={() => {
              expand(!expanded);
              if (expanded) follow();
            }}
            aria-expanded={expanded}
          >
            {pulse}
            {active.cached
              ? l('Recent check · cached on this device', 'فحص حديث · محفوظ على الجهاز')
              : l('Checked ', 'تم سؤال ') +
                last.total +
                l(last.total === 1 ? ' student agent' : ' student agents', ' وكلاء طلاب')}
            <ChevronDown size={14} />
          </button>
          <p aria-live="polite">
            <b>
              {last.fits} {l('of', 'من')} {last.total}
            </b>
            {l(
              (last.fits === 1 ? ' has' : ' have') +
                ' room for ' +
                last.minutes +
                ' minutes by ' +
                label(last.date, false) +
                '.',
              ' لديهم وقت لـ' + last.minutes + ' دقيقة بحلول ' + label(last.date, true) + '.',
            )}{' '}
            {last.unknown > 0 &&
              l(
                last.unknown + (last.unknown === 1 ? ' estimate is' : ' estimates are') + ' private.',
                last.unknown + ' تقديرات خاصة.',
              )}
          </p>
          {previous && (
            <p>
              {l(
                'On ' + label(previous.date, false) + ', ' + previous.fits + ' could fit it.',
                'في ' + label(previous.date, true) + ' استطاع ' + previous.fits + ' استيعابها.',
              )}
            </p>
          )}
          {last.alternative && (
            <p>
              {l('Move the deadline to ', 'إذا غيّرت الموعد إلى ')}
              <b>{label(last.alternative.date, ar)}</b>
              {l(
                ' and ' + last.alternative.fits + (last.alternative.fits === 1 ? ' has' : ' have') + ' time.',
                ' يصبح لدى ' + last.alternative.fits + ' طلاب وقت كافٍ.',
              )}
            </p>
          )}
          {advice && understood && (
            <div aria-live="polite">
              {advice === 'pending' ? (
                <Activity
                  ar={ar}
                  l={l}
                  headline={l('Murshid', 'مرشد')}
                  live={l('Reviewing class capacity', 'أراجع سعة الصف')}
                  advice={advice}
                  steps={[
                    l('Compared ' + last.total + ' calendars', 'قارنت التقويمات'),
                    l('Prepared anonymous counts', 'أعددت الأعداد المجهولة'),
                  ]}
                />
              ) : (
                <small className="ma-ai-source">{adviceLabel(advice, ar)}</small>
              )}
              {advice !== 'pending' && advice.text && <p dir="auto">{advice.text}</p>}
            </div>
          )}
          {expanded && (
            <div className="ms-log">
              <p>
                {sample
                  ? l('Fictional class · computed here', 'صف تجريبي · الحساب على الجهاز')
                  : l('Class roster verified', 'تم التحقق من الصف')}{' '}
                · {active.elapsed} ms
              </p>
              <ol>
                <li>
                  {l('Routed to ', 'أرسلت إلى ')}
                  {current.name} · {last.total}
                </li>
                <li>
                  {last.total - last.unknown} {l('estimates returned', 'تقديرات متاحة')} · {last.unknown}{' '}
                  {l('withheld', 'خاصة')}
                </li>
                <li>
                  {l(
                    'No event names, locations or time slots returned.',
                    'لا تتضمن الردود أسماء أحداث أو مواقع أو أوقاتًا خاصة.',
                  )}
                </li>
              </ol>
              <div className="ms-between">
                <b>{l('Liveliness', 'ملاءمة الوقت')}</b>
                <button
                  className="ma-link"
                  onClick={() => check(days.indexOf(last.date), last.minutes, '', true)}
                >
                  <RefreshCw size={13} />
                  {l('Check again', 'تحقق مجددًا')}
                </button>
              </div>
              <small>
                {l(
                  'How much of the proposed work fits, rounded down to quarters. The score measures available time only.',
                  'نسبة الوقت المتاح من المهمة، مقربة إلى الربع الأدنى. يقيس الوقت فقط.',
                )}
              </small>
              {last.replies.map((r) => {
                const person = roster.find((p) => p.id === r.id);
                if (!person) return null;
                return (
                  <button
                    key={r.id}
                    className="ms-reply"
                    onClick={() => {
                      const q =
                        l('Why this estimate for ', 'لماذا هذا التقدير لـ ') + person.name + l('?', '؟');
                      append(q);
                      explain(last, q, r.id);
                      follow();
                    }}
                  >
                    <span>{person.name}</span>
                    <span className="ms-meter" aria-hidden="true">
                      {[25, 50, 75, 100].map((n) => (
                        <i key={n} data-filled={r.score !== null && n <= r.score} />
                      ))}
                    </span>
                    <span>
                      {r.score === null ? (
                        <>
                          <LockKeyhole size={12} />
                          {l('Private', 'خاص')}
                        </>
                      ) : (
                        r.score + '%'
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="ms-links">
            {!further && last.alternative && (
              <button
                className="ms-action"
                onClick={() => check(days.indexOf(last.alternative!.date), last.minutes)}
              >
                {l('Check ', 'افحص ') + label(last.alternative.date, ar)}
                <ArrowRight size={15} />
              </button>
            )}
            <button
              className="ma-link"
              onClick={() => {
                expand(!expanded);
                if (expanded) follow();
              }}
            >
              {expanded ? l('Hide replies', 'إخفاء الردود') : l('See replies', 'عرض الردود')}
            </button>
            {sample && last.replies.some((x) => x.id === 's1' && x.reason) && !further && (
              <button
                className="ma-link"
                onClick={() => {
                  const q = l('Why can’t Alex fit it?', 'لماذا لا يتسع وقت أليكس؟');
                  append(q);
                  explain(last, q, 's1');
                  follow();
                }}
              >
                {l('Why not Alex?', 'لماذا ليس أليكس؟')}
              </button>
            )}
            <button
              className="ma-link"
              onClick={() =>
                make(
                  staffDocument(
                    v,
                    ar,
                    last.minutes,
                    days.indexOf(last.date),
                    { course: current.id },
                    current.id === 'physics' ? sample : undefined,
                  ),
                )
              }
            >
              <FilePenLine size={14} />
              {l('Draft Teams brief', 'مسودة تيمز')}
            </button>
          </div>
          {sample && current.id === 'physics' && sample.week.campus.work[0].recipients === null && (
            <button className="ma-link" onClick={() => sample.tryWork(last.minutes, days.indexOf(last.date))}>
              {l('Try this in Sam’s plan', 'تجربة الموعد في خطة سام')}
              <ArrowRight size={14} />
            </button>
          )}
        </article>
      )}
      {active && last && !pending && !failure && further && (
        <>
          {followUp && (
            <p className="ma-mine ms-question" dir="auto">
              {followUp}
            </p>
          )}
          <div className="ms-conversation ms-reason" role="status" key={followUp + further}>
            <p>{further}</p>
            {last.alternative && (
              <button
                className="ms-action"
                onClick={() => check(days.indexOf(last.alternative!.date), last.minutes)}
              >
                {l('Check ', 'افحص ') + label(last.alternative.date, ar)}
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
