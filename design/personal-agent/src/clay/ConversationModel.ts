import { student, now, dayLabel, teacher, editedWeek, type Week } from '@/components/judges/week';
import type { Advice } from '@/components/judges/cloud';
import { dates, titleFor, when, time, awaiting, type Offer, type Assignment } from '../plan';
import type { Role, Localise } from '../Presence';
import type { InsightSpec } from './insights/spec';

export type Chart = {
  calendar?: boolean;
  spec: InsightSpec;
  week: Week;
  offer?: Offer;
  preview?: boolean;
  origin: 'model' | 'local';
};
export type Turn = {
  question?: string;
  messages: string[];
  advice?: Advice;
  pending?: boolean;
  elapsed?: number;
  stage?: 'draw' | 'calendar' | 'model' | 'chart' | 'compose' | 'validate';
  steps?: string[];
  active?: boolean;
  invite?: boolean;
  blocked?: boolean;
  rejected?: boolean;
  stopped?: boolean;
  visual?: Chart;
  heading?: string;
  emphasis?: string;
};

export function workload(w: Week, minutes: number, day: number, ar: boolean, l: Localise) {
  const grade = teacher(w, minutes);
  const total = grade.total - grade.unknown;
  const fits = grade.fits[day];
  const best = grade.fits.findIndex((count, n) => n > day && count === total && count > fits);
  const due = dayLabel(dates[day], ar);
  const studentsShort = total - fits;
  const messages =
    fits === total
      ? [
          l(
            due + ' works for all ' + total + ' students who shared. Ready to review the assignment?',
            'يناسب يوم ' + due + ' جميع الطلاب المشاركين وعددهم ' + total + '. هل نراجع الواجب؟',
          ),
        ]
      : [
          l(
            'Ms Ali, ' +
              studentsShort +
              (studentsShort === 1 ? ' student would' : ' students would') +
              ' run out of time for ' +
              due +
              '’s practice problems.',
            'أستاذة علي، لن يتمكن ' + studentsShort + ' من الطلاب من إنهاء المسائل بحلول ' + due + '.',
          ),
        ];
  if (best > day)
    messages.push(
      l(
        dayLabel(dates[best], false) + ' gives all ' + total + ' who shared their workload enough time.',
        'تحديد ' + dayLabel(dates[best], true) + ' يتيح الوقت لجميع الطلاب المشاركين وعددهم ' + total + '.',
      ),
    );
  else if (fits < total)
    messages.push(
      l('A shorter assignment could help. Try another duration.', 'قد يساعد تقصير الواجب. جرّبي مدة مختلفة.'),
    );
  return { grade, best, messages };
}
export function intro(
  w: Week,
  role: Role,
  l: Localise,
  ar: boolean,
  offer?: Offer,
  trial?: Assignment,
): Turn {
  if (role === 'admin')
    return {
      messages: [
        l(
          'Ms Khan, you can decide which school sources each student can use.',
          'أستاذة خان، يمكنك تحديد مصادر المدرسة المتاحة لكل طالب.',
        ),
        l(
          'Their messages and personal events stay private. Which student would you like to check?',
          'تبقى الرسائل والمواعيد الشخصية خاصة. أي طالب تودين مراجعته؟',
        ),
      ],
    };
  if (role === 'teacher') return { messages: workload(w, 120, 1, ar, l).messages };
  if (trial && student(w).access.teams) {
    const due = dayLabel(dates[trial.day], ar);
    const changed = offer?.changes.some((g) => g.task === 'lab');
    return {
      active: !!offer,
      messages: [
        l(
          'Sam, here’s a draft from Ms Ali. The practice problems would take ' +
            trial.minutes +
            ' minutes and be due ' +
            due +
            '.',
          'سام، هذه مسودة من الأستاذة علي. تستغرق المسائل ' + trial.minutes + ' دقيقة وتسليمها ' + due + '.',
        ),
        student(w).jobs.some((j) => j.title === 'Practice problems')
          ? l('That assignment is already on your calendar.', 'هذا الواجب موجود في تقويمك بالفعل.')
          : !offer
            ? l(
                'I couldn’t fit that draft into your current week. Your calendar is unchanged.',
                'لم أتمكن من إضافة المسودة إلى أسبوعك. لم يتغيّر تقويمك.',
              )
            : awaiting(w)
              ? l(
                  'That leaves enough time for the lab report, too. It’s still waiting for your approval.',
                  'يبقى وقت كافٍ للتقرير أيضًا. لا يزال بانتظار موافقتك.',
                )
              : changed
                ? l(
                    'I’d need to move your lab report, too. Check the new times before you decide.',
                    'سأحتاج إلى تغيير موعد التقرير أيضًا. راجع الأوقات المقترحة قبل الموافقة.',
                  )
                : l(
                    'I can fit that around your physics report. Want to add these sessions?',
                    'يمكنني إضافة هذه الجلسات دون تغيير التقرير. هل أضيفها؟',
                  ),
      ],
    };
  }
  if (offer) {
    const tonight = offer.changes.at(-1)?.date === now.day;
    return {
      active: true,
      messages: [
        l(
          'Your physics lab report is due Wednesday at 9 am.',
          'موعد تسليم تقرير الفيزياء الأربعاء الساعة 9 صباحًا.',
        ) +
          ' ' +
          (tonight
            ? l(
                'Here’s a way to split it into short sessions tonight.',
                'هذه طريقة لتقسيمه إلى جلسات قصيرة الليلة.',
              )
            : l('I found time for it before the deadline.', 'وجدت وقتًا مناسبًا قبل التسليم.')),
      ],
    };
  }
  const plan = editedWeek(w),
    first = plan.blocks[0];
  if (plan.shortfalls.length)
    return {
      messages: [
        l(
          'Some work no longer fits before the deadline. Let’s review your week.',
          'لم يعد الوقت كافيًا قبل موعد التسليم. لنراجع أسبوعك.',
        ),
      ],
    };
  if (awaiting(w))
    return {
      messages: [
        l(
          'The physics report needs more time than you have free. Try a shorter estimate or adjust your calendar.',
          'لا يوجد وقت كافٍ لتقرير الفيزياء. جرّب تغيير المدة أو تعديل التقويم.',
        ),
      ],
    };
  if (first)
    return {
      messages: [
        l(
          'Sam, your next session is ' + first.task.title + '.',
          'سام، جلستك القادمة هي ' + titleFor(first.task.title, true) + '.',
        ),
        l(
          'It starts at ' +
            time(first.at) +
            ' ' +
            when(first.date, false, first.at).toLowerCase() +
            '. Tell me if your plans have changed.',
          'تبدأ ' +
            when(first.date, true, first.at) +
            ' الساعة ' +
            time(first.at, true) +
            '. أخبرني إذا تغيرت خططك.',
        ),
      ],
    };
  return {
    messages: [
      student(w).access.teams
        ? l(
            'Your study time is open. What would you like to make time for?',
            'لديك وقت متاح للدراسة. ماذا تريد أن تنجز؟',
          )
        : l(
            'Teams is off for this student. I can still make room for personal tasks.',
            'تيمز غير متاح لهذا الطالب. يمكنني تنظيم مهامك الشخصية.',
          ),
    ],
  };
}
