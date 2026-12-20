'use client';

import { useApp } from '@/components/providers/app-provider';
import { LongForm } from './long-form';

export function PrivacyView() {
  const { tx } = useApp();
  const sections = [
    [
      'demo',
      'Trying the demo',
      'تجربة مرشد',
      'The demo starts with a fictional sample school. The three roles share one workspace in this browser. Anyone using this browser can switch roles. Use aliases and sample details only. Open the role switcher and choose Reset demo data to go back to the sample.',
      'تبدأ التجربة بمدرسة نموذجية خيالية وتشترك الأدوار الثلاثة في المتصفح نفسه. يمكن لأي مستخدم لهذا المتصفح تبديل الدور. استخدم أسماء وبيانات تجريبية فقط. افتح قائمة الأدوار واختر مسح التجربة لإعادتها إلى النموذج.',
    ],
    [
      'school',
      'At a connected school',
      'في المدرسة المتصلة',
      'Murshid reads school rosters, class membership and published assignments from Microsoft Teams. Your school approves the connection. Teachers publish there and students submit there. Marking work done in Murshid updates your plan, progress and points.',
      'يقرأ مرشد قوائم المدرسة والصفوف والواجبات المنشورة من تيمز بموافقة المدرسة. النشر والتسليم في تيمز. عند إتمام مهمة في مرشد تتحدث خطتك وتقدّمك ونقاطك.',
    ],
    [
      'access',
      'Who sees your plan?',
      'من يرى خطتك؟',
      'Your workspace stores your commitments, study preferences and personal tasks to find time for your work. Teacher and supervisor views never show those details. If you turn on workload sharing, your own teachers see, for each day, how much study time you have free (capped at three hours) and which school work is due, never your calendar. Check-ins are a separate choice: a status clears at midnight, and a request for a check-in stays open until a member of staff follows up. A supervisor assigns classes and records follow-ups.',
      'تُحفظ ارتباطاتك وتفضيلاتك ومهامك الشخصية لتنظيم وقتك ولا تظهر للمعلمين أو المشرف. إذا فعّلت مشاركة العبء، يرى معلموك لكل يوم كم لديك من وقت دراسة متاح (بحد أقصى ثلاث ساعات) وما المستحق من العمل المدرسي، ولا يرون جدولك أبدًا. مشاركة الحالة خيار منفصل وتُمسح عند منتصف الليل. يسند المشرف الصفوف ويسجل المتابعة.',
    ],
    [
      'explore',
      'Opportunities and registration',
      'الفرص والتسجيل',
      'Your goals, saved events, outside application notes and CV entries stay in your student workspace. Public listings are checked without sending your profile to organizers. Confirming a school signup puts your name on the list for the supervisor and, for class events, the assigned teacher. You can withdraw before it starts. The demo list is local to this browser. Outside links open the organizer’s website, where their privacy terms apply. Murshid does not submit those forms or collect passwords for them.',
      'تبقى أهدافك وفرصك المحفوظة وملاحظاتك عن الطلبات الخارجية وسيرتك في مساحة الطالب. نتحقق من الفرص العامة دون إرسال ملفك للمنظمين. عند تأكيد تسجيل مدرسي يظهر اسمك للمشرف ولمعلم الصف المعني في فعاليات الصف. يمكنك الانسحاب قبل البداية. قائمة التجربة محلية في المتصفح. تطبّق سياسة المنظّم على الروابط الخارجية. لا يرسل مرشد النماذج الخارجية ولا يجمع كلمات مرور لها.',
    ],
    [
      'choices',
      'Sharing is a choice',
      'المشاركة اختيارية',
      'In My rhythm, you can share estimates of daily capacity, school workload and which tasks fit. Switch this off to stop sharing estimates. A check-in is separate. You can clear it by choosing Private, and it disappears from staff views at midnight UAE time. Joining the weekly race shows you your own rank among participating classmates.',
      'يمكنك مشاركة تقديرات الوقت المتاح والعبء المدرسي والمهام المجدولة من إعداداتي وإيقافها متى شئت. مشاركة الحالة منفصلة، ويمكن إلغاؤها باختيار خاص، وتختفي عند منتصف الليل بتوقيت الإمارات. في السباق الأسبوعي يظهر لك ترتيبك بين المشاركين.',
    ],
    [
      'assistant',
      'Messages and exports',
      'المحادثة والتصدير',
      'Recognised planning requests run without a cloud model. Messages about self-harm, abuse or bullying never go to a model: Murshid answers with UAE helplines and a way to ask the school to check in. If cloud replies are switched on, unmatched messages can be sent through the server to its configured AI provider. Leave out names, health details and private information. Downloaded plans can include task titles and links. Keep the files private.',
      'تعمل طلبات التخطيط المعروفة دون نموذج سحابي. الرسائل عن إيذاء النفس أو الإساءة أو التنمر لا تُرسل إلى أي نموذج، ويرد مرشد بأرقام الدعم في الإمارات وطريقة لطلب متابعة من المدرسة. عند تفعيل الردود السحابية قد تُرسل الرسائل غير المطابقة عبر الخادم إلى مزوّد الذكاء الاصطناعي. تجنّب الأسماء والتفاصيل الصحية والخاصة. احفظ ملفات الخطة بسرية فقد تضم عناوين وروابط.',
    ],
    [
      'cookies',
      'Storage and help',
      'التخزين والمساعدة',
      'This browser also remembers settings such as language and your sign-in session. Sign out on a shared device. Contact your school administrator for help with school account records, corrections or deletion.',
      'يتذكر المتصفح اللغة وإعداداتك وجلسة تسجيل الدخول. سجّل الخروج على الجهاز المشترك وتواصل مع إدارة المدرسة لتصحيح بيانات حسابك المدرسي أو حذفها.',
    ],
  ].map(([id, en, ar, body, arabic]) => ({ id, title: tx(en, ar), body: <p>{tx(body, arabic)}</p> }));
  return (
    <LongForm
      eyebrow={tx('Privacy and cookies', 'الخصوصية وملفات الارتباط')}
      lines={tx('Your time,|your choices.', 'وقتك|وخياراتك').split('|')}
      intro={tx('What your school sees and what stays in your plan.', 'ما تراه المدرسة وما يبقى في خطتك.')}
      sections={sections}
    />
  );
}
