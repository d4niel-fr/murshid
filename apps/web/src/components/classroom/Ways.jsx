import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowDown, Check, ChevronDown, Undo2 } from 'lucide-react';
import { useApp } from './ui';
import { Motion } from './Pages';
import './ways.css';

const stories = [
  [
    'bot',
    'student',
    'Your week starts with you.',
    'Tell Murshid your class, subjects and favourite things to do after school. It finds time for homework around the parts of your day you want to keep.',
    'Meet Murshid',
    'يبدأ الأسبوع بك.',
    'أخبر مرشد عن صفّك وموادك وهواياتك ليرتّب الواجبات حول ما تحب.',
    'تعرّف على مرشد',
  ],
  [
    'bag',
    'teacher',
    'One post reaches both sides.',
    'A teacher adds the assignment, the time it needs and the material link. Students see it in their plan without copying anything across.',
    'Send it across',
    'واجب واحد يصل للجميع.',
    'يضيف المعلم الواجب ومدته ورابط المادة، ويظهر في خطة الطالب دون نسخ.',
    'أرسل الواجب',
  ],
  [
    'study',
    'student',
    'A long task gets a short first step.',
    'Murshid looks at what’s due first and divides the work into sessions of up to 45 minutes. You can see where to start and when to stop.',
    'Split 60 minutes',
    'بداية سهلة للمهمة الطويلة.',
    'يرتّب مرشد الأولويات ويقسّم العمل إلى جلسات لا تتجاوز ٤٥ دقيقة.',
    'قسّم ٦٠ دقيقة',
  ],
  [
    'balance',
    'teacher',
    'Check the date before you set it.',
    'Teachers can compare due dates against available time. They see whether the work fits. A student’s private calendar stays private.',
    'Compare dates',
    'تحقق قبل تحديد الموعد.',
    'يقارن المعلم موعد التسليم بالوقت المتاح دون الاطلاع على تقويم الطالب.',
    'قارن المواعيد',
  ],
  [
    'dates',
    'admin',
    'Make room for exams early.',
    'When the school adds an exam, Murshid schedules preparation before exam day. If the work won’t fit, students can spot the problem early.',
    'Add prep time',
    'استعد قبل الاختبار.',
    'عند إضافة اختبار يرتب مرشد وقت الاستعداد وينبّهك إن لم يكف الوقت.',
    'أضف وقتًا للاستعداد',
  ],
  [
    'run',
    'student',
    'Practice still makes the cut.',
    'Save a regular activity and the days it happens. If practice moves, change the time once. Murshid finds another opening for homework.',
    'Move practice',
    'وقت الهواية محفوظ.',
    'أضف تدريبك الأسبوعي وعندما يتغير موعده ينتقل الواجب إلى وقت آخر.',
    'انقل التدريب',
  ],
  [
    'pin',
    'student',
    'Know where to pick up.',
    'Keep your preferred study spot and the teacher’s material link beside the task. When it’s time to start, there’s no hunt through messages.',
    'Put them together',
    'كل شيء بجوار المهمة.',
    'اجمع مكان الدراسة ورابط المادة بجانب المهمة لتبدأ دون البحث في الرسائل.',
    'اجمع التفاصيل',
  ],
  [
    'notes',
    'teacher',
    'Keep the conversation with the work.',
    'A student hands in a link or a written response. The teacher returns feedback in the same place. Everyone knows what changed.',
    'Return feedback',
    'الملاحظات بجوار العمل.',
    'يسلّم الطالب إجابته أو رابطها ويعيد المعلم ملاحظاته في المكان نفسه.',
    'أعد الملاحظات',
  ],
  [
    'bell',
    'student',
    'One less calendar to check.',
    'Export your deadlines and planned sessions to the calendar you already use. You choose when to import them and which alerts to set.',
    'Pack my calendar',
    'تقويم واحد يكفي.',
    'انقل المواعيد والجلسات إلى تقويمك المعتاد واضبط التنبيهات كما تفضّل.',
    'جهّز التقويم',
  ],
  [
    'print',
    'student',
    'Take the plan off-screen.',
    'Save a PDF with the schedule, material links and deadlines. Print it for the fridge, put it in your bag or close the laptop and call it a day.',
    'Make a PDF',
    'خُذ الخطة معك.',
    'احفظ الجلسات والروابط والمواعيد في ملف PDF جاهز للطباعة.',
    'أنشئ ملف PDF',
  ],
];
function Play({ i, active, role }) {
  const { l } = useApp();
  const options = [
    [l('My class', 'صفّي'), l('My week', 'أسبوعي'), l('My hobbies', 'هواياتي')],
    [l('Teacher', 'المعلّم'), l('Assignment', 'واجب'), l('Student', 'الطالب')],
    ['45 min', '60 min', '15 min'],
    [l('Tight', 'مزدحم'), l('Due date', 'التسليم'), l('More time', 'وقت إضافي')],
    [l('Prepare', 'استعد'), l('Exam day', 'الاختبار'), l('Ready', 'جاهز')],
    [l('Homework', 'الواجب'), l('After school', 'بعد المدرسة'), l('Practice', 'التدريب')],
    [l('Materials', 'المواد'), l('Next task', 'المهمة'), l('Study spot', 'المكان')],
    [l('Hand in', 'تسليم'), l('Teacher', 'المعلّم'), l('Feedback', 'الملاحظات')],
    [l('Deadlines', 'المواعيد'), l('Calendar', 'التقويم'), l('Sessions', 'الجلسات')],
    [l('Week', 'الأسبوع'), l('Plan', 'الخطة'), 'PDF'],
  ][i];
  const scenes = {
    2: [
      [l('One hour', 'ساعة واحدة'), '60 min'],
      ['45 min', l('5 min break', 'استراحة ٥ د'), '15 min'],
    ],
    4: [[l('Exam day', 'يوم الاختبار')], [l('Prep time', 'وقت للمراجعة'), l('Exam day', 'يوم الاختبار')]],
    5: [
      [l('Homework', 'واجب') + ' · 16:00', l('Practice', 'تدريب') + ' · 17:00'],
      [l('Practice', 'تدريب') + ' · 16:00', l('Homework', 'واجب') + ' · 17:00'],
    ],
    8: [
      [l('Deadlines', 'المواعيد'), l('Sessions', 'الجلسات')],
      [l('Calendar file', 'ملف تقويم'), 'Murshid.ics'],
    ],
  };
  const result = [
    '',
    l('Added to the plan', 'تمت الإضافة'),
    l('Two sessions', 'جلستان'),
    l('A better fit', 'وقت أنسب'),
    l('Prep comes first', 'المراجعة أولًا'),
    l('No clash', 'دون تعارض'),
    l('All in one place', 'كل شيء معًا'),
    l('Sent back', 'تمت الإعادة'),
    l('Ready to import', 'جاهز للاستيراد'),
  ][i];
  return (
    <div className={'wayStage stage' + i + (active ? ' engaged' : '')}>
      <div aria-hidden="true" className="rings" />
      <div className="wayObject">
        <Motion name={stories[i][0]} />
      </div>
      {scenes[i] ? (
        <div className="waySchedule" aria-live="polite" key={String(active)}>
          {scenes[i][Number(active)].map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
      ) : (
        <>
          <div className="wayPaper" aria-hidden="true">
            <b>{options[1]}</b>
            {[0, 1, 2].map((n) => (
              <div key={n}>
                <i>{active && <Check size={14} />}</i>
                <span />
              </div>
            ))}
          </div>
          <span className="wayTag tagL">{options[0]}</span>
          <span className="wayTag tagR">{options[2]}</span>
        </>
      )}
      <span className="wayCaption" aria-live="polite">
        {active ? (
          <>
            <Check size={14} />
            {result}
          </>
        ) : (
          <>
            {l('Try it', 'جرّب')} <ArrowDown size={14} />
          </>
        )}
      </span>
      {i === 0 || i === 9 ? (
        <a className="wayGo" href={'/demo?view=self&role=' + role}>
          {i === 0 ? l('Start my interview', 'ابدأ المقابلة') : l('Open my plan', 'افتح الخطة')}
          <ArrowRight size={17} />
        </a>
      ) : null}
    </div>
  );
}
function Way({ i, story }) {
  const { l } = useApp(),
    [active, change] = useState(false);
  const [obj, role, heading, copy, button, ar, arCopy, arButton] = story;
  return (
    <article className="way" id={'way-' + (i + 1)} data-part={i}>
      <div className="wayCount">{String(i + 1).padStart(2, '0')}</div>
      <div className="wayCopy">
        <small>
          {role === 'teacher'
            ? l('For teachers', 'للمعلمين')
            : role === 'student'
              ? l('For students', 'للطلاب')
              : l('For schools', 'للمدارس')}
        </small>
        <h3>{l(heading, ar)}</h3>
        <p>{l(copy, arCopy)}</p>
        {i !== 0 && i !== 9 && (
          <button className="tryWay" aria-pressed={active} onClick={() => change(!active)}>
            {active ? (
              <>
                <Undo2 size={16} />
                {l('Reset', 'إعادة')}
              </>
            ) : (
              <>
                {l(button, arButton)}
                <ArrowRight size={17} />
              </>
            )}
          </button>
        )}
      </div>
      <Play i={i} active={active} role={role} />
    </article>
  );
}
export default function Ways({ school = false }) {
  const { l } = useApp(),
    box = useRef(),
    [index, select] = useState(0),
    [open, show] = useState(false);
  const list = stories
    .map((story, i) => ({ story, i }))
    .filter(({ story }) => !school || story[1] !== 'student');
  useEffect(() => {
    const parts = Array.from(box.current.querySelectorAll('article'));
    const watch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add('appeared');
            select(Number(entry.target.dataset.part));
          }
      },
      { rootMargin: '-22% 0px -36% 0px' },
    );
    parts.forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, []);
  return (
    <section ref={box} id="how" className={'ways' + (school ? ' schoolWays' : '')}>
      {!school && (
        <div className="waysHeading">
          <h2>
            {l('10 ways Murshid', '١٠ طرق يعيد بها مرشد')}
            <br />
            {l('gives kids time back.', 'للطلاب وقتهم.')}
          </h2>
          <button
            onClick={() => document.getElementById('way-1').scrollIntoView()}
            aria-label={l('See the first way', 'الطريقة الأولى')}
          >
            <ArrowDown />
          </button>
        </div>
      )}
      {!school && (
        <div
          className="jumpWay"
          onKeyDown={(e) => {
            if (e.key === 'Escape') show(false);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) show(false);
          }}
        >
          <button onClick={() => show(!open)} aria-expanded={open}>
            <span>{String(index + 1).padStart(2, '0')} / 10</span>
            {l('Jump to', 'انتقل إلى')}
            <ChevronDown size={17} />
          </button>
          {open && (
            <nav>
              {list.map(({ story, i }) => (
                <a href={'#way-' + (i + 1)} onClick={() => show(false)} key={i}>
                  {String(i + 1).padStart(2, '0')} · {l(story[2], story[5])}
                </a>
              ))}
            </nav>
          )}
        </div>
      )}
      {list.map(({ story, i }) => (
        <Way i={i} key={i} story={story} />
      ))}
    </section>
  );
}
