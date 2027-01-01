import type { Role } from '../../Presence';
import type { Locale, Place } from '../places';
import type { MascotMood, MascotVariant } from '../Mascot';
import { Mascot } from '../Mascot';
import { ClayIcon, type ClayIconName } from '../icons';
import { ArrowUpRight } from '../glyphs';
import './opening.css';
type Props = Locale & { role: Role };
export function Welcome({ role, l, mood, variant }: Props & { mood: MascotMood; variant: MascotVariant }) {
  const name =
    role === 'student'
      ? l('Sam', 'سام')
      : role === 'teacher'
        ? l('Ms Ali', 'أستاذة علي')
        : l('Ms Khan', 'أستاذة خان');
  return (
    <div className="say-hello">
      <div className="face-stand">
        <Mascot variant={variant} size={68} mood={mood} />
      </div>
      <h1>{l('What’s on your mind, ' + name + '?', 'ما الذي يشغل بالك يا ' + name + '؟')}</h1>
    </div>
  );
}
type Suggestion = [ClayIconName, string, () => void];
export function Starters({
  role,
  l,
  report,
  send,
  open,
  planning,
  free,
  hasJobs,
}: Props & {
  report: boolean;
  send: (q: string) => void;
  open: (p: Place) => void;
  planning: () => void;
  free: () => void;
  hasJobs: boolean;
}) {
  const ideas: Suggestion[] =
    role === 'student'
      ? [
          report
            ? ['physics', l('Plan my lab report', 'خطط لتقرير المختبر'), planning]
            : hasJobs
              ? ['tasks', l('Review my tasks', 'راجع مهامي'), () => open('assignments')]
              : ['create', l('Add a task', 'أضف مهمة'), () => open('tools')],
          [
            'insights',
            l('Chart my week', 'اعرض رسم الأسبوع'),
            () =>
              send(
                l(
                  'Show me how my calendar time is split this week.',
                  'اعرض لي توزيع وقتي في التقويم هذا الأسبوع.',
                ),
              ),
          ],
          ['today', l('Find free time', 'ابحث عن وقت فراغ'), free],
        ]
      : role === 'teacher'
        ? [
            [
              'school',
              l('Check a deadline', 'تحقق من موعد التسليم'),
              () =>
                send(
                  l(
                    'Will my class have time for 120 minutes of work by Tuesday?',
                    'هل لدى طلاب الصف وقت لواجب مدته 120 دقيقة بحلول الثلاثاء؟',
                  ),
                ),
            ],
            ['teams', l('Draft for Teams', 'مسودة تيمز'), () => open('teacher')],
            ['checkins', l('See check-ins', 'المتابعات'), () => open('support')],
          ]
        : [
            ['connectors', l('Manage connectors', 'إدارة المصادر'), () => open('access')],
            ['school', l('Review classes', 'مراجعة الصفوف'), () => open('classes')],
            [
              'privacy',
              l('Explain privacy', 'اشرح الخصوصية'),
              () => send(l('Which information is private to a student?', 'ما البيانات الخاصة بالطالب؟')),
            ],
          ];
  return (
    <div className="suggestion-set" role="group" aria-label={l('Suggestions', 'اقتراحات')}>
      {ideas.map(([name, label, act]) => (
        <button key={name} onClick={act}>
          <ClayIcon name={name} size={27} />
          <span>{label}</span>
          <ArrowUpRight size={15} className="next" />
        </button>
      ))}
    </div>
  );
}
