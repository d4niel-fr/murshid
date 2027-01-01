import type { Localise } from '../../Presence';
import { time } from '../../plan';
import type { tourPlan, tourEstimates } from './sample';
import type { MascotMood } from '../Mascot';

export type Cue = { title: string; say: string; next: string; mood: MascotMood };
export function captions(
  plan: ReturnType<typeof tourPlan>,
  classroom: ReturnType<typeof tourEstimates>,
  ar: boolean,
  l: Localise,
): Cue[] {
  const { counts, shared } = classroom;
  const start = time(plan.report.primary.start, ar);
  const moved = time(plan.later.primary.start, ar);
  const end = time(plan.later.primary.end, ar);
  return [
    {
      title: l('Let’s plan together.', 'لنخطط معًا.'),
      say: l(
        'I’m Murshid. I found a physics report in Sam’s class assignments. It’s due Wednesday, and he needs ' +
          plan.minutes +
          ' minutes to finish it.',
        'أنا مرشد. وجدت تقرير فيزياء ضمن واجبات سام. موعد التسليم يوم الأربعاء، ويحتاج إلى ' +
          plan.minutes +
          ' دقيقة لإنجازه.',
      ),
      next: l('Plan my report', 'خطط لتقريري'),
      mood: 'speaking',
    },
    {
      title: l('I found a gap.', 'وجدت وقتًا مناسبًا.'),
      say: l(
        'I checked Sam’s calendar. He could start at ' +
          start +
          ' and take two short breaks. But he just told me his family has dinner then.',
        'راجعت تقويم سام. يمكنه البدء الساعة ' +
          start +
          ' مع استراحتين قصيرتين. لكنه أخبرني أن لديه عشاءً عائليًا في هذا الوقت.',
      ),
      next: l('Work around dinner', 'عدّل الموعد للعشاء'),
      mood: 'checking',
    },
    {
      title: l('Dinner comes first.', 'العشاء أولًا.'),
      say: l(
        'I moved the start to ' +
          moved +
          '. Sam can finish by ' +
          end +
          '. Check the new times, then approve them in this practice week.',
        'نقلت البداية إلى ' +
          moved +
          '. يمكن لسام الانتهاء بحلول ' +
          end +
          '. راجع الأوقات الجديدة ثم وافق عليها في هذا الأسبوع التجريبي.',
      ),
      next: l('Add to calendar', 'أضف إلى التقويم'),
      mood: 'question',
    },
    {
      title: l('Sam decides what to share.', 'سام يختار ما يشاركه.'),
      say: l(
        'I saved the new time here. Sam can share an estimate of his workload with Ms Ali. His calendar stays private, and asking for a check-in is a separate choice.',
        'حفظت الموعد هنا. يمكن لسام مشاركة تقدير للعبء الدراسي مع الأستاذة علي. يبقى تقويمه خاصًا، وطلب المتابعة خيار منفصل.',
      ),
      next: l('Check Tuesday as teacher', 'راجع الثلاثاء كمعلمة'),
      mood: 'saved',
    },
    {
      title: l('Is Tuesday too soon?', 'هل الثلاثاء مبكر جدًا؟'),
      say: l(
        'Ms Ali has two hours of practice problems to assign. Only ' +
          counts.fits[1] +
          ' of the ' +
          shared +
          ' students who shared have enough time by Tuesday. Let’s try a later deadline.',
        'تريد الأستاذة علي تكليف الصف بمسائل تستغرق ساعتين. لدى ' +
          counts.fits[1] +
          ' فقط من ' +
          shared +
          ' طلاب مشاركين وقت كافٍ بحلول الثلاثاء. لنجرب موعدًا لاحقًا.',
      ),
      next: l('Try Thursday', 'جرّب الخميس'),
      mood: 'thinking',
    },
    {
      title: l('Thursday works.', 'الخميس مناسب.'),
      say: l(
        'All ' +
          counts.fits[3] +
          ' students who shared now have enough time. I left the other ' +
          (counts.unknown === 1 ? 'student' : counts.unknown + ' students') +
          ' out of the calculation. I won’t guess who’s free.',
        'أصبح لدى جميع المشاركين وعددهم ' +
          counts.fits[3] +
          ' وقت كافٍ. لم أحتسب من لم يشارك تقديره، فلا أفترض أن لديه وقتًا متاحًا.',
      ),
      next: l('Draft for Teams', 'أنشئ مسودة لتيمز'),
      mood: 'saved',
    },
    {
      title: l('Ready for review.', 'جاهز للمراجعة.'),
      say: l(
        'I drafted the assignment with Thursday’s deadline. Ms Ali can copy it into Teams for review. This tour never contacts a real class.',
        'أعددت مسودة الواجب بموعد تسليم يوم الخميس. يمكن للأستاذة نسخها إلى تيمز للمراجعة. لا تتصل هذه الجولة بأي صف حقيقي.',
      ),
      next: l('Manage connectors as admin', 'إدارة الربط كمشرفة'),
      mood: 'reading',
    },
    {
      title: l('Your turn.', 'الآن دورك.'),
      say: l(
        'As the school admin, try switching one student’s access on or off. Then try a fresh chat and ask me something in your own words. This practice week stays here.',
        'بصفتك مشرفة، جرّبي تفعيل مصدر أو إيقافه لطالب واحد. ثم افتحي مرشد واسأليني بأسلوبك. هذا الأسبوع التدريبي يبقى هنا.',
      ),
      next: l('Try it yourself', 'جرّبه بنفسك'),
      mood: 'speaking',
    },
  ];
}
