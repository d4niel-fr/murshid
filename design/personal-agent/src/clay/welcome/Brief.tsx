import { useMemo } from 'react';
import { hostedAI } from '@/components/judges/cloud';
import { openWeek } from '@/components/judges/week';
import type { Role } from '../../Presence';
import { ClayIcon } from '../icons';
import { ClayButton } from '../controls';
import { ArrowRight, Play } from '../glyphs';
import { Mascot } from '../Mascot';
import { WelcomeBar, type WelcomeProps } from './WelcomeBar';
import './brief.css';

const arabic: Record<string, string> = {
  Sam: 'سام',
  Alex: 'أليكس',
  Zara: 'زارا',
  Omar: 'عمر',
  Tariq: 'طارق',
  Noor: 'نور',
  Jamal: 'جمال',
  Sana: 'سناء',
};

export function Brief(props: WelcomeProps & { tour: () => void; seat: Role }) {
  const { ar, l, light, variant, tour, chat, seat } = props;
  const { campus } = useMemo(openWeek, []);
  const course = campus.courses.find((c) => c.id === 'physics')!;
  const members = campus.students.filter((s) => course.members.includes(s.id));
  const teacher = campus.teachers.find((t) => t.id === course.teacher)!;
  const assignment = campus.work.find((t) => t.course === course.id)!;
  const go =
    seat === 'student'
      ? l('Try it as Sam', 'جرّب بدور سام')
      : seat === 'teacher'
        ? l('Try it as Ms Ali', 'جرّب بدور الأستاذة علي')
        : l('Try it as Ms Khan', 'جرّب بدور الأستاذة خان');
  return (
    <main
      className="clay-app murshid-tour demo-brief"
      data-theme={light ? 'light' : 'dark'}
      dir={ar ? 'rtl' : 'ltr'}
    >
      <WelcomeBar {...props} touring compact />
      <div className="brief-wrap">
        <section className="brief-text">
          <div className="brief-label">
            <Mascot size={82} variant={variant} />
            {l('Fictional class · Dubai, 28 Dec', 'صف افتراضي · دبي، ٢٨ ديسمبر')}
          </div>
          <h1>{l('Meet Sam’s class.', 'تعرّف إلى صف سام.')}</h1>
          <p>
            {l(
              'Sam’s report is due Wednesday. Dinner clashes with his study plan. Watch me move his work on a sample calendar, then see how Ms Ali compares two deadlines without seeing his private plans.',
              'على سام تسليم تقرير الفيزياء يوم الأربعاء، لكن العشاء يتعارض مع خطته. شاهد كيف أعدّل وقت الدراسة في تقويم تجريبي وكيف تقارن الأستاذة علي بين موعدين للتسليم دون الاطلاع على تفاصيل سام الخاصة.',
            )}
          </p>
          <p>
            {l(
              'Ms Khan, the school admin, controls access to school tools. After the tour, try any role yourself.',
              'تدير المشرفة، الأستاذة خان، الوصول إلى أدوات المدرسة. بعد الجولة، جرّب أي دور بنفسك.',
            )}
          </p>
        </section>
        <section aria-label={l('Class register', 'سجل الصف')} className="class-register">
          <div className="register-h">
            <ClayIcon name="physics" size={73} />
            <div>
              <h2>{l(course.name, 'الفيزياء · الصف 10B')}</h2>
              <span>{l(teacher.name + ' · ' + members.length + ' students', 'الأستاذة علي · ٨ طلاب')}</span>
            </div>
          </div>
          <ul>
            {members.map(({ id, name }) => (
              <li key={id} data-lead={id === 's0'}>
                <span aria-hidden="true">{(ar ? arabic[name] : name)?.slice(0, 1)}</span>
                {ar ? arabic[name] : name}
              </li>
            ))}
          </ul>
          <div className="brief-assignment">
            <ClayIcon name="teams" size={39} />
            <div>
              <strong>{l('Sample Teams assignment', 'واجب تجريبي على تيمز')}</strong>
              <span>
                {l(
                  assignment.title + ' · ' + assignment.minutes + ' min',
                  'تقرير مختبر الفيزياء · ٩٠ دقيقة',
                )}
              </span>
            </div>
          </div>
        </section>
        <section className="brief-start">
          <div className="welcome-ctas">
            <ClayButton onClick={tour} icon={<Play size={18} tone="graphite" />}>
              {l('Play simulation', 'شغّل المحاكاة')}
            </ClayButton>
            <button onClick={() => chat(seat)} className="welcome-text-link">
              {go}
              <ArrowRight size={17} className="next" />
            </button>
          </div>
          <small>
            {hostedAI
              ? l(
                  'The simulation runs locally. Live chat starts blank and uses OpenAI. Use fictional details only. Reload to reset.',
                  'شاهد المثال أو ابدأ محادثة فارغة مع الذكاء الاصطناعي. استخدم بيانات تجريبية فقط. قد تصل الرسائل إلى OpenAI. إعادة تحميل الصفحة تصفّر التجربة.',
                )
              : l(
                  'This copy runs offline. Reload to start again.',
                  'تعمل هذه النسخة دون اتصال. حدّث الصفحة للبدء من جديد.',
                )}
          </small>
        </section>
      </div>
    </main>
  );
}
