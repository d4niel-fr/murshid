'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  LockKeyhole,
  RotateCcw,
  CalendarClock,
  FileText,
  GraduationCap,
  Trophy,
} from 'lucide-react';
import { clock, plusDay } from '@murshid/core/compass';
import { useApp } from './ui';
import { Companion } from '../agent/Companion';
import { sampleCheck } from '../agent/class-check';
import {
  addReport,
  commitSample,
  editedWeek,
  openWeek,
  propose,
  student,
  teacherView,
  update,
  tryChange,
} from '../judges/week';
import './preview.css';

// The example runs the same planners as the full demo, on a separate fictional week.
export default function DayPreview() {
  const { a, l } = useApp();
  const [role, select] = useState('student');
  const [week, setWeek] = useState(() => addReport(openWeek(), 90));
  const [day, pick] = useState(1);
  const [check, answer] = useState();
  const [failed, fail] = useState(false);
  const [moving, respond] = useState(false);
  const sam = student(week);
  const shifted = week.undo.length > 0;
  const plan = useMemo(() => editedWeek(week), [week]);
  const email = sam.access.email;
  const teacher = role === 'teacher';
  const admin = role === 'admin';
  const roles = [
    {
      id: 'student',
      title: l('Make time for dinner', 'احجز وقتًا للعشاء'),
      note: l(
        'Sam’s report is due Wednesday. Move dinner to six and watch his study sessions shift.',
        'تقرير سام مطلوب الأربعاء. انقل العشاء إلى السادسة وشاهد تغيّر أوقات الدراسة.',
      ),
    },
    {
      id: 'teacher',
      title: l('Check a deadline', 'تحقّق من موعد التسليم'),
      note: l(
        'Ms Ali has two hours of work in mind. Compare dates without opening a single student calendar.',
        'تفكّر المعلّمة علي في مهمة مدتها ساعتان. قارن المواعيد دون فتح أي تقويم خاص.',
      ),
    },
    {
      id: 'admin',
      title: l('Choose school sources', 'اختر مصادر المدرسة'),
      note: l(
        'Allow Sam to bring in a school email. He chooses the notice and reviews the task before saving it.',
        'اسمح لسام بإضافة إشعار بريدي. يختار الرسالة ويراجع المهمة قبل حفظها.',
      ),
    },
  ];
  const link = (next, where = '') => '/judges?role=' + next + (a ? '&lang=ar' : '') + where;
  useEffect(() => {
    if (!teacher) return;
    const ctrl = new AbortController();
    const staff = teacherView(week);
    answer(undefined);
    fail(false);
    sampleCheck(
      week.campus,
      staff.actor,
      staff.now,
    )(
      { course: staff.courses[0].id, minutes: 120, date: plusDay(staff.now.day, day) },
      { signal: ctrl.signal, onReply: () => {} },
    )
      .then(({ result }) => {
        if (!ctrl.signal.aborted) answer(result);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [teacher, week, day]);
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => respond(false), 1000);
    return () => clearTimeout(timer);
  }, [moving]);
  function move() {
    const edit = propose(week, 'Family dinner tonight from 6 to 7 pm', false).edit;
    const next = shifted ? update(week, 'undo') : edit && tryChange(week, edit);
    if (!next) return;
    setWeek(next);
    respond(true);
  }
  function toggle() {
    const next = commitSample(week, 'admin', {
      kind: 'connector',
      connector: 'email',
      student: 's0',
      before: email,
      enabled: !email,
    });
    if (next) {
      setWeek(next);
      respond(true);
    }
  }
  return (
    <section className="day-preview" id="how">
      <div className="dp-inner">
        <div className="dp-copy">
          <h2>
            {l('A school day,', 'يوم دراسي،')}
            <br />
            {l('from three sides.', 'من ثلاث زوايا.')}
          </h2>
          <div className="dp-index">
            {roles.map((item, i) => (
              <button
                key={item.id}
                onClick={() => {
                  select(item.id);
                  respond(true);
                }}
                aria-pressed={role === item.id}
                aria-controls="day-demo"
              >
                <span dir="ltr">{'0' + (i + 1)}</span>
                <span>
                  <b>{item.title}</b>
                  {role === item.id && <small>{item.note}</small>}
                </span>
                <ArrowRight size={20} />
              </button>
            ))}
          </div>
        </div>
        <div className="dp-demo" id="day-demo">
          <div className="dp-head">
            <Companion
              size={42}
              mood={teacher && !check && !failed ? 'checking' : moving ? 'happy' : 'idle'}
            />
            <b>{l('Murshid', 'مرشد')}</b>
            <span>
              {teacher
                ? l('Teacher', 'المعلّم')
                : admin
                  ? l('School admin', 'المشرف')
                  : l('Student', 'الطالب')}
            </span>
          </div>
          <div className="dp-body" key={role} aria-live="polite">
            {teacher ? (
              <>
                <div className="dp-note">{l('10B · Physics', 'الصف 10B · الفيزياء')}</div>
                <p className="dp-me">
                  {day === 1
                    ? l('Can we fit two hours by Tuesday?', 'هل يتّسع الوقت لساعتين بحلول الثلاثاء؟')
                    : l('What about Thursday?', 'ماذا عن الخميس؟')}
                </p>
                <div className="dp-reply">
                  {check ? (
                    <>
                      <div className="dp-dots" key={check.date} aria-hidden="true">
                        {check.replies.map((r, i) => (
                          <i
                            key={r.id}
                            style={{ animationDelay: i * 60 + 'ms' }}
                            data-fit={r.score === 100}
                            data-private={r.score === null}
                          />
                        ))}
                      </div>
                      <p>
                        {l(
                          check.fits +
                            ' of ' +
                            check.total +
                            ' have time. ' +
                            check.unknown +
                            ' kept their estimates private.',
                          check.fits +
                            ' من ' +
                            check.total +
                            ' لديهم وقت. احتفظ ' +
                            check.unknown +
                            ' بتقديراتهم لأنفسهم.',
                        )}
                      </p>
                      <button
                        onClick={() => {
                          pick(day === 1 ? 3 : 1);
                          respond(true);
                        }}
                      >
                        {day === 1 ? l('Check Thursday', 'افحص الخميس') : l('Check Tuesday', 'افحص الثلاثاء')}
                        <ArrowRight size={16} />
                      </button>
                    </>
                  ) : failed ? (
                    l('Open the full demo to try again.', 'افتح العرض الكامل وحاول مجدّدًا.')
                  ) : (
                    l('Checking eight plans…', 'أراجع ثماني خطط…')
                  )}
                </div>
              </>
            ) : admin ? (
              <>
                <div className="dp-note">{l('School sources · Sam', 'مصادر المدرسة · سام')}</div>
                <div className="dp-reply">
                  {['teams', 'calendar', 'email'].map((key, i) => (
                    <div className="dp-row" key={key}>
                      <span>
                        {
                          [
                            l('Microsoft Teams', 'مايكروسوفت تيمز'),
                            l('School calendar', 'تقويم المدرسة'),
                            l('School email', 'البريد المدرسي'),
                          ][i]
                        }
                      </span>
                      {sam.access[key] ? (
                        <span>
                          <Check size={15} />
                          {l('Allowed', 'متاح')}
                        </span>
                      ) : (
                        l('Off', 'مغلق')
                      )}
                    </div>
                  ))}
                  <button onClick={toggle}>
                    {email
                      ? l('Turn off school email', 'أوقف البريد المدرسي')
                      : l('Allow school email', 'اسمح بالبريد المدرسي')}
                    <ArrowRight size={16} />
                  </button>
                </div>
                <div className="dp-note">
                  <LockKeyhole size={14} />
                  {l('Sam controls calendar sharing.', 'سام يقرّر ما يشاركه من تقويمه.')}
                </div>
              </>
            ) : (
              <>
                <div className="dp-note">{l('Monday, 3:00 pm', 'الإثنين ٣ مساءً')}</div>
                {shifted && (
                  <p className="dp-me">{l('We’re having dinner at six.', 'سنتناول العشاء في السادسة.')}</p>
                )}
                <div className="dp-reply">
                  <p>
                    {shifted
                      ? l(
                          'Dinner is protected. Physics starts at seven.',
                          'حجزت وقت العشاء. تبدأ الفيزياء في السابعة.',
                        )
                      : l(
                          'Sam, your physics report is due Wednesday at 9 am. I found three openings tonight.',
                          'سام، موعد تقرير الفيزياء الأربعاء ٩ صباحًا. وجدت ثلاث جلسات الليلة.',
                        )}
                  </p>
                  <div className="dp-slots" dir="ltr" key={plan.blocks[0]?.at}>
                    {plan.blocks.map((block, i) => (
                      <span key={block.at} style={{ animationDelay: 75 * i + 'ms' }}>
                        {clock(block.at)}–{clock(block.end)}
                      </span>
                    ))}
                  </div>
                  <button onClick={move}>
                    {shifted ? l('Undo change', 'تراجع') : l('Add dinner at six', 'أضف العشاء في السادسة')}
                    {shifted ? <RotateCcw size={15} /> : <CalendarClock size={16} />}
                  </button>
                </div>
              </>
            )}
          </div>
          <a className="dp-link" href={link(role)}>
            {teacher
              ? l('Open the teacher chat', 'افتح محادثة المعلم')
              : admin
                ? l('Try admin controls', 'جرّب أدوات المشرف')
                : l('Try Sam’s week', 'جرّب أسبوع سام')}
            <ArrowRight size={19} />
          </a>
        </div>
      </div>
      <div className="dp-more">
        <h2>{l('What comes after school?', 'ماذا بعد المدرسة؟')}</h2>
        <div>
          {[
            [
              'college',
              GraduationCap,
              l('Compare UAE degrees', 'قارن البرامج الجامعية'),
              l('Shortlist programmes with links to the university.', 'جهّز قائمة برامج بروابط الجامعات.'),
            ],
            [
              'opportunities',
              Trophy,
              l('Find competitions', 'ابحث عن مسابقات'),
              l(
                'Check deadlines and eligibility before you apply.',
                'تحقّق من تاريخ الإغلاق والأهلية قبل التقديم.',
              ),
            ],
            [
              'create',
              FileText,
              l('Build a first CV', 'أنشئ سيرتك الأولى'),
              l(
                'Turn your own experience into an editable Word file.',
                'حوّل خبراتك إلى ملف وورد قابل للتعديل.',
              ),
            ],
          ].map(([id, Icon, title, note]) => (
            <a key={id} href={link('student', '&open=' + id)}>
              <Icon size={24} />
              <span>
                <b>{title}</b>
                <small>{note}</small>
              </span>
              <ArrowRight size={20} />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
