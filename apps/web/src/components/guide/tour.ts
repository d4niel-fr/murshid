export type GuideRole = 'walkthrough' | 'agent' | 'sample' | 'student' | 'teacher' | 'admin';
export type Destination =
  | 'routine'
  | 'connect'
  | 'student'
  | 'today'
  | 'team'
  | 'college'
  | 'opportunities'
  | 'create'
  | 'assignment'
  | 'message'
  | 'sharing'
  | 'compare'
  | 'close'
  | 'own'
  | 'ask'
  | 'week'
  | 'settings'
  | 'explore'
  | 'home'
  | 'people'
  | 'tools';
type Picture =
  | 'routine'
  | 'connect'
  | 'engine'
  | 'team'
  | 'college'
  | 'create'
  | 'plan'
  | 'move'
  | 'privacy'
  | 'dates'
  | 'prices'
  | 'week'
  | 'event'
  | 'class'
  | 'people'
  | 'rooms';
export type Step = {
  id: Picture;
  tab: string;
  title: string;
  body: string;
  action: string;
  target: Destination;
};

export function tabKey(key: string, index: number, count: number, ar: boolean) {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
  return (index + count + ((key === 'ArrowLeft') === ar ? 1 : -1)) % count;
}

// All examples are fictional. A guide action may navigate or focus an input, never edit the plan.
export function guideSteps(role: GuideRole, ar: boolean): Step[] {
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  const routine: Step = {
    id: 'routine',
    tab: l('Day', 'اليوم'),
    target: 'routine',
    title: l('Leave room for the rest of the day', 'اترك مجالًا لبقية اليوم'),
    body: l(
      'Set recurring meals, travel, activities and family time. When something changes just for tonight, tell me “Family dinner from 6 to 7 pm today”. I’ll show what moves before you approve.',
      'حدّد أوقات الوجبات والتنقل والأنشطة والعائلة. لتغيير خاص بالليلة، قل «عشاء عائلي اليوم من ٦ إلى ٧ مساء». سأعرض التغييرات قبل اعتمادها.',
    ),
    action: l('Open daily routine', 'افتح الروتين اليومي'),
  };
  if (role === 'walkthrough')
    return [
      {
        id: 'plan',
        tab: l('Student', 'الطالب'),
        target: 'student',
        title: l('Start with Sam’s physics report', 'ابدأ بتقرير سام في الفيزياء'),
        body: l(
          'I spotted a new assignment and found three openings before Wednesday. Choose “Plan my report”, then try “Family dinner” to move the sessions. Sam can review and undo the change.',
          'لاحظت مهمة جديدة ووجدت ثلاث فترات قبل الأربعاء. اختر «خطّط لتقريري» ثم «عشاء العائلة» لنقل الجلسات. يستطيع سام مراجعة التغيير والتراجع عنه.',
        ),
        action: l('Open Sam’s chat', 'افتح محادثة سام'),
      },
      routine,
      {
        id: 'dates',
        tab: l('Teacher', 'المعلم'),
        target: 'compare',
        title: l('Ask the class before setting a deadline', 'اسأل الصف قبل تحديد الموعد'),
        body: l(
          'Check Tuesday for two hours of work. Each student’s Murshid checks their own week. Open the replies, ask “Why not Alex?” and compare Thursday. Alex permits a broad reason. His activity and times stay private.',
          'افحص موعد الثلاثاء لساعتين من العمل. يراجع مرشد كل طالب أسبوعه. افتح الردود واسأل عن أليكس وقارن الخميس. يسمح أليكس بسبب عام ويحتفظ بتفاصيل نشاطه وأوقاته.',
        ),
        action: l('Check a deadline', 'افحص موعدًا'),
      },
      {
        id: 'connect',
        tab: l('Admin', 'المشرف'),
        target: 'connect',
        title: l('Choose what the school connects', 'اختر ما تربطه المدرسة'),
        body: l(
          'Turn on School email for Sam and open his sources. Add a sample notice after reviewing it. The admin controls access to school tools. Sam alone decides whether to share a workload estimate.',
          'فعّل البريد المدرسي لسام وافتح مصادره. أضف إشعارًا تجريبيًا بعد مراجعته. يتحكم المشرف في أدوات المدرسة ويقرّر سام وحده مشاركة تقدير الوقت.',
        ),
        action: l('Manage access', 'إدارة الوصول'),
      },
      {
        id: 'create',
        tab: l('Create', 'إنشاء'),
        target: 'create',
        title: l('From a question to a document', 'من سؤال إلى مستند'),
        body: l(
          'Ask for AI degrees in Dubai or find a competition. Open the source, check the requirements and save a Word shortlist. I build a CV from facts you confirm. I won’t write your graded assignment.',
          'اسأل عن الذكاء الاصطناعي في دبي أو ابحث عن مسابقة. راجع المصادر والشروط واحفظ ملف وورد. أجهز السيرة بما تؤكده دون كتابة الواجبات الدراسية.',
        ),
        action: l('Try Create', 'جرّب الإنشاء'),
      },
      {
        id: 'engine',
        tab: l('How it works', 'كيف يعمل'),
        target: 'sharing',
        title: l('What leaves a student’s calendar?', 'ماذا يغادر تقويم الطالب؟'),
        body:
          process.env.NEXT_PUBLIC_JUDGES_AI === 'hosted'
            ? l(
                'The planner checks time on this device. OpenAI can receive your message, the previous question and calculated study slots. Class checks send totals only. Teachers see shared estimates, never your calendar. Use fictional details.',
                'يحسب المخطّط الوقت على هذا الجهاز. قد يتلقّى OpenAI رسالتك والسؤال السابق وأوقات الدراسة المحسوبة. فحص الصف يرسل الأعداد فقط. يرى المعلم التقديرات المشتركة دون التقويم. استخدم بيانات خيالية.',
              )
            : l(
                'A local language classifier recognises requests in English and Arabic. The scheduler computes free time. A class check returns a quarter-step estimate or “Private”. Repeated checks can reuse a result for a minute, until the sample changes. This fictional week stays in this tab.',
                'يتعرّف مصنف محلي على الطلبات بالعربية والإنجليزية. يحسب المنظّم الوقت المتاح ويعيد تقديرًا لأقرب ربع أدنى أو «خاص». يمكن إعادة استخدام النتيجة لدقيقة ما لم تتغير بيانات العرض. يبقى الأسبوع التجريبي في هذه الصفحة.',
              ),
        action: l('Review sharing', 'راجع المشاركة'),
      },
    ];
  if (role === 'agent')
    return [
      {
        id: 'plan',
        tab: l('School', 'المدرسة'),
        target: 'assignment',
        action: l('Open school', 'افتح المدرسة'),
        title: l('I keep an eye on your week.', 'أتابع تغيّرات أسبوعك.'),
        body: l(
          'I check new assignments, protect existing plans and flag time you’re missing. Tell me what changed in English or Arabic. You approve every edit.',
          'أراجع المهام وأحمي مواعيدك وأنبّهك إذا لم يكفِ الوقت. أخبرني بما تغيّر بالعربية أو الإنجليزية، والقرار لك قبل كل تعديل.',
        ),
      },
      routine,
      {
        id: 'team',
        tab: l('Team', 'الفريق'),
        target: 'team',
        action: l('Open team', 'افتح الفريق'),
        title: l('A handoff for your team', 'موجز لفريقك'),
        body: l(
          'Start from a school task or a blank brief. Review responsibilities and timing together. Your personal tasks stay out of the handoff.',
          'ابدأ بمهمة مدرسية أو بمسودة فارغة. راجعوا الأدوار والمواعيد معًا. تبقى مهامك الشخصية خارج الموجز.',
        ),
      },
      {
        id: 'college',
        tab: l('College', 'الجامعة'),
        target: 'college',
        action: l('Compare colleges', 'قارن الجامعات'),
        title: l('Find a course in the UAE', 'ابحث عن تخصص في الإمارات'),
        body: l(
          'Ask for “AI universities in Dubai”. I’ll narrow the reviewed list, show programme links and prepare an editable shortlist. Check the current requirements at each source.',
          'جرّب «جامعات الذكاء الاصطناعي في دبي». أقارن الخيارات الموثقة وأعرض المصادر وأجهّز قائمة قابلة للتعديل. راجع شروط كل جامعة.',
        ),
      },
      {
        id: 'event',
        tab: l('Explore', 'الفرص'),
        target: 'opportunities',
        action: l('Find opportunities', 'اكتشف الفرص'),
        title: l('Spot the closing date', 'انتبه لموعد الإغلاق'),
        body: l(
          'I compare opportunities with your schedule. You can make a checklist, confirm eligibility with the organiser and decide whether to apply.',
          'أقارن الفرص بجدولك. يمكنك إعداد قائمة والتحقق من الشروط مع المنظّم قبل اختيار التقديم.',
        ),
      },
      {
        id: 'create',
        tab: l('Create', 'إنشاء'),
        target: 'create',
        action: l('Open Create', 'افتح الإنشاء'),
        title: l('A draft you can take with you', 'مسودة تستطيع الاحتفاظ بها'),
        body: l(
          'I’ll prepare a Word document using only the work you confirm. Your assignments are yours to write. Review your files and download them before leaving.',
          'أجهز مستند وورد باستخدام الخبرات التي تؤكدها فقط. تكتب واجباتك بنفسك. راجع الملفات ونزّلها قبل المغادرة.',
        ),
      },
    ];
  const explorer: Step = {
    id: 'event',
    tab: l('Explore', 'استكشف'),
    target: 'explore',
    action: l('Open Explore', 'افتح استكشف'),
    title:
      role === 'student'
        ? l('Will it fit this week?', 'هل لديّ وقت هذا الأسبوع؟')
        : l('Bring an event to your class', 'شارك فعالية مع صفك'),
    body:
      role === 'student'
        ? l(
            'I’ll flag clashes with your plans. Check the closing date and entry details before signing up for a school event or visiting the organiser.',
            'أنبّهك عند تعارض المواعيد. راجع آخر موعد وطريقة المشاركة قبل التسجيل في فعالية المدرسة أو زيارة موقع المنظّم.',
          )
        : l(
            'Choose who can see the event and where to sign up. School registrations appear here. External entries stay with the organiser.',
            'اختر الجمهور وطريقة التسجيل. تظهر تسجيلات المدرسة هنا، وتبقى التسجيلات الخارجية لدى المنظّم.',
          ),
  };
  const dates: Step = {
    id: 'dates',
    tab: l('Teacher', 'المعلم'),
    target: role === 'sample' ? 'compare' : 'home',
    title: l('Would a later date help?', 'هل يفيد موعد لاحق؟'),
    body: l(
      'Choose a class, workload and date. Each planner replies with an estimate or “Private”. Ask why to see only the broad reason the student allowed. Review the brief before posting it in Teams.',
      'اختر الصف والمدة والتاريخ. يعيد كل منظّم تقديرًا أو «خاص». اسأل عن السبب العام الذي سمح به الطالب فقط. راجع الموجز قبل نشره في تيمز.',
    ),
    action: l('Compare deadlines', 'قارن المواعيد'),
  };
  if (role === 'admin' || role === 'teacher') {
    const admin = role === 'admin';
    return [
      admin
        ? {
            id: 'class',
            tab: l('Overview', 'نظرة عامة'),
            target: 'home',
            action: l('See overview', 'عرض النظرة العامة'),
            title: l('Start with one class', 'ابدأ بصف واحد'),
            body: l(
              'Connect a teacher and students to a class. I use the class list to show the right assignments and estimates to each teacher.',
              'اربط المعلّم والطلاب بصف. أستخدم قائمة الصف لعرض المهام والتقديرات المناسبة لكل معلّم.',
            ),
          }
        : { ...dates, tab: l('Deadlines', 'المواعيد') },
      {
        id: 'people',
        tab: l('Students', 'الطلاب'),
        target: 'people',
        action: l('See students', 'عرض الطلاب'),
        title: l('Who asked for a check-in?', 'من طلب المتابعة؟'),
        body: l(
          'A student can ask for help without sharing a time estimate. Review the request with the student. An unknown estimate means they haven’t shared one.',
          'يمكن للطالب طلب المساعدة دون مشاركة تقدير الوقت. ناقش الطلب مع الطالب. التقدير غير المعروف يعني أن الطالب لم يشاركه.',
        ),
      },
      {
        id: 'rooms',
        tab: admin ? l('Classes', 'الصفوف') : l('Rooms', 'الغرف'),
        target: 'tools',
        action: admin ? l('View classes', 'عرض الصفوف') : l('View rooms', 'عرض الغرف'),
        title: admin
          ? l('Keep class access current', 'حدّث صلاحيات الصف')
          : l('Try a smaller group', 'جرّب مجموعة أصغر'),
        body: admin
          ? l(
              'Check the teacher assigned to each class. Reassigning a class moves access to the new teacher. Personal calendars stay private.',
              'تحقق من معلّم كل صف. عند تغيير المعلّم تنتقل الصلاحية إلى المعلّم الجديد. تبقى التقاويم الشخصية خاصة.',
            )
          : l(
              'Create a room for a team within a linked class. Check how much work fits and review the brief before posting it yourself in Teams.',
              'أنشئ غرفة لفريق ضمن صف مرتبط. راجع حجم العمل المناسب والمسودة قبل نشرها بنفسك في تيمز.',
            ),
      },
      explorer,
    ];
  }
  const sample = role === 'sample';
  const plan: Step = {
    id: 'plan',
    tab: l('Plan', 'خطّط'),
    target: sample ? 'assignment' : 'own',
    action: sample ? l('See assignment', 'عرض المهمة') : l('Add a task', 'أضف مهمة'),
    title: l('One report, three short sessions', 'تقرير واحد، ثلاث جلسات قصيرة'),
    body: sample
      ? l(
          'Start with the sample Teams notice. Choose 90 minutes and tap “Plan my report”. I’ll fit three half-hour sessions around your commitments, with five-minute breaks.',
          'ابدأ بإشعار تيمز التجريبي. اختر ٩٠ دقيقة واضغط «خطّط لتقريري». أوزع العمل على ثلاث جلسات مدة كل منها نصف ساعة، بينها خمس دقائق للراحة.',
        )
      : l(
          'Give me a task, an estimate and a due date. I’ll fit the work around your commitments, leave time for breaks and flag any minutes that won’t fit.',
          'أعطني مهمة ومدتها وموعد تسليمها. أوزع العمل حول مواعيدك مع فترات للراحة وأنبّهك إذا لم يكفِ الوقت.',
        ),
  };
  const move: Step = {
    id: 'move',
    tab: l('Replan', 'عدّل'),
    target: sample ? 'message' : 'ask',
    action: l('Ask Murshid', 'اسأل مرشد'),
    title: l('Dinner at six? Physics at seven.', 'العشاء في السادسة؟ الفيزياء في السابعة.'),
    body: l(
      'Tell me “Family dinner tonight from 6 to 7 pm” in English or Arabic. I’ll show the new times before you decide. Approve the plan, cancel or undo a saved change.',
      'أخبرني «عشاء عائلي اليوم من ٦ إلى ٧ مساءً» بالعربية أو الإنجليزية. أعرض الأوقات الجديدة قبل قرارك. يمكنك الاعتماد أو الإلغاء أو التراجع بعد الحفظ.',
    ),
  };
  const privacy: Step = {
    id: 'privacy',
    tab: l('Privacy', 'الخصوصية'),
    target: sample ? 'sharing' : 'settings',
    action: l('Review sharing', 'راجع المشاركة'),
    title: l('Dinner stays private', 'موعد العشاء يبقى خاصًا'),
    body: l(
      'You choose whether your workload estimate counts towards the class total. Your teacher can see a request for a check-in separately. Your personal calendar stays with you.',
      'أنت من يختار مشاركة تقدير الوقت ضمن إجمالي الصف. يستطيع معلمك رؤية طلب المتابعة بشكل مستقل. يبقى تقويمك الشخصي خاصًا بك.',
    ),
  };
  if (sample)
    return [
      plan,
      move,
      privacy,
      dates,
      {
        id: 'prices',
        tab: l('Pricing', 'الأسعار'),
        target: 'close',
        action: l('Back to the demo', 'العودة للتجربة'),
        title: l('Proposed plans for families and schools', 'الأسعار المقترحة للعائلات والمدارس'),
        body: l(
          'The demo is free. Its text classifier and planner run in this tab. Both roles use the same fictional week. Refresh to reset. Nothing goes to a school or external AI service.',
          'التجربة مجانية. يعمل مصنّف النصوص والمخطط في هذه الصفحة. يستخدم الدوران الأسبوع التجريبي نفسه. حدّث الصفحة للبدء من جديد. لا تُرسَل البيانات للمدرسة أو لأي خدمة ذكاء اصطناعي خارجية.',
        ),
      },
    ];
  return [
    plan,
    move,
    {
      id: 'week',
      tab: l('Week', 'الأسبوع'),
      target: 'week',
      action: l('Open my week', 'افتح أسبوعي'),
      title: l('Find a gap before the deadline', 'جد وقتًا قبل التسليم'),
      body: l(
        'Open Week to see what’s due next to each study session. Block time for practice or a family event. Check the remaining study time before changing your plan.',
        'افتح الأسبوع للاطلاع على مواعيد التسليم وجلسات الدراسة. احجز وقتًا للتدريب أو العائلة، وراجع الوقت المتبقي قبل التعديل.',
      ),
    },
    privacy,
    explorer,
  ];
}
