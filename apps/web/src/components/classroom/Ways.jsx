import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowDown, Check, ChevronDown, Undo2 } from 'lucide-react';
import { useApp } from './ui';
import { Motion } from './Pages';
import './ways.css';

const stories = [
  [
    'bot',
    'student',
    '“We’re going out for dinner.”',
    'Tell Murshid once. It protects dinner, moves the work that clashes and checks your deadlines again. All you have to do is show up.',
    'Move my homework',
    '«سنخرج للعشاء اليوم».',
    'أخبر مرشد مرة واحدة. يحجز وقت العشاء ويعيد ترتيب واجباتك ويراجع مواعيد التسليم.',
    'انقل واجبي',
  ],
  [
    'bag',
    'teacher',
    'It starts in Teams.',
    'Teachers publish where they already work. At connected schools, Murshid pulls in assignments and due dates. Students open Teams to submit.',
    'Pull from Teams',
    'البداية من تيمز.',
    'يجلب مرشد الواجبات والمواعيد من تيمز. ينشر المعلّم ويسلّم الطالب في تيمز.',
    'اجلب من تيمز',
  ],
  [
    'study',
    'student',
    'A long task gets a short first step.',
    'Murshid looks at what’s due first and divides the work into sessions of a length you choose. You can see where to start and when to stop.',
    'Split 60 minutes',
    'بداية سهلة للمهمة الطويلة.',
    'يرتّب مرشد الأولويات ويقسّم العمل إلى جلسات تناسبك.',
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
    'See who needs a hand.',
    'Supervisors connect teachers to classes, check progress and follow up when a student shares that the load feels heavy.',
    'Check progress',
    'اعرف من يحتاج للدعم.',
    'يربط المشرف المعلمين بالصفوف ويتابع التقدّم وطلبات المساعدة دون كشف الحياة الخاصة.',
    'تابع التقدّم',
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
    'scope',
    'student',
    '“I want to speak up more.”',
    'Murshid looks for ways to practise, from a school debate to Model UN. Save a match and it’ll remind you before applications close. After you take part, keep the experience for your CV.',
    'Find a match',
    '«أريد أن أتحدّث بثقة أكبر.»',
    'يبحث مرشد عن فرص للتدرّب، من مناظرة المدرسة إلى نموذج الأمم المتحدة. احفظ فرصة ليذكّرك بموعد التقديم، ثم وثّق مشاركتك في سيرتك الذاتية.',
    'ابحث عن فرصة',
  ],
  [
    'notes',
    'teacher',
    'Different teams, different dates.',
    'Pick a class, make a smaller room or check one student. Compare the load from other subjects before preparing a brief for Teams.',
    'Check a team',
    'لكل فريق موعد يناسبه.',
    'اختر صفًا أو مجموعة أو طالبًا وقارن عبء المواد قبل إعداد التكليف لتيمز.',
    'تحقق من الفريق',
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
function Play({ i, active, role, onTry }) {
  const { l } = useApp();
  const options = [
    [l('My class', 'صفّي'), l('My week', 'أسبوعي'), l('My hobbies', 'هواياتي')],
    ['Teams', l('Assignment', 'واجب'), l('My plan', 'خطتي')],
    ['45 min', '60 min', '15 min'],
    [l('Tight', 'مزدحم'), l('Due date', 'التسليم'), l('More time', 'وقت إضافي')],
    [l('Prepare', 'استعد'), l('Exam day', 'الاختبار'), l('Ready', 'جاهز')],
    [l('Homework', 'الواجب'), l('After school', 'بعد المدرسة'), l('Practice', 'التدريب')],
    [l('Materials', 'المواد'), l('Next task', 'المهمة'), l('Study spot', 'المكان')],
    [l('Class', 'الصف'), l('Room', 'مجموعة'), l('Date', 'الموعد')],
    [l('Deadlines', 'المواعيد'), l('Calendar', 'التقويم'), l('Sessions', 'الجلسات')],
    [l('Week', 'الأسبوع'), l('Plan', 'الخطة'), 'PDF'],
  ][i];
  const scenes = {
    0: [[l('History · 18:00','التاريخ · 18:00'),l('Dinner · 18:00','العشاء · 18:00')],[l('History · 17:00','التاريخ · 17:00'),l('Dinner · 18:00','العشاء · 18:00')]],
    2: [
      [l('One hour', 'ساعة واحدة'), '60 min'],
      ['45 min', l('5 min break', 'استراحة ٥ د'), '15 min'],
    ],
    4: [[l('Support requested', 'طلب مساعدة')], [l('Progress checked', 'تمت المتابعة')]],
    5: [
      [l('Homework', 'واجب') + ' · 16:00', l('Practice', 'تدريب') + ' · 17:00'],
      [l('Practice', 'تدريب') + ' · 16:00', l('Homework', 'واجب') + ' · 17:00'],
    ],
    6: [
      [l('My goal', 'هدفي'), l('Public speaking', 'الخطابة')],
      [l('Model UN', 'نموذج الأمم المتحدة'), l('Speak as a delegate', 'تحدّث كمندوب')],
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
    l('Reviewed', 'تمت المراجعة'),
    l('No clash', 'دون تعارض'),
    l('A match for your goal', 'فرصة لهدفك'),
    l('Team selected', 'اختيار الفريق'),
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
      {active || !onTry ? (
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
      ) : (
        <button type="button" className="wayCaption" onClick={onTry}>
          {l('Try it', 'جرّب')} <ArrowDown size={14} />
        </button>
      )}
      {i === 6 && active && (
        <a className="wayGo" href="/demo/student?tab=explore">
          {l('Explore opportunities', 'استكشف الفرص')} <ArrowRight size={17} />
        </a>
      )}
      {i === 0 || i === 9 ? (
        <a className="wayGo" href={'/demo?view=self&role=' + role}>
          {i === 0 ? l('Try it yourself', 'جرّب بنفسك') : l('Open my plan', 'افتح الخطة')}
          <ArrowRight size={17} />
        </a>
      ) : null}
    </div>
  );
}
function Way({ i, story, n })  {
  const { l } = useApp(),
    [active, change] = useState(false);
  const [obj, role, heading, copy, button, ar, arCopy, arButton] = story;
  return (
    <article className="way" id={'way-' + (i + 1)} data-part={i}>
      <div className="wayCount">{String((n ?? i) + 1).padStart(2, '0')}</div>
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
        {i !== 9 && (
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
      <Play i={i} active={active} role={role} onTry={i === 9 ? undefined : () => change(true)} />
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
        for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add('appeared');
      },
      { rootMargin: '-22% 0px -36% 0px' },
    );
    // the counter follows the story that crosses the middle of the screen
    const middle = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) select(Number(entry.target.dataset.part));
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    parts.forEach((el) => {
      watch.observe(el);
      middle.observe(el);
    });
    return () => {
      watch.disconnect();
      middle.disconnect();
    };
  }, []);
  return (
    <section ref={box} id="how" className={'ways' + (school ? ' schoolWays' : '')}>
      {!school && (
        <div className="waysHeading">
          <h2>
            {l('10 ways Murshid', '١٠ طرق يعيد بها مرشد')}
            <br />
            {l('gives students time back.', 'للطلاب وقتهم.')}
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
                <a href={'#way-' + (i + 1)} onClick={() => show(false)} key={i} aria-current={i === index ? 'true' : undefined}>
                  {String(i + 1).padStart(2, '0')} · {l(story[2], story[5])}
                </a>
              ))}
            </nav>
          )}
        </div>
      )}
      {list.map(({ story, i }, n) => (
        <Way i={i} n={school ? n : i} key={i} story={story} />
      ))}
    </section>
  );
}
