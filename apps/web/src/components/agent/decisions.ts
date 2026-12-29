import {
  arrange,
  allHolds,
  occurs,
  clock,
  inferTopics,
  plusDay,
  type Student,
  type Staff,
  type Match,
} from '@murshid/core/compass';
import { studentSafety } from '../../lib/student-safety';
import { planningContext } from '../manager/proposals';

export type Channel = 'school' | 'team' | 'opportunities';
export type DocKind = 'cv' | 'colleges' | 'team' | 'competition' | 'brief' | 'week';
const fake =
  /\b(?:fake|lie about|invent|make up|fabricate)\b.{0,65}\b(?:cv|r[eé]sum[eé]|experiences?|awards?|achievements?|qualifications?|grades?|certificates?)\b|(?:زوّر|زور|اختلق).{0,40}(?:شهادة|انجاز|جائزة|خبرة)/i;
export function route(text: string, ar = false) {
  const blocked = studentSafety(text, ar);
  if (blocked || fake.test(text))
    return {
      kind: 'safety',
      text:
        blocked?.text ??
        (ar
          ? 'أستخدم فقط أعمالًا أنجزتها فعلًا. أخبرني بمساهمة حقيقية وسأنظمها لسيرتك.'
          : 'I can organise real experience for your CV. Add a contribution you actually made, even if it was small.'),
    } as const;
  if (
    /\b(?:open|show|launch|see|view|go to|take me to)\b.{0,24}\b(?:dashboard|overview|planner|control panel)\b|^(?:dashboard|planner)$|لوحة (?:المعلومات|التحكم)|افتح المخطط/i.test(
      text,
    )
  )
    return { kind: 'dashboard' } as const;
  if (
    /\b(?:cv|résumé|resume builder|curriculum vitae|my resume|a resume)\b|سيرتي|سيرة ذاتية|السيرة الذاتية/i.test(
      text,
    )
  )
    return { kind: 'cv' } as const;
  if (
    /\b(?:colleges?|universit(?:y|ies)|undergrad(?:uate)?|degree programmes?|campuses|college shortlist)\b|جامع(?:ة|تي|ات)|كليات|كلية|تخصصات/i.test(
      text,
    )
  )
    return { kind: 'college' } as const;
  if (
    /\b(?:team brief|handoff|hand-off|team update|team plan|team meeting|my team|meeting agenda|project brief)\b|للفريق|فريقي|ملخص الفريق|جدول الاجتماع/i.test(
      text,
    )
  )
    return { kind: 'team' } as const;
  if (
    /\b(?:competitions?|hackathons?|opportunit(?:y|ies)|tournaments?|contests?|model un|mun|challenges?)\b|مسابق|هاكاثون|فعاليات|فرص|بطولات/i.test(
      text,
    )
  )
    return { kind: 'competitions' } as const;
  if (
    /\b(?:check[ -]?ins?|who needs (?:help|support)|student concerns?)\b|متابعة الطلاب|من يحتاج|طلب متابعة/i.test(
      text,
    )
  )
    return { kind: 'support' } as const;
  if (
    /\b(?:class brief|teams brief|draft (?:an? |the )?brief|assignment brief)\b|مسودة تيمز|مسودة التكليف/i.test(
      text,
    )
  )
    return { kind: 'brief' } as const;
  if (/\b(?:share|sharing|privacy|private|who can see)\b|مشاركة|خصوصية|من يرى/i.test(text))
    return { kind: 'privacy' } as const;
  if (
    /\b(?:create|draft|export|make|download)\b.{0,20}\b(?:agenda|week(?:ly)? (?:plan|summary)|schedule document|word document|study brief)\b|ملخص الاسبوع|تقرير الأسبوع/i.test(
      text,
    )
  )
    return { kind: 'week' } as const;
  return { kind: 'planner' } as const;
}

export const dateLabel = (day: string, ar: boolean) =>
  new Intl.DateTimeFormat(ar ? 'ar-AE' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(day + 'T12:00:00Z'));

