import { useMemo, useState } from 'react';
import { hostedAI } from '@/components/judges/cloud';
import { range } from '../../plan';
import type { Role } from '../../Presence';
import { ClayButton } from '../controls';
import { ArrowRight, ChevronDown, Play } from '../glyphs';
import { ClayIcon, type ClayIconName } from '../icons';
import campus from '../../../../../apps/web/public/classroom/campus.webp';
import { SchoolScene } from './SchoolScene';
import { WelcomeBar, type WelcomeProps } from './WelcomeBar';
import { tourPlan } from './sample';
import './welcome.css';

export function Landing(props: WelcomeProps & { tour: () => void }) {
  const { ar, l, light, chat, tour, home, signup, signedIn, login } = props;
  const [dinner, move] = useState(false);
  const [role, select] = useState<Role>('teacher');
  const plan = useMemo(tourPlan, []);
  const slot = (dinner ? plan.later : plan.report).primary;
  const roles: [Role, ClayIconName, string, string][] = [
    [
      'student',
      'study',
      l('Student', 'طالب'),
      l(
        'Ask me to find time for a report, move a study session or chart your free evenings. You decide which changes to save.',
        'اطلب مني إيجاد وقت للتقرير أو تعديل جلسة دراسية أو رسم مخطط لأمسياتك. أنت تختار التعديلات التي ستحفظها.',
      ),
    ],
    [
      'teacher',
      'school',
      l('Teacher', 'معلمة'),
      l(
        'Compare two deadlines using the estimates students choose to share. I’ll draft a Teams assignment for you to review.',
        'قارني بين موعدين للتسليم حسب التقديرات التي اختار الطلاب مشاركتها. سأعدّ لكِ مسودة واجب على تيمز لمراجعتها.',
      ),
    ],
    [
      'admin',
      'connectors',
      l('Admin', 'مشرفة'),
      l(
        'Choose which school tools each student can use. Access to a school calendar keeps personal plans and chats private.',
        'حدّدي الأدوات المدرسية المتاحة لكل طالب. تبقى الخطط الشخصية والمحادثات خاصة عند تفعيل تقويم المدرسة.',
      ),
    ],
  ];
  const chosen = roles.find(([id]) => id === role)!;
  const questions = [
    [
      l('Do I need a school account?', 'هل أحتاج إلى حساب مدرسي؟'),
      l(
        'No. The demo comes with a fictional class in Dubai, sample assignments and a week starting on Monday, 28 December. You can try all three roles without signing in.',
        'لا. تعرض التجربة صفًا افتراضيًا في دبي وواجبات تجريبية وأسبوعًا يبدأ يوم الاثنين 28 ديسمبر. يمكنك تجربة الأدوار الثلاثة دون تسجيل الدخول.',
      ),
    ],
    [
      l('Can I ask my own questions?', 'هل يمكنني طرح أسئلتي الخاصة؟'),
      hostedAI
        ? l(
            'Yes. Choose the demo, then “Try it as Sam”. Type in English or Arabic. Chat can send your words, relevant previous wording and limited schedule facts to OpenAI. For voice typing, choose the microphone and tap the checkmark to send your audio to OpenAI for transcription. You can edit the text before sending. Use fictional details only. The guided tour runs locally.',
            'نعم. اختر التجربة ثم «جرّب بدور سام» واكتب بالعربية أو الإنجليزية. قد تُرسل رسائلك وسياق سابق وبيانات محدودة من الجدول إلى OpenAI. للإملاء اضغط علامة الصح لإرسال الصوت إلى OpenAI ثم راجع النص. استخدم تفاصيل تجريبية فقط. تعمل الجولة محليًا.',
          )
        : l(
            'This offline copy can answer a limited set of planning requests in English or Arabic. All examples work on your device.',
            'تدعم النسخة المحلية عددًا محدودًا من طلبات التخطيط باللغتين العربية والإنجليزية. تعمل كل الأمثلة على جهازك.',
          ),
    ],
    [
      l('What can a teacher see?', 'ماذا يمكن للمعلم أن يرى؟'),
      l(
        'Students choose whether to share a workload estimate. Teachers can use those estimates to compare deadlines. A request for a check-in is a separate choice. Personal events and chat messages stay out of the teacher view.',
        'يختار الطلاب مشاركة تقدير للعبء الدراسي. يمكن للمعلم مقارنة مواعيد التسليم بهذه التقديرات. طلب المتابعة خيار منفصل. لا تظهر الأحداث الخاصة أو رسائل المحادثة في شاشة المعلم.',
      ),
    ],
    [
      l('Will this change my calendar?', 'هل ستتغير مواعيد تقويمي؟'),
      l(
        'Only a sample calendar changes, after you approve. The tour has its own practice week. Refresh the page or choose Start over to reset the demo. Your personal account is separate.',
        'تُطبَّق التعديلات على تقويم تجريبي فقط بعد موافقتك. للجولة أسبوع مستقل. اختر «البدء من جديد» أو حدّث الصفحة لإعادة التجربة. حسابك الشخصي منفصل.',
      ),
    ],
  ];
  return (
    <main className="clay-app murshid-home" data-theme={light ? 'light' : 'dark'} dir={ar ? 'rtl' : 'ltr'}>
      <section className="welcome-hero">
        <WelcomeBar {...props} />
        <div className="welcome-copy">
          <h1>
            {l('Schoolwork that fits', 'دراستك على')} <em>{l('your life.', 'وقتك.')}</em>
          </h1>
          <p>
            {signup
              ? l(
                  'I’m Murshid, your AI study planner. Try a day in Sam’s class or plan your own week.',
                  'أنا مرشد، مساعدك الدراسي الذكي. جرّب يومًا في صف سام أو خطّط لأسبوعك.',
                )
              : l(
                  'I’m Murshid. Explore Sam’s week with me, even without an internet connection.',
                  'أنا مرشد. استكشف أسبوع سام معي حتى دون اتصال بالإنترنت.',
                )}
          </p>
          <div className="welcome-ctas">
            <ClayButton onClick={tour} icon={<Play size={19} tone="graphite" />}>
              {l('Explore the demo', 'استكشف التجربة')}
            </ClayButton>
            <button className="welcome-text-link" onClick={signedIn ? login : (signup ?? (() => chat()))}>
              {signup
                ? signedIn
                  ? l('My planner', 'مخططي')
                  : l('Create account', 'إنشاء حساب')
                : l('Try it yourself', 'جرّبه بنفسك')}{' '}
              <ArrowRight size={19} className="next" />
            </button>
          </div>
        </div>
        <SchoolScene l={l} light={light} tour={tour} />
      </section>

      <section id="how" className="welcome-chapter welcome-how">
        <div className="welcome-explain">
          <span>{l('How it works', 'كيف يعمل')}</span>
          <h2>
            {l('Dinner’s at six.', 'العشاء في السادسة.')}
            <br />
            {l('Physics can wait.', 'الفيزياء بعد العشاء.')}
          </h2>
          <p>
            {l(
              'Sam has a lab report due Wednesday. Try adding a family dinner and watch me find a new slot, with breaks built in.',
              'على سام تسليم تقرير المختبر يوم الأربعاء. جرّب إضافة عشاء عائلي وشاهدني أجد موعدًا جديدًا يشمل فترات راحة.',
            )}
          </p>
          <button className="welcome-text-link" onClick={tour}>
            {l('Walk through Sam’s week', 'تجوّل في أسبوع سام')} <ArrowRight className="next" size={19} />
          </button>
        </div>
        <div className="welcome-example">
          <div className="welcome-week">
            <div className="welcome-week-title">
              <ClayIcon name="calendar" size={41} />
              {l('Monday, 28 December', 'الاثنين، 28 ديسمبر')}
            </div>
            <div className="welcome-event" data-dinner={dinner}>
              <ClayIcon name={dinner ? 'team' : 'physics'} size={42} />
              <div aria-live="polite">
                <strong>
                  {dinner
                    ? l('Family dinner', 'عشاء عائلي')
                    : l('Physics lab report', 'تقرير مختبر الفيزياء')}
                </strong>
                <bdi>{dinner ? range(1080, 1140, ar) : range(slot.start, slot.end, ar)}</bdi>
              </div>
            </div>
            {dinner && (
              <div className="welcome-event">
                <ClayIcon name="physics" size={42} />
                <div>
                  <strong>{l('Physics lab report', 'تقرير مختبر الفيزياء')}</strong>
                  <bdi>{range(slot.start, slot.end, ar)}</bdi>
                </div>
              </div>
            )}
            <ClayButton
              tone="secondary"
              onClick={() => move(!dinner)}
              icon={<ClayIcon name={dinner ? 'routine' : 'team'} size={26} />}
            >
              {dinner ? l('Undo dinner', 'إلغاء العشاء') : l('Add family dinner', 'أضف عشاءً عائليًا')}
            </ClayButton>
          </div>
          <span className="visually-hidden" role="status">
            {l('Physics lab report', 'تقرير مختبر الفيزياء')} {range(slot.start, slot.end, ar)}
          </span>
        </div>
      </section>

      <section className="welcome-campus-wrap" id="school">
        <div className="welcome-chapter welcome-campus">
          <div className="welcome-campus-art">
            <img loading="lazy" src={campus} alt="" />
          </div>
          <div className="welcome-explain">
            <span>{l('For schools', 'للمدارس')}</span>
            <h2>{l('One class, three views.', 'صف واحد، ثلاث تجارب.')}</h2>
            <div className="welcome-roles" role="group" aria-label={l('Explore a role', 'استكشف دورًا')}>
              {roles.map(([id, icon, title]) => (
                <button key={id} aria-pressed={role === id} onClick={() => select(id)}>
                  <ClayIcon name={icon} size={26} />
                  {title}
                </button>
              ))}
            </div>
            <p aria-live="polite">{chosen[3]}</p>
            <button className="welcome-text-link" onClick={() => chat(role)}>
              {l('Open ' + chosen[2].toLowerCase() + ' view', 'افتح واجهة ' + chosen[2])}{' '}
              <ArrowRight size={19} className="next" />
            </button>
          </div>
        </div>
      </section>
      <section id="faq" className="welcome-chapter welcome-faq">
        <div className="welcome-explain">
          <h2>{l('Good to know.', 'أسئلة شائعة.')}</h2>
          <button className="welcome-text-link" onClick={tour}>
            <Play size={17} />
            {l('Take a guided tour', 'ابدأ جولة مع مرشد')}
          </button>
        </div>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>
                {question}
                <ChevronDown size={19} />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="welcome-foot">
        <button className="welcome-name" onClick={home}>
          <ClayIcon name="chat" size={36} />
          {l('Murshid', 'مرشد')}
        </button>
        <span>{l('Demo · No sign-in needed', 'التجربة · دون تسجيل دخول')}</span>
        <button className="welcome-text-link" onClick={() => chat()}>
          {l('Meet the class', 'تعرّف إلى الصف')}
          <ArrowRight size={18} className="next" />
        </button>
      </footer>
    </main>
  );
}
