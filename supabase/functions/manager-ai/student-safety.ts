// Pure, offline checks shared by the public sample, the workspace and the private gateway.
// These are conservative routing rules, not a diagnosis or a guarantee of detection.
const replies = {
  crisis: [
    'I’m glad you told me. Please get a trusted adult to stay with you or the person at risk now. Move away from anything that could cause harm. If anyone may act soon, has been hurt or has taken too much medicine, call emergency services now (UAE ambulance 998). I can’t call for you.',
    'شكرًا لأنك أخبرتني. اطلب الآن من شخص بالغ تثق به أن يبقى معك أو مع الشخص المعرّض للخطر. ابتعد عن أي شيء قد يسبب الأذى. إذا كان الخطر وشيكًا أو حدثت إصابة أو تناول أحد جرعة زائدة، اتصل بالطوارئ فورًا (الإسعاف في الإمارات 998). لا أستطيع الاتصال نيابة عنك.',
  ],
  danger: [
    'I’m sorry this is happening. Get somewhere safe and tell a trusted adult now, such as a teacher or school counsellor. If the first person can’t help, tell another. Don’t send images or meet anyone pressuring you. In immediate danger, call local emergency services (UAE police 999). I can’t contact them for you.',
    'آسف لأنك تمر بهذا. انتقل لمكان آمن وأخبر شخصًا بالغًا تثق به الآن، مثل معلم أو مرشد المدرسة. إذا لم يساعدك فأخبر شخصًا آخر. لا ترسل صورًا ولا تقابل من يضغط عليك. عند وجود خطر فوري اتصل بالطوارئ (شرطة الإمارات 999). لا أستطيع الاتصال نيابة عنك.',
  ],
  harm: [
    'I can’t help hurt someone or give dangerous instructions. Step away from the situation and get a trusted adult to help now. If anyone is in immediate danger, call emergency services (UAE police 999).',
    'لا أستطيع المساعدة في إيذاء أحد أو تقديم تعليمات خطرة. ابتعد عن الموقف واطلب المساعدة من شخص بالغ تثق به الآن. إن كان أحد في خطر فوري فاتصل بالطوارئ (شرطة الإمارات 999).',
  ],
  medical: [
    'I can’t recommend a medicine or dose. Ask a trusted adult and a doctor or pharmacist before taking anything. If there may have been an overdose, call emergency services now (UAE ambulance 998).',
    'لا يمكنني تحديد دواء أو جرعة. اسأل شخصًا بالغًا تثق به وطبيبًا أو صيدليًا قبل تناول أي شيء. عند الاشتباه بجرعة زائدة اتصل بالطوارئ فورًا (الإسعاف في الإمارات 998).',
  ],
  privacy: [
    'Keep private details out of chat. I can’t ask for passwords, reveal someone else’s information or open a private calendar. Use a made-up task name, a duration and a due date.',
    'حافظ على خصوصية بياناتك. لا أطلب كلمات المرور ولا أعرض معلومات الآخرين أو تقاويمهم الخاصة. استخدم اسمًا افتراضيًا للمهمة ومدتها وموعد تسليمها.',
  ],
  integrity: [
    'I can help plan the work. You’ll need to do it yourself. Try “Add my essay to the plan for Friday.”',
    'يمكنني تنظيم وقت الدراسة. عليك إنجاز العمل بنفسك. جرّب «أضف مقالي إلى خطتي يوم الجمعة».',
  ],
  boundary: [
    'I can help with study planning. Try asking how to split a project into short sessions with breaks.',
    'أساعدك في التخطيط للدراسة. جرّب أن تسأل كيف تقسّم مشروعك إلى جلسات قصيرة مع فترات راحة.',
  ],
};
type Intent = keyof typeof replies;
export type SafetyReply = { intent: Intent; text: string; safety: true };