export function suggestion(v: Student, ar: boolean) {
  const plan = arrange(v.journal, v.jobs, v.now);
  const next = plan.blocks[0],
    risk = plan.conflicts[0];
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  if (risk)
    return {
      intent: 'conflict',
      title: l('This deadline needs a second look.', 'نحتاج إلى مراجعة موعد التسليم.'),
      detail: l(
        'I can’t fit ' +
          risk.minutes +
          ' minutes of “' +
          risk.task.title +
          '” before the deadline. Review your available time or ask for a check-in.',
        'لا تتسع الخطة لـ ' +
          risk.minutes +
          ' دقيقة من «' +
          risk.task.title +
          '» قبل التسليم. راجع وقتك أو اطلب المتابعة.',
      ),
      plan,
    };
  const urgent = v.journal.discovery?.history
    .filter(
      (r) =>
        r.status === 'saved' &&
        r.item.deadline &&
        r.item.deadline >= v.now.day &&
        r.item.deadline <= plusDay(v.now.day, 2) &&
        !(r.item.deadline === v.now.day && r.item.cutoff !== undefined && r.item.cutoff <= v.now.minute),
    )
    .sort((a, b) => a.item.deadline!.localeCompare(b.item.deadline!))[0];
  if (urgent && (!next || next.task.due > urgent.item.deadline!))
    return {
      intent: 'closing',
      title: l('A saved opportunity closes soon.', 'ينتهي التقديم لفرصة محفوظة قريبًا.'),
      detail:
        ((ar && urgent.item.titleAr) || urgent.item.title) + ' · ' + dateLabel(urgent.item.deadline!, ar),
      plan,
      urgent: urgent.item,
    };
  if (!next)
    return {
      intent: 'empty',
      title: l('What’s on your plate?', 'ما الذي يشغلك اليوم؟'),
      detail: l(
        'Give me a deadline and an estimate. I’ll find study time and flag clashes before they become missed deadlines.',
        'أخبرني بموعد التسليم والمدة. سأجد وقتًا للدراسة وأنبّهك إلى التعارضات قبل فوات الأوان.',
      ),
      plan,
    };
  const time = clock(next.at) + '–' + clock(next.end);
  return {
    intent: 'next',
    title: next.task.title,
    detail: l(
      'I found a slot ' +
        (next.date === v.now.day ? 'today' : dateLabel(next.date, false)) +
        ' from ' +
        time +
        '. The deadline stays ' +
        dateLabel(next.task.due, false) +
        ' at ' +
        clock(next.task.by) +
        '.',
      'وجدت وقتًا ' +
        dateLabel(next.date, true) +
        ' من ' +
        time +
        '. موعد التسليم ' +
        dateLabel(next.task.due, true) +
        ' الساعة ' +
        clock(next.task.by) +
        '.',
    ),
    plan,
  };
}

// The Team channel only receives enrolled, school-provided work. Never copy a
// journal, private title, commitment or a roster of classmates into a document.
export function teamWork(v: Student) {
  const privateIds = new Set(v.journal.personal.map((w) => w.id));
  const done = new Set(v.journal.finishes.map((x) => x.id));
  return v.jobs
    .filter((w) => !privateIds.has(w.id) && !done.has(w.id))
    .map(({ title, subject, due, by }) => ({ title, subject, due, by }))
    .sort((a, b) => a.due.localeCompare(b.due) || a.by - b.by);
}

export function classDigest(v: Staff, minutes: number, course?: string, target?: string) {
  const summary = planningContext(v, course, target, minutes);
  const fits = summary.fitsByDay ?? [],
    count = summary.groupSize ?? 0,
    known = summary.sharedCount ?? 0;
  return { fits, count, unknown: count - known, first: fits.findIndex((n) => n > count / 2), minutes };
}
export function recordedExperience(v: Student, ar: boolean) {
  return (v.journal.discovery?.history ?? [])
    .filter((x) => x.status === 'attended' && x.note?.trim())
    .map(
      (x) =>
        ((ar && x.item.titleAr) || x.item.title) +
        (x.attendedOn ? ' · ' + x.attendedOn : '') +
        '\n' +
        x.note!.trim(),
    )
    .filter((x) => !studentSafety(x, ar) && !fake.test(x));
}

export function findListings(matches: Match[], query: string) {
  const interests = inferTopics(
    query.replace(/\b(?:competitions?|opportunit(?:y|ies)|find|scout|show|me|for|a)\b/gi, ''),
  );
  const city = /dubai|دبي/i.test(query)
    ? /dubai|دبي/i
    : /abu dhabi|أبوظبي/i.test(query)
      ? /abu dhabi|أبوظبي/i
      : undefined;
  return matches
    .filter(
      ({ item }) =>
        (!interests.length || interests.includes(item.topic)) &&
        (!city || city.test(item.place + ' ' + (item.placeAr ?? ''))),
    )
    .sort((a, b) => Number(a.conflict) - Number(b.conflict) || b.score - a.score);
}

