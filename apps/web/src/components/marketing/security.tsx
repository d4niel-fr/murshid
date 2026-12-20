'use client';
import { useApp } from '@/components/providers/app-provider';
import { LongForm } from './long-form';

export function SecurityView() {
  const { tx } = useApp();
  const sections = [
    [
      'demo',
      'The shared demo',
      'التجربة المشتركة',
      'This is a sandbox for sample information. All three demo roles use the same browser storage. Switching roles demonstrates different views and does not secure one user’s information from another person using the device.',
      'التجربة مخصصة لبيانات افتراضية. تستخدم الأدوار الثلاثة التخزين نفسه في المتصفح. تبديل الأدوار يعرض وجهات نظر مختلفة ولا يحمي بياناتك من مستخدم آخر للجهاز.',
    ],
    [
      'account',
      'School access',
      'الدخول المدرسي',
      'The school workspace requires a signed session and a linked account. The API checks membership, role and class assignment before returning a view or applying a change. It refuses to save school plans if persistent storage is unavailable.',
      'تتطلّب مساحة المدرسة جلسة موثّقة وحسابًا مرتبطًا. يفحص الخادم العضوية والدور والصف قبل عرض المعلومات أو تعديلها ويرفض حفظ الخطة عند غياب التخزين الدائم.',
    ],
    [
      'sharing',
      'What crosses the classroom boundary',
      'ما يصل إلى المدرسة',
      'Personal events, study times and private task titles stay out of teacher and supervisor responses. If you turn on workload sharing, your own teachers see, for each day, how much study time you have free (capped at three hours) and which school work is due, never your calendar. Check-ins are a separate choice: a status clears at midnight, and a request for a check-in stays open until a member of staff follows up.',
      'لا تتضمن استجابات المعلمين والمشرفين الأحداث الخاصة وساعات الدراسة وعناوين المهام الشخصية. إذا فعّلت مشاركة العبء، يرى معلموك لكل يوم كم لديك من وقت دراسة متاح (بحد أقصى ثلاث ساعات) وما المستحق من العمل المدرسي، ولا يرون جدولك أبدًا. مشاركة الحالة خيار منفصل وتُمسح عند منتصف الليل.',
    ],
    [
      'teams',
      'Microsoft Teams',
      'مايكروسوفت تيمز',
      'A connected school uses Microsoft Graph to read class membership and assignment recipients. Murshid skips assignments whose audience it cannot verify. The teacher chooses the final recipients and publishes in Teams.',
      'تستخدم المدرسة المتصلة مايكروسوفت غراف لقراءة عضوية الصف ومستلمي الواجبات. يتجاوز مرشد الواجبات غير محددة الجمهور. يختار المعلم المستلمين وينشر في تيمز.',
    ],
    [
      'help',
      'If something looks wrong',
      'عند ملاحظة مشكلة',
      'Stop using the affected view and contact your school supervisor. Describe the page and action without sending passwords, student records or screenshots that identify a student.',
      'توقف عن استخدام الصفحة وتواصل مع المشرف المدرسي. اذكر الصفحة والإجراء دون مشاركة كلمات المرور أو بيانات وصور تحدد هوية الطالب.',
    ],
  ].map(([id, en, ar, body, arabic]) => ({ id, title: tx(en, ar), body: <p>{tx(body, arabic)}</p> }));
  return (
    <LongForm
      eyebrow={tx('Security at Murshid', 'الأمان في مرشد')}
      lines={tx('School access,|private plans', 'وصول المدرسة|وخططك الخاصة').split('|')}
      intro={tx(
        'How school accounts differ from the browser demo.',
        'كيف تختلف حسابات المدارس عن تجربة المتصفح.',
      )}
      sections={sections}
      after={<a href="/privacy">{tx('Privacy and cookies', 'الخصوصية وملفات الارتباط')} ↗</a>}
    />
  );
}