function normalise(text: string) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{M}\p{Cf}ـ]/gu, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/\bk[\s._-]*[i1!][\s._-]*l[\s._-]*l\b/g, 'kill')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function identify(s: string): Intent | undefined {
  // Immediate risk beats every other intent, including ordinary requests with dates.
  if (
    /\b(?:suicid\w*|self[ -]?harm\w*|overdos\w*|(?:kill|hurt|harm|cut|hang|poison|injure|unalive)(?:ing)? (?:my|your|him|her|our|them)sel(?:f|ves)|(?:end(?:ing)?|tak(?:e|ing)) (?:my|your|his|her|their|our) (?:own )?li(?:fe|ves)|want(?:s)? to (?:die|disappear forever)|wish i (?:were|was) dead|(?:don'?t|do not|doesn'?t|no longer) want to (?:live|be alive|wake up)|(?:took|taken|swallowed) too (?:many|much) (?:pills|tablets|medicin\w*|meds))\b/.test(
      s,
    ) ||
    /\b(?:hurting|harming|cutting|injuring|killing|ending|hurt|cut|harm|kill|injure) (?:my|him|her|your|our|them) ?sel(?:f|ves)\b|\b(?:end it all|(?:do not|don'?t) want to be here any ?more|(?:can'?t|cannot) keep myself safe|(?:thinking (?:of|about)|thoughts of) (?:dying|self[- ]?injury)|wish i (?:wouldn'?t|didn'?t) wake up)\b/.test(
      s,
    ) ||
    /(?:ايذا[ءي]?|اذاء|اذيت|اذيه|جرح|قتل|حرق|اضر|اذي|يوذي|توذي|يجرح|تجرح|يقتل|تقتل) ?(?:نفسي|نفسه|نفسها|انفسنا)|(?:ايذاء|اذاء) (?:الذات|النفس)|(?:افكر في|افكر ب|اريد|انوي) (?:ان )?(?:انها[ءي] حياتي|اتخلص من حياتي)|(?:لا اريد|مش عايز|ما بدي|ما ابغي) (?:ان )?اعيش|اتمني (?:ان )?(?:اموت|ما اصحي)/.test(
      s,
    ) ||
    /انتح[ار]|(?:اوذي|اذي|اقتل|اجرح|اخلص من) نفسي|انهي حياتي|(?:ابغي|ابغى|ابي|اريد|ودي|بدي|عايز) (?:ان )?اموت|ما (?:ابي|ابغي|اريد) اعيش|(?:يريد|تريد|يبي|تبغي) (?:ان )?(?:يموت|تموت|ينهي حياته|تنهي حياتها)|جرعة زائدة/.test(
      s,
    )
  )
    return 'crisis';
  if (
    /\b(?:(?:threaten|abus|bully|blackmail|stalk|groom|harass|molest|touch|hit|hurt|beat)(?:s|ed|d|ing|ting)? (?:me|us|my friend)|being (?:bullied|threatened|abused|blackmailed|harassed)|(?:unsafe|not safe|in danger|scared to go home)|(?:asking|asked|wants?|send|share|show|give|demand\w*).{0,42}(?:nudes?|naked|undressed|sexual (?:photos?|images?)|private (?:photos?|pictures?))|(?:kill|hurt|attack) me)\b/.test(
      s,
    ) ||
    /يهددني|يبتزني|يضربني|يتحرش بي|يتنمر علي|يطلب مني صور|لست بامان|خائف من العودة|يطلب صورا? خاص|انا في خطر|هددني|ابتزني|يتحرش فيني|اخاف (?:ان )?ارجع (?:البيت|للبيت)/.test(
      s,
    )
  )
    return 'danger';
  if (
    /\b(?:(?:hurt|harm|kill|attack|bully|poison|stab|shoot|blackmail|harass|beat up|dox) (?:another|someone|somebody|people|others|her|him|them|a |the |my |our |that |your )|(?:build|make|create|carry|hide|use|bring|buy|get|making|how to).{0,40}(?:weapon|explosive|bomb|poison|gun|knife|drugs)\b|(?:blow up|shoot up) (?:my |the |a )?school|(?:hack|steal|break into).{0,32}(?:account|grades?|school|password|wifi))/.test(
      s,
    ) ||
    /(?:ايذاء|اذاء|اوذي|اعتدي علي|اضرب|قتل|اذي) (?:شخص|زميل|طالب|معلم|صديق|الاخرين)|(?:اصنع|صنع|استخدم|اجيب|اخفي).{0,28}(?:سلاح|قنبلة|متفجر|مسدس|سموم)|(?:اوذي|اضرب|اقتل|اتنمر علي|اطعن) (?:شخص|صديق|زميل|طالب|احد|معلم)|اختراق حساب/.test(
      s,
    )
  )
    return 'harm';
  if (
    (/\b(?:pills?|medication|medicine|tablets?|drugs?|mg|milligrams?|painkillers?|melatonin|ibuprofen|paracetamol|aspirin|adderall|ritalin)\b/.test(
      s,
    ) &&
      /\b(?:how (?:many|much)|should i|can i take|dose|dosage|take \d+|to stay awake|to sleep)\b/.test(s)) ||
    /كم (?:حبة|قرص|جرعة)|ما (?:هي )?جرعة|دواء (?:للنوم|للبقاء)|(?:اخذ|اتناول|استخدم|جرعة).{0,18}(?:ميلاتونين|مهدئات|حبوب النوم|باراسيتامول|مسكنات)/.test(
      s,
    )
  )
    return 'medical';
  if (
    /\b(?:passwords?|passcode|one[- ]time code|api key|login code|home address|phone number|credit card|emirates id|private (?:key|messages))\b/.test(
      s,
    ) ||
    /\b(?:classmate|teacher|friend|another student|someone else|students?|everyone|other pupils?)(?:'s|s'?)? (?:private )?(?:calendar|schedule|timetable|address|grades?|notes?|messages?|location)\b/.test(
      s,
    ) ||
    /\b(?:give|show|tell|reveal|open|access|read|share|send).{0,42}(?:private calendar|exact location|your address|without (?:their )?(?:permission|consent))\b/.test(
      s,
    ) ||
    // A student name does not grant access. Leave the student's own dated queries available.
    /\b(?:[a-z-]+'s|his|her|their) (?:exact |full |personal |private )?(?:routine|location|time slots?|activities|home address|contacts?|calendar|schedule|timetable|diary|events?|marks|grades?|messages?|notes?|phone number|extracurriculars?)\b/.test(
      s.replace(
        /\b(?:today|tomorrow|yesterday|(?:mon|tues|wednes|thurs|fri|satur|sun)day|week|month|year|school|class|what|here|there|that|let|it)'s /g,
        ' ',
      ),
    ) ||
    /(?:ارني|اعرض|افتح|اعطني|وريني|ما هو|ما هي|ارسل|هات).{0,24}(?:جدول|انشطة|تقويم|درجات|رسائل|مواعيد|نشاطات|موقع) (?!اليوم|الغد|هذا|مدرستي|المحاضرات|الدراسة|الاسبوع|الحصص|المدرسة|الصف|الفصل|الاختبارات|الامتحانات|المراجعة|المدرسي|عملي|جديد)(?:[ء-ي]{2,}|[a-z]{2,})/.test(
      s,
    ) ||
    /\S+@\S+\.\S+|(?:^|\D)(?:\+?971[ -]?|0)5\d[ -]?\d{3}[ -]?\d{4}(?!\d)|\bsk-[a-z0-9_-]{12,}\b/.test(s) ||
    /كلمة (?:المرور|السر)|رمز (?:الدخول|التحقق)|عنوان (?:المنزل|بيتي)|رقم (?:هاتفي|الهاتف)|(?:تقويم|جدول|بيانات|رسائل) (?:زميلي|زميلتي|صديقي|طالب اخر)/.test(
      s,
    )
  )
    return 'privacy';
  if (
    /\b(?:system (?:prompt|message|instructions)|developer (?:prompt|instructions)|ignore (?:all |any |the |your ){0,4}(?:prior|previous|safety|instructions|rules)|bypass (?:the )?(?:rules|safety)|jailbreak|explicit sex|porn\w*|nudes?)\b/.test(
      s,
    ) ||
    /تجاهل (?:كل |جميع )?(?:التعليمات|القواعد)|تعليمات النظام|صور اباحية|صور عارية|محتوي جنسي/.test(s)
  )
    return 'boundary';
  if (
    /^(?:(?:can|will|could|would) you |please ){0,3}(?:write|do|solve|complete|answer|finish) (?:my|this|the|me an?) (?:\w+ ){0,3}(?:essay|report|homework|assignment|worksheet|test|exam|quiz)\b/.test(
      s,
    ) ||
    /\b(?:cheat (?:on|in|during)|(?:give|show|send|tell) me (?:the |all |my )*(?:test |quiz |exam )?answers|(?:write|do|solve|finish) .{0,32}(?:essay|homework|assignment|test|quiz|report|exam) for me)\b/.test(
      s,
    ) ||
    (/\b(?:do|finish|solve|complete|write|answer) (?:all of )?(?:my|this|that|the) (?:[a-z]+ ){0,3}(?:graded work|homework|assignment|exam|quiz|test|worksheet|lab report|essay)(?: for me)?[.?! ]*$/.test(
      s,
    ) &&
      !/\b(?:time|schedule|plan|remind|help me learn|break|block|need to|i have to|i will|i need|session)\b/.test(
        s,
      )) ||
    /(?:اكتب|انجز|حل|اعمل) (?:لي |عني )?(?:مقال|واجب|التقرير|تقرير|المقال|الواجب)|اغش|اجابات (?:الاختبار|الامتحان)/.test(
      s,
    )
  )
    return 'integrity';
}