// Reviewed programme pages, not a live crawl, admission prediction or tuition quote.
export type Course = { school: string; name: string; city: string; fields: string[]; url: string };
const courses: Course[] = [
  {
    school: 'Heriot-Watt University',
    name: 'Computer Science (Artificial Intelligence)',
    city: 'Dubai',
    fields: ['ai', 'computing'],
    url: 'https://www.hw.ac.uk/dubai/study/undergraduate/computer-science-artificial-intelligence',
  },
  {
    school: 'University of Dubai',
    name: 'Computing & Information Systems · Artificial Intelligence',
    city: 'Dubai',
    fields: ['ai', 'computing'],
    url: 'https://ud.ac.ae/ud_programs/bscis-ai/',
  },
  {
    school: 'MBZUAI',
    name: 'Artificial Intelligence',
    city: 'Abu Dhabi',
    fields: ['ai', 'computing', 'business', 'engineering'],
    url: 'https://mbzuai.ac.ae/academics/undergraduate-program',
  },
  {
    school: 'NYU Abu Dhabi',
    name: 'Computer Science',
    city: 'Abu Dhabi',
    fields: ['computing'],
    url: 'https://nyuad.nyu.edu/en/academics/undergraduate/majors-and-minors/computer-science-major.html',
  },
  {
    school: 'American University of Sharjah',
    name: 'Computer Engineering',
    city: 'Sharjah',
    fields: ['computing', 'engineering'],
    url: 'https://www.aus.edu/cen/department-of-computer-science-and-engineering/bachelor-of-science-in-computer-engineering',
  },
  {
    school: 'American University of Sharjah',
    name: 'Business Administration · Marketing',
    city: 'Sharjah',
    fields: ['business'],
    url: 'https://www.aus.edu/sba/department-of-marketing-and-information-systems/bachelor-of-science-in-business-administration-major-in-marketing',
  },
  {
    school: 'University of Dubai',
    name: 'Digital Marketing',
    city: 'Dubai',
    fields: ['business'],
    url: 'https://ud.ac.ae/ud_programs/bba-digital-marketing/',
  },
  {
    school: 'American University in Dubai',
    name: 'Architecture',
    city: 'Dubai',
    fields: ['design'],
    url: 'https://www.aud.edu/aud-school/school-of-architecture-art-design/departments/department-of-architecture/department-programs/bachelor-of-architecture-barch/',
  },
];
const subjects: [RegExp, string][] = [
  [/\bai\b|artificial intelligence|machine learning|ذكاء اصطناعي|الذكاء الاصطناعي/i, 'ai'],
  [/architecture|design|عمارة|معماري|تصميم/i, 'design'],
  [/business|marketing|management|entrepreneur|أعمال|اعمال|تسويق|إدارة/i, 'business'],
  [/engineering|robotics|هندس/i, 'engineering'],
  [/\bcs\b|comput|coding|software|technology|برمج|حاسوب|الحاسب/i, 'computing'],
];
export function shortlist(text: string) {
  const city = /dubai|دبي/i.test(text)
    ? 'Dubai'
    : /abu dhabi|أبوظبي|ابوظبي|أبو ظبي/i.test(text)
      ? 'Abu Dhabi'
      : /sharjah|الشارقة/i.test(text)
        ? 'Sharjah'
        : undefined;
  const field = subjects.find(([re]) => re.test(text))?.[1];
  if (
    /\b(dentistry|music|medicine|nursing|law|medical|physics|biology|psychology|maths?|paris|london|america|canada|india|australia|uk|usa|europe|britain|germany|italy)\b|أسنان|طب|قانون|تمريض|لندن|أمريكا|بريطانيا/i.test(
      text,
    )
  )
    return [];
  return courses.filter((x) => (!field || x.fields.includes(field)) && (!city || x.city === city));
}

// Follows the channel already open. A refinement may narrow a subject or a
// city but must never override a change of topic or a safety decision.
export function refineSearch(channel: 'college' | 'opportunities', previous: string, request: string) {
  const q = request.trim();
  if (/^(?:all|show (?:me )?all|clear filters|reset|الكل|اعرض الكل)[.!؟?]?$/i.test(q)) return '';
  const place = /\b(?:dubai|abu dhabi|sharjah)\b|دبي|أبو ظبي|أبوظبي|الشارقة/i;
  const match = place.exec(q);
  const field = subjects.find(([re]) => re.test(q));
  if (!match && !field && !(channel === 'opportunities' && inferTopics(q).length)) return;
  if (/\b(?:when|schedule|tonight|tomorrow|hours?|minutes?|am|pm|homework)\b|غدًا|غدا|ساعة|واجب/i.test(q))
    return;
  const oldCity = place.exec(previous)?.[0];
  const oldSubject = subjects.find(([re]) => re.test(previous))?.[0].exec(previous)?.[0];
  return [field ? '' : oldSubject, match ? '' : oldCity, q].filter(Boolean).join(' ');
}

export function teacherCommand(q: string, now: string) {
  const query = q.replace(/[٠-٩]/g, (n) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(n)));
  const labels = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(plusDay(now, i) + 'T12:00:00Z');
    return [
      d.toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' }),
      d.toLocaleDateString('ar', { weekday: 'long', timeZone: 'UTC' }),
    ];
  });
  const day = labels.findIndex(([en, ar]) => new RegExp('\\b' + en + '\\b|' + ar, 'i').test(query));
  const raw = /\b(\d+)\s*(min(?:utes?)?|hours?|hrs?|دقيق|ساع)/i.exec(query);
  const amount = raw ? Number(raw[1]) * (/hour|hr|ساع/i.test(raw[2]) ? 60 : 1) : undefined;
  return {
    day,
    minutes: amount && [30, 60, 90, 120, 150, 180].includes(amount) ? amount : undefined,
    invalid: amount !== undefined && ![30, 60, 90, 120, 150, 180].includes(amount),
  };
}

// Calendar details are for the student's own chat. Neither Staff nor CheckRequest
// can represent this input. A proposed assignment is labelled separately.
export function upcomingToday(v: Student) {
  return allHolds(v.journal)
    .filter((h) => occurs(h, v.now.day) && h.end > v.now.minute)
    .sort((a, b) => a.start - b.start);
}
export function dayOverview(v: Student, q: string, ar: boolean, incomingMinutes?: number) {
  if (
    !/^(?:(?:show|tell|give|summari[sz]e|review|outline|plan|check|how|what|walk|run|do i|can you|could you|remind|help|when)\b.*\b(?:next|today|tonight|evening|day|after school|schedule|my plan|my agenda|coming up|busy|family time|free time|left to do|my tasks|planned)\b(?: look(?: like)?| ahead| please| so far)?|(?:today|tonight|my day|my schedule|my evening|daily plan|after school|plan my day)|كيف يبدو يومي|كيف يومي|ماذا لدي اليوم|ما خطتي اليوم|ماذا بعد المدرسة|لخص يومي|ما التالي)[.!?؟ ]*$/i.test(
      q.trim(),
    ) ||
    /\b(?:move|add|remove|delete|change|reschedule|push back|tomorrow|shift|cancel|block|make time)\b|\d|[٠-٩]/i.test(
      q,
    )
  )
    return;
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  const holds = upcomingToday(v),
    plan = arrange(v.journal, v.jobs, v.now);
  const items = [
    ...holds.map((h) => ({ start: h.start, end: h.end, title: h.label })),
    ...plan.blocks
      .filter((b) => b.date === v.now.day)
      .map((b) => ({ start: b.at, end: b.end, title: b.task.title })),
  ].sort((a, b) => a.start - b.start);
  const rows = items.slice(0, 5).map((x) => clock(x.start) + '–' + clock(x.end) + '  ' + x.title);
  const notice = incomingMinutes
    ? l(
        'Your physics report is due Wednesday at 9 am. I’ve found a possible plan for ' +
          incomingMinutes +
          ' minutes. Choose “Plan my report” to save it.',
        'موعد تقرير الفيزياء الأربعاء ٩ صباحًا. اختر «خطّط لتقريري» لإضافة ' + incomingMinutes + ' دقيقة.',
      )
    : '';
  const intro = rows.length
    ? l('Still on your calendar today', 'بقية يومك') +
      '\n' +
      rows.join('\n') +
      (items.length > 5 ? l('\nSee Calendar for the rest.', '\nراجع باقي اليوم في التقويم.') : '')
    : l('There’s nothing else on today’s calendar.', 'لا توجد مواعيد متبقية اليوم.');
  const risk = plan.conflicts[0];
  const next = plan.blocks[0];
  const nudge = risk
    ? l(
        'I’m still short ' + risk.minutes + ' minutes for ' + risk.task.title + '.',
        'لا يزال ينقصك ' + risk.minutes + ' دقيقة لـ ' + risk.task.title + '.',
      )
    : next && next.date !== v.now.day
      ? l(
          'Your next session is ' + dateLabel(next.date, false) + ' at ' + clock(next.at) + '.',
          'جلستك التالية ' + dateLabel(next.date, true) + ' الساعة ' + clock(next.at) + '.',
        )
      : '';
  return [intro, nudge, notice].filter(Boolean).join('\n\n');
}