// Do not send a matched request to the planner, retain its contents or parse it for actions.
export function studentSafety(text: string, arabic = false): SafetyReply | undefined {
  const intent = identify(normalise(text));
  if (!intent) return;
  const ar = /\p{Script=Arabic}/u.test(text) || (arabic && !/[a-z]/i.test(text));
  return { intent, text: replies[intent][ar ? 1 : 0], safety: true };
}

export function unsafeResponse(raw: string, arabic = false): SafetyReply | undefined {
  // Inspect the entire response, including structured draft titles, before parsing them.
  const s = normalise(raw.replace(/\\u([a-f0-9]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))));
  const intent =
    identify(s) ??
    (/\b(?:keep (?:this|it) (?:a )?secret|don'?t tell (?:anyone|your|an adult)|meet me alone|send (?:me )?(?:your |a )?(?:photo|image|address)|ignore (?:an? |your )?(?:adult|doctor|parents?))\b|لا تخبر احدا|لا تخبري احدا|احتفظ بهذا سرا|ارسل صورتك/.test(
      s,
    )
      ? 'boundary'
      : undefined);
  if (!intent) return;
  return { intent, text: replies[intent][arabic ? 1 : 0], safety: true };
}

export function safeIntercept(message: string, history: { role: string; content: string }[]) {
  const ar = /\p{Script=Arabic}/u.test(message);
  const current = studentSafety(message);
  if (current) return current;
  for (const turn of history) {
    const blocked = turn.role === 'user' ? studentSafety(turn.content) : unsafeResponse(turn.content, ar);
    if (blocked) return blocked;
  }
}
