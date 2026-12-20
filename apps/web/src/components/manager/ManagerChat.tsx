import { Clay } from '@murshid/design/learning';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, LockKeyhole, Square, Volume2, VolumeX, X } from 'lucide-react';
import { arrange, clock, live, plusDay, inferTopics, type Student } from '@murshid/core/compass';
import { requestAI, isPlanLookup, routeMessage, type Mode, type Turn } from '@/lib/manager-ai';
import VoiceTyping from './VoiceTyping';
import { CRISIS, HARMED, LOW, expand, readEvent, tidyLabel } from './events';
import { Glyph, useDesk, stamp } from './workspace-kit';
import { output } from './StudentBoard';
import { dueText, skill, titleOf } from './discovery';
import { markStep } from './onboarding';
type Line = { model?: string; text: string; mine?: boolean; undo?: string; pick?: string; help?: boolean; offer?: string };
function next(v: Student, ar: boolean) {
  const { blocks } = arrange(v.journal, v.jobs, v.now);
  return blocks.map(
    (x) => x.task.title + ' · ' + stamp(x.date, ar) + ' · ' + clock(x.at) + '–' + clock(x.end),
  );
}
const weekdays = [
  /\b(?:sunday|sun)\b|الأحد|الاحد/,
  /\b(?:monday|mon)\b|الإثنين|الاثنين/,
  /\b(?:tuesday|tue|tues)\b|الثلاثاء/,
  /\b(?:wednesday|wed)\b|الأربعاء/,
  /\b(?:thursday|thu|thurs)\b|الخميس/,
  /\b(?:friday|fri)\b|الجمعة/,
  /\b(?:saturday|sat)\b|السبت/,
];
const plainTime = (m: number) => clock(m);
const ALOUD = 'murshid:read-aloud';
/** Read text aloud with the browser's own voices (no network, no tokens). Arabic text gets an Arabic voice when one exists. */
function say(text: string, done: () => void) {
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[•·]/g, ', '));
  const arabic = /[\u0600-\u06FF]/.test(text);
  u.lang = arabic ? 'ar-AE' : 'en-GB';
  const voice = synth.getVoices().find((x) => x.lang.toLowerCase().startsWith(arabic ? 'ar' : 'en'));
  if (voice) u.voice = voice;
  u.rate = 1;
  u.onend = done;
  u.onerror = done;
  synth.speak(u);
}
const named = (name: string, text: string) =>
  new RegExp('\\b' + name.split(' ')[0].replace(/[^\p{L}]/gu, '') + '\\b', 'iu').test(text);

const join = (xs: string[], and: string) =>
  xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' ' + and + ' ' + xs[xs.length - 1];
function when(day: string, today: string, ar: boolean, l: (en: string, ar: string) => string) {
  if (day === today) return l('today', 'اليوم');
  if (day === plusDay(today, 1)) return l('tomorrow', 'غدًا');
  return stamp(day, ar);
}
export default function ManagerChat({ hide, start = '', started }: { hide: () => void; start?: string; started?: () => void }) {
  const { view: v, l, ar, send, open, go, feed } = useDesk();
  const [msg, type] = useState(''),
    [lines, add] = useState<Line[]>([]),
    [code, setCode] = useState(''),
    [entry, setEntry] = useState(''),
    [unlocking, showUnlock] = useState(false),
    [mode, choose] = useState<Mode>('auto'),
    [failure, fail] = useState(''),
    [dictating, setDictating] = useState(false),
    [busy, wait] = useState(false),
    [speech, setSpeech] = useState(false),
    [aloud, setAloud] = useState(false),
    [speaking, setSpeaking] = useState(-1);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    setSpeech(true);
    try {
      setAloud(localStorage.getItem(ALOUD) === '1');
    } catch {}
    window.speechSynthesis.getVoices();
    return () => window.speechSynthesis.cancel();
  }, []);
  function listen(i: number, text: string) {
    if (speaking === i) {
      window.speechSynthesis.cancel();
      setSpeaking(-1);
      return;
    }
    setSpeaking(i);
    say(text, () => setSpeaking((now) => (now === i ? -1 : now)));
  }
  useEffect(() => {
    // a question typed on Today: run it as soon as the chat opens
    if (!start) return;
    started?.();
    void run(start);
  }, [start]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const last = lines.length - 1;
    if (speech && aloud && last >= 0 && !lines[last].mine && lines[last].text) listen(last, lines[last].text);
  }, [lines.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const history = useRef<Turn[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const remote = !!code;
  const pending = busy || dictating;
  const errors: Record<string, string> = {
    locked: l('That test code didn’t work. Try again.', 'رمز الاختبار غير صحيح. حاول مرة أخرى.'),
    daily_limit: l('Daily test limit reached. Try again after midnight UTC.', 'بلغت حد الاختبار اليومي. حاول بعد منتصف الليل بتوقيت UTC.'),
    mic: l('Microphone unavailable. Check permission or choose an audio file.', 'تحقق من إذن الميكروفون أو اختر ملفاً صوتياً.'),
    size: l('Choose a clip up to 45 seconds and 8 MB.', 'اختر مقطعاً حتى ٤٥ ثانية و٨ ميغابايت.'),
    empty: l('No clear response. Try again.', 'لم يصل رد واضح. حاول مرة أخرى.'),
    long: l('That transcript is too long. Try a shorter clip.', 'النص طويل جداً. جرّب مقطعاً أقصر.'),
  };
  function lock() {
    setCode('');
    setEntry('');
    showUnlock(false);
    fail('');
    history.current = [];
  }
  async function unlock() {
    if (pending || !entry.trim()) return;
    wait(true);
    fail('');
    try {
      const value = entry.trim();
      if (!/^[A-Za-z0-9_-]{22,64}$/.test(value)) throw Error('locked');
      if (!(await requestAI(value, { check: true })).unlocked) throw Error('locked');
      setCode(value);
      setEntry('');
      showUnlock(false);
      input.current?.focus();
    } catch (e) {
      fail(e instanceof Error ? e.message : 'unavailable');
    } finally {
      wait(false);
    }
  }
  const log = useRef<HTMLDivElement>(null);
  const student = v.role === 'student';
  const prompt = l('What’s next?', 'ما التالي؟');
  const first = v.role === 'student' ? arrange(v.journal, v.jobs, v.now).blocks[0] : undefined;
  const example = l('Dinner tomorrow at 6 pm', 'عشاء غدا الساعة 6 مساء');
  const firstQuestion = first
    ? l('What should I do first?', 'بماذا أبدأ؟')
    : prompt;
  const suggestions = student
    ? [example, firstQuestion, l('Football moved to Wednesday 5 pm', 'التمرين انتقل إلى الأربعاء 5 مساء'), l('Find opportunities', 'اكتشف الفرص')]
    : [
        l('Who needs support?', 'من يحتاج للدعم؟'),
        l('How many can fit 60 minutes by Thursday?', 'كم طالب يستطيع 60 دقيقة قبل الخميس؟'),
        l('Compare deadlines', 'قارن المواعيد'),
      ];
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines, busy]);
  function reply(text: string, undo?: string) {
    add((old) => [...old, { text, undo }]);
  }
  /** Keep the free stretch of a day as rest, replan around it and say what that means. */
  async function rest(day: string, opener: string) {
    const notes: string[] = [];
    let hold: string | undefined;
    if (v.role !== 'student') return { notes, hold };
    const from = day === v.now.day ? Math.max(v.journal.prefs.start, Math.ceil(v.now.minute / 5) * 5) : v.journal.prefs.start;
    const already = v.journal.holds.some((h) => h.date === day && h.label === l('Rest', 'راحة'));
    // rest fills the free stretch from now until the next thing she already has (dinner, training)
    // every free stretch of the evening, around what she already has (dinner, training)
    const free = arrange(v.journal, [], v.now).windows.find((w) => w.date === day);
    const spans = (free?.gaps ?? [])
      .filter((g) => g.end > from)
      .map((g) => ({ start: Math.max(g.at, from), end: Math.min(g.end, v.journal.prefs.end) }))
      .filter((g) => g.end - g.start >= 15);
    if (!spans.length || already) {
      notes.push(l(`${opener} Nothing more is planned for that time.`, `${opener} لا شيء مخطط لذلك الوقت.`));
      return { notes, hold };
    }
    const start = spans[0].start,
      until = spans[spans.length - 1].end;
    const ids: string[] = [];
    let res: Awaited<ReturnType<typeof send>> = undefined;
    for (const g of spans) {
      res = await send({ kind: 'hold', value: { label: l('Rest', 'راحة'), date: day, start: g.start, end: g.end, weekly: false } });
      if (res?.role === 'student') ids.push(res.journal.holds.at(-1)!.id);
    }
    if (res?.role !== 'student') return { notes, hold };
    hold = ids.join(',');
    const tight = arrange(res.journal, res.jobs, res.now).conflicts.filter((c) => c.task.due <= plusDay(day, 1));
    notes.push(
      day === v.now.day
        ? l(
            `${opener} I kept ${plainTime(start)}–${plainTime(until)} free tonight and spread your work over the next few days.`,
            `${opener} أبقيت ${plainTime(start)}–${plainTime(until)} الليلة فارغًا ووزعت عملك على الأيام القادمة.`,
          )
        : l(
            `${opener} I kept ${when(day, v.now.day, ar, l)} clear and moved that day’s work to other evenings.`,
            `${opener} أبقيت ${when(day, v.now.day, ar, l)} فارغًا ونقلت عمله إلى أمسيات أخرى.`,
          ),
    );
    for (const c of tight)
      notes.push(
        l(
          `${c.task.title} is due ${when(c.task.due, v.now.day, ar, l)} and still needs about ${c.minutes} minutes. Ask your ${c.task.subject} teacher for a day more, or undo this.`,
          `${c.task.title} موعده ${when(c.task.due, v.now.day, ar, l)} ويحتاج نحو ${c.minutes} دقيقة. اطلب يومًا إضافيًا من المعلم أو تراجع.`,
        ),
      );
    return { notes, hold };
  }
  async function run(said: string, quiet = false) {
    if (!said.trim() || ((pending || unlocking) && !quiet)) return;
    if (!quiet) {
      fail('');
      if (v.role === 'student') markStep(v.actor.id, 'ask');
      type('');
      wait(true);
      add((old) => [...old, { text: said, mine: true }]);
    }
    const text = expand(said);
    try {
      if (v.role === 'student' && (CRISIS.test(text) || HARMED.test(text))) {
        const hurt = CRISIS.test(text);
        add((old) => [
          ...old,
          {
            help: true,
            text: [
              hurt
                ? l('I’m really glad you told me. You don’t have to handle this on your own.', 'شكرًا لأنك أخبرتني. لست وحدك في هذا.')
                : l('I’m sorry that’s happening. It isn’t your fault, and you deserve to feel safe.', 'آسف لما يحدث. ليس ذنبك، ومن حقك أن تشعر بالأمان.'),
              l(
                'If you’re in danger right now, call \u2066999\u2069 for the police or \u2066998\u2069 for an ambulance.',
                'إن كنت في خطر الآن، اتصل بالشرطة على \u2066999\u2069 أو بالإسعاف على \u2066998\u2069.',
              ),
              hurt
                ? l(
                    'You can talk to someone for free on the UAE support line, \u2066800 4673\u2069, in Arabic or English. If someone is hurting you, the Child Protection line is \u2066116111\u2069.',
                    'يمكنك التحدث مجانًا إلى خط الدعم في الإمارات \u2066800 4673\u2069 بالعربية أو الإنجليزية. وإن كان أحد يؤذيك، فخط حماية الطفل \u2066116111\u2069.',
                  )
                : l(
                    'The UAE Child Protection line, \u2066116111\u2069, is there for anyone being hurt, threatened or pressured, at home, online or at school.',
                    'خط حماية الطفل في الإمارات \u2066116111\u2069 متاح لكل من يتعرض للأذى أو التهديد أو الضغط، في البيت أو على الإنترنت أو في المدرسة.',
                  ) +
                  (/photo|pic|image|video|nude|messag|blackmail|sextort|share|صور|يبتز|ابتزاز/i.test(text)
                    ? ' ' +
                      l(
                        'Don’t send anything they ask for, and keep the messages as proof.',
                        'لا ترسل ما يطلبونه واحتفظ بالرسائل كدليل.',
                      )
                    : ''),
              l(
                'Please tell a trusted adult today: a parent, your class teacher or the school counsellor.',
                'أخبر اليوم شخصًا بالغًا تثق به: أحد والديك أو معلم صفك أو المرشد المدرسي.',
              ),
            ].join('\n'),
          },
        ]);
        return;
      }
      if (v.role === 'student' && LOW.test(text)) {
        add((old) => [
          ...old,
          {
            help: true,
            text: [
              l(
                'That sounds really hard, and I’m glad you said it. Feeling like this doesn’t mean you’re failing.',
                'يبدو هذا صعبًا حقًا، وأنا سعيد أنك قلته. هذا الشعور لا يعني أنك فاشل.',
              ),
              l(
                'Talking to someone helps: a parent, your class teacher or the school counsellor. You can also call the UAE support line, \u2066800 4673\u2069, free, in Arabic or English.',
                'التحدث مع أحد يساعد: أحد والديك أو معلم صفك أو المرشد المدرسي. ويمكنك الاتصال بخط الدعم في الإمارات \u2066800 4673\u2069 مجانًا بالعربية أو الإنجليزية.',
              ),
              l(
                'If you’d like, I can ask your school to check in with you. I can also keep tonight free.',
                'إن أردت، أطلب من مدرستك متابعتك، ويمكنني أيضًا إبقاء الليلة فارغة.',
              ),
            ].join('\n'),
            offer: arrange(v.journal, v.jobs, v.now).blocks.some((b) => b.date === v.now.day) ? v.now.day : undefined,
          },
        ]);
        return;
      }
      // "Swimming is cancelled this Saturday, and I have the dentist Wednesday 4–5 pm": one change at a time
      if (!quiet && v.role === 'student') {
        const parts = text
          .split(/\s*(?:;|\.\s+|,?\s+and\s+(?=(?:i|i'm|i’ve|i've|my|also|then|there's|we)\b)|,\s+(?=(?:i|my|also)\b))\s*/i)
          .map((x) => x.trim())
          .filter((x) => x.length > 5);
        const dated = (x: string) =>
          weekdays.some((d) => d.test(x.toLowerCase())) || /\b(?:today|tonight|tomorrow|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b|غد|اليوم|الليلة/i.test(x);
        if (parts.length > 1 && parts.filter(dated).length > 1) {
          for (const part of parts) await run(part, true);
          return;
        }
      }
      const find =
        /\b(?:opportunit(?:y|ies)|competitions?|tournaments?|hackathons?|mun|model un|tryouts?)\b|فرص|مسابق|بطول|هاكاثون|نموذج الأمم/i.test(
          text,
        );
      const interests = inferTopics(text);
      const asking =
        /\b(?:find|look for|show|search|recommend|join|sign me up|register|apply|suggest|any|build my cv)\b|ابحث|اعرض|أرني|سجّل|سجلني|اقترح|ترشيح/i.test(
          text,
        );
      if (
        v.role !== 'student' &&
        (find || (/event|فعالية/i.test(text) && /create|publish|أضف|انشر/i.test(text)))
      ) {
        add((old) => [
          ...old,
          {
            text: l(
              'Choose an audience and entry method in Explore. Only confirmed school signups appear on your list.',
              'اختر الفئة وطريقة التسجيل في «استكشف». تظهر فقط تسجيلات المدرسة المؤكدة.',
            ),
            pick: 'explore',
          },
        ]);
        return;
      }
      if (v.role === 'student') {
        // "Chemistry test on Thursday, help me prepare" / "add an English essay due Wednesday, about 2 hours"
        {
          const low = text.toLowerCase();
          const testy = /\b(?:test|quiz|exam|mock)\b|اختبار|امتحان/.exec(low);
          const adding = /\b(?:add|due|homework|essay|assignment|project|worksheet|revise|revision|prepare|study for)\b|أضف|واجب|مشروع|مراجعة/.test(low);
          const wd = weekdays.findIndex((d) => d.test(low));
          const due =
            low.match(/\d{4}-\d\d-\d\d/)?.[0] ??
            (wd !== -1
              ? plusDay(v.now.day, (wd - new Date(v.now.day + 'T00:00Z').getUTCDay() + 7) % 7 || 7)
              : /\btomorrow\b|غد/.test(low)
                ? plusDay(v.now.day, 1)
                : null);
          const changing = /\b(?:move|moved|push|postpone|delay|later|cancel|cancelled|canceled)\b|أجّل|أجل|انقل|ألغي/.test(low);
          const question = /\?|؟|^(?:what|when|which|is|are|do|does|how|where)\b/.test(low.trim());
          const wantsPlan = /\b(?:help|prepare|revise|plan|add|study)\b|ساعد|حضّر|راجع|أضف/.test(low);
          if ((testy || adding) && due && !changing && (!question || wantsPlan) && !readEvent(text, v.now)?.exact) {
            const SUBJECTS: [RegExp, string, string][] = [
              [/\bmath(?:s|ematics)?\b|رياضيات/, 'Mathematics', 'الرياضيات'],
              [/\bphysics\b|فيزياء/, 'Physics', 'الفيزياء'],
              [/\bchem(?:istry)?\b|كيمياء/, 'Chemistry', 'الكيمياء'],
              [/\bbio(?:logy)?\b|أحياء/, 'Biology', 'الأحياء'],
              [/\benglish\b|إنجليزي/, 'English', 'الإنجليزية'],
              [/\barabic\b|عربي/, 'Arabic', 'العربية'],
              [/\bhistory\b|تاريخ/, 'History', 'التاريخ'],
              [/\bgeography\b|جغرافيا/, 'Geography', 'الجغرافيا'],
              [/\bislamic\b|إسلامية/, 'Islamic Studies', 'التربية الإسلامية'],
              [/\bfrench\b|فرنسي/, 'French', 'الفرنسية'],
              [/\bcomputer|\bcs\b|حاسوب/, 'Computer Science', 'علوم الحاسوب'],
              [/\beconomics\b|اقتصاد/, 'Economics', 'الاقتصاد'],
            ];
            const hit = SUBJECTS.find(([rx]) => rx.test(low));
            const subject = hit ? l(hit[1], hit[2]) : l('Personal', 'شخصي');
            const span = low.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h\b|minutes?|mins?|ساعة|ساعات|دقيقة)/);
            const minutes = span
              ? Math.round(Number(span[1]) * (/min|دقيقة/.test(span[2]) ? 1 : 60))
              : testy
                ? 90
                : 60;
            const kind = testy ? testy[0].charAt(0).toUpperCase() + testy[0].slice(1) : '';
            const title = testy
              ? hit
                ? l(`${hit[1]} ${kind.toLowerCase()} revision`, `مراجعة ${testy[0]} ${hit[2]}`)
                : l(`${kind} revision`, `مراجعة ${testy[0]}`)
              : tidyLabel(
                  text
                    .replace(/\b(?:please|can you|could you|add|an?|the|my|due|needs?|about|around|takes?|it|will|for|by)\b/gi, ' ')
                    .replace(/\d+(?:\.\d+)?\s*(?:hours?|hrs?|h\b|minutes?|mins?)/gi, ' ')
                    .replace(/[,?!.]/g, ' '),
                );
            if (due <= v.now.day)
              return reply(
                l(
                  `${title} is due today, so there’s no time left to plan. Tell me the date if it’s later.`,
                  `${title} موعده اليوم فلا وقت للتخطيط. أخبرني بالتاريخ إن كان لاحقًا.`,
                ),
              );
            const res = await send({
              kind: 'own',
              value: { title: title.slice(0, 100), subject, due, by: 480, minutes: Math.min(Math.max(minutes, 15), 600), url: '' },
            });
            if (res?.role !== 'student')
              return reply(l('I couldn’t add that. Try Add task.', 'تعذرت الإضافة. جرّب «إضافة مهمة».'));
            const added = res.journal.personal.at(-1);
            const plan = arrange(res.journal, res.jobs, res.now);
            const mine = plan.blocks.filter((b) => b.task.id === added?.id);
            const short = plan.conflicts.find((c) => c.task.id === added?.id);
            reply(
              l(
                `Added ${title}, due ${when(due, v.now.day, ar, l)} at 08:00, about ${minutes} minutes.` +
                  (mine.length
                    ? ` I planned it for ${mine.slice(0, 4).map((b) => when(b.date, v.now.day, ar, l) + ' ' + plainTime(b.at)).join(', ')}.`
                    : '') +
                  (short ? ` About ${short.minutes} minutes won’t fit before then.` : '') +
                  (testy ? ' Start each session with past questions, then check the mark scheme.' : ''),
                `أضفت ${title}، موعده ${when(due, v.now.day, ar, l)} الساعة 08:00، نحو ${minutes} دقيقة.` +
                  (mine.length
                    ? ` خططت له: ${mine.slice(0, 4).map((b) => when(b.date, v.now.day, ar, l) + ' ' + plainTime(b.at)).join('، ')}.`
                    : '') +
                  (short ? ` نحو ${short.minutes} دقيقة لن تتسع قبل الموعد.` : ''),
              ),
              undefined,
            );
            go('home');
            return;
          }
        }
        const event = readEvent(text, v.now);
        if (
          (find && !event?.exact) ||
          (asking && (find || interests.length || /cv|سيرتي/i.test(text))) ||
          /^(basketball|كرة السلة)$/i.test(text.trim())
        ) {
          const match = feed.ranked.find(
            (m) => (!interests.length || interests.includes(m.item.topic)) && !m.conflict,
          );
          const line = match
            ? {
                text:
                  titleOf(match.item, l) +
                  ' · ' +
                  dueText(match.item, l, ar, v.now) +
                  '\n' +
                  skill(match.item.topic, l) +
                  '\n' +
                  (match.item.route === 'roster'
                    ? l(
                        'Review the details before I put you on the school list.',
                        'راجع التفاصيل قبل أن أضيفك إلى قائمة المدرسة.',
                      )
                    : l('You’ll finish any registration with the organizer.', 'أكمل أي تسجيل لدى المنظّم.')),
                pick: match.item.id,
              }
            : {
                text: l(
                  'No new match right now. You can review saved events or change your interests in Explore.',
                  'لا توجد فرصة جديدة مناسبة حاليًا. راجع المحفوظات أو عدّل اهتماماتك في «استكشف».',
                ),
                pick: 'explore',
              };
          add((old) => [...old, line]);
          return;
        }
        const day = weekdays.findIndex((d) => d.test(text.toLowerCase()));
        const lower = text.toLowerCase();
        const target =
          day !== -1
            ? plusDay(v.now.day, (day - new Date(v.now.day + 'T00:00Z').getUTCDay() + 7) % 7 || 7)
            : /\btomorrow\b|غد/.test(lower)
              ? plusDay(v.now.day, 1)
              : null;
        const unwell =
          /\b(?:tired|exhausted|headache|sick|unwell|ill|stressed|overwhelmed?|anxious|burn(?:t|ed) out|can'?t cope|too much|no energy|fever|sleepy)\b|متعب|تعبان|مريض|صداع|ضغط|قلق|مرهق/i.test(
            text,
          );
        // "Move the proof challenge to Tuesday": start that piece of work later, never past its due date.
        const pushing = /\b(?:move|push|postpone|delay|later|start)\b|أجّل|أجل|انقل/i.test(lower);
        const alias = (w: string) => (w === 'maths' || w === 'math' ? 'mathematics' : w === 'bio' ? 'biology' : w === 'chem' ? 'chemistry' : w);
        const keys = (lower.match(/[a-z]{4,}/g) ?? [])
          .map(alias)
          .filter((w) => !/^(move|push|postpone|delay|later|start|tonight|tomorrow|today|please|could|would|have|feel|tired|maths?|with|that|this|from|into|until|work|homework)$/.test(w) || w === 'mathematics')
          .filter((w) => !weekdays.some((d) => d.test(w)));
        const task =
          pushing && target
            ? v.jobs.find(
                (t) =>
                  !v.journal.finishes.some((f) => f.id === t.id) &&
                  keys.some((w) => t.title.toLowerCase().includes(w)),
              ) ??
              v.jobs.find(
                (t) =>
                  !v.journal.finishes.some((f) => f.id === t.id) &&
                  keys.some((w) => t.subject.toLowerCase().includes(w)),
              )
            : undefined;
        if (task || unwell) {
          const notes: string[] = [];
          let hold: string | undefined;
          let offer: string | undefined;
          if (task && target) {
            if (target > task.due) {
              notes.push(
                l(
                  `${task.title} is due ${when(task.due, v.now.day, ar, l)}, so I can’t start it after that. If you need more time, ask your ${task.subject} teacher for an extension.`,
                  `${task.title} موعده ${when(task.due, v.now.day, ar, l)}، فلا يمكن البدء بعده. إن احتجت وقتًا أطول فاطلب تمديدًا من معلّم ${task.subject}.`,
                ),
              );
            } else {
              const res = await send((c) => {
                const j = c.journals[v.actor.id];
                if (j) j.later = { ...(j.later ?? {}), [task.id]: target };
              });
              if (res?.role === 'student')
                notes.push(
                  l(
                    `${task.title} now starts ${when(target, v.now.day, ar, l)}. It’s still due ${when(task.due, v.now.day, ar, l)}.`,
                    `${task.title} يبدأ الآن ${when(target, v.now.day, ar, l)}. وما زال موعده ${when(task.due, v.now.day, ar, l)}.`,
                  ),
                );
            }
          }
          if (unwell) {
            const sick = /\b(?:sick|unwell|ill|headache|fever)\b|مريض|صداع|حرارة/i.test(text);
            const opener = sick
              ? l('Sorry you’re not well.', 'سلامتك.')
              : /exam|test|امتحان|اختبار/i.test(text)
                ? l('Exam stress is normal, and you’re not behind.', 'توتر الامتحانات طبيعي، وأنت لست متأخرًا.')
                : l('That sounds like a lot.', 'يبدو هذا كثيرًا.');
            // "I'm sick, clear tomorrow": rest on the day she named; otherwise the rest of tonight.
            // Feelings alone don't rearrange anything: Murshid offers, and she decides.
            const restDay = target && !task ? target : v.now.day;
            const asked =
              /\b(?:clear|free up|lighter|rest|cancel|skip|off|break|can'?t (?:do|study|work|focus|manage))\b|أفرغ|خفف|راحة/i.test(text) ||
              (sick && !!target && !task);
            if (asked) {
              const done = await rest(restDay, opener);
              hold = done.hold;
              notes.unshift(...done.notes);
            } else {
              const { blocks } = arrange(v.journal, v.jobs, v.now);
              const tonight = blocks.filter((b) => b.date === v.now.day);
              const words = (lower.match(/[a-z]{4,}/g) ?? []).map(alias);
              const exam = v.jobs.find(
                (t) =>
                  /test|quiz|exam|revision/i.test(t.title) &&
                  !v.journal.finishes.some((f) => f.id === t.id) &&
                  words.some((w) => t.subject.toLowerCase().includes(w) || t.title.toLowerCase().includes(w)),
              );
              const sessions = exam ? blocks.filter((b) => b.task.id === exam.id).slice(0, 3) : [];
              notes.unshift(opener);
              if (exam)
                notes.push(
                  sessions.length
                    ? l(
                        `${exam.title} is due ${when(exam.due, v.now.day, ar, l)}. Your revision sessions: ${sessions.map((b) => when(b.date, v.now.day, ar, l) + ' ' + plainTime(b.at)).join(', ')}. Start each one with past questions, then check them against the mark scheme.`,
                        `${exam.title} موعده ${when(exam.due, v.now.day, ar, l)}. جلسات المراجعة: ${sessions.map((b) => when(b.date, v.now.day, ar, l) + ' ' + plainTime(b.at)).join('، ')}. ابدأ كل جلسة بأسئلة سابقة ثم قارنها بنموذج الإجابة.`,
                      )
                    : l(`${exam.title} is due ${when(exam.due, v.now.day, ar, l)}.`, `${exam.title} موعده ${when(exam.due, v.now.day, ar, l)}.`),
                );
              notes.push(
                tonight.length
                  ? l(
                      `Tonight has ${tonight.length} session${tonight.length === 1 ? '' : 's'}, until ${plainTime(tonight[tonight.length - 1].end)}. If you’d rather rest, I can keep tonight free and spread them out.`,
                      `الليلة فيها ${tonight.length} جلسات حتى ${plainTime(tonight[tonight.length - 1].end)}. إن أردت الراحة أبقي الليلة فارغة وأوزعها.`,
                    )
                  : l('Nothing is planned for tonight.', 'لا شيء مخطط لليلة.'),
              );
              if (tonight.length) offer = v.now.day;
            }
            if (sick)
              notes.push(
                l(
                  'If you feel worse, tell a parent, or the school nurse if you’re at school.',
                  'إن ساءت حالتك فأخبر أحد والديك، أو ممرضة المدرسة إن كنت في المدرسة.',
                ),
              );
            notes.push(
              l(
                'If you’d like a teacher to check in, choose “Please check in” under How’s the load. Your teachers and supervisor see only that request, and it stays open until one of them follows up.',
                'إن أردت أن يتواصل معك معلم، اختر «أحتاج دعمًا» في «كيف الضغط اليوم؟». يرى معلموك ومشرفك هذه الحالة فقط وتُمسح عند منتصف الليل.',
              ),
            );
          }
          if (notes.length) {
            add((old) => [...old, { text: notes.join('\n'), undo: hold, offer }]);
            if (!offer) go('home');
            return;
          }
        }
        if (/\b(?:cancel(?:l?ed)?|called off|is off|isn'?t on|not happening)\b|ألغي|أُلغي|ملغ/i.test(lower)) {
          const words = lower.match(/[a-z\u0600-\u06ff]{4,}/g) ?? [];
          const hold = v.journal.holds.find((h) =>
            words.some((w) => h.label.toLowerCase().includes(w) && !weekdays.some((d) => d.test(w))),
          );
          if (hold) {
            const next = (() => {
              if (target) return target;
              if (!hold.weekly) return hold.date;
              for (let i = 0; i < 7; i++) {
                const d = plusDay(v.now.day, i);
                if (d >= hold.date && (Date.parse(d) - Date.parse(hold.date)) % 604800000 === 0) return d;
              }
              return hold.date;
            })();
            const res = await send((c) => {
              const j = c.journals[v.actor.id];
              const h = j?.holds.find((x) => x.id === hold.id);
              if (!j || !h) return;
              if (h.weekly) h.skip = [...new Set([...(h.skip ?? []), next])];
              else j.holds = j.holds.filter((x) => x !== h);
            });
            if (res?.role === 'student') {
              reply(
                hold.weekly
                  ? l(
                      `${hold.label} is off ${when(next, v.now.day, ar, l)} only. That time is free for study, and the weekly slot stays.`,
                      `${hold.label} ملغى ${when(next, v.now.day, ar, l)} فقط. صار الوقت متاحًا للدراسة ويبقى الموعد الأسبوعي.`,
                    )
                  : l(
                      `Removed ${hold.label} ${when(next, v.now.day, ar, l)}. That time is free for study again.`,
                      `ألغيت ${hold.label} ${when(next, v.now.day, ar, l)} وصار الوقت متاحًا.`,
                    ),
              );
              go('home');
              return;
            }
          }
        }
        const moving = /\b(?:moved?|moving|changed?|rescheduled|shifted|now on|instead)\b|انتقل|تغير|تأجل/i.test(text);
        if (moving && v.role === 'student') {
          // "Football moved to Wednesday 5 pm": move the activity she already has, don't add another one.
          const words = text.toLowerCase().match(/[a-z\u0600-\u06ff]{4,}/g) ?? [];
          const existing = v.journal.holds.find((h) =>
            words.some((w) => h.label.toLowerCase().includes(w) && !weekdays.some((d) => d.test(w))),
          );
          if (existing && (day !== -1 || event)) {
            const date =
              day !== -1
                ? plusDay(v.now.day, (day - new Date(v.now.day + 'T00:00Z').getUTCDay() + 7) % 7 || 7)
                : event!.draft.date;
            const timed = event?.exact ? event.draft : null;
            const start = timed ? timed.start : existing.start,
              end = timed ? timed.end : existing.end;
            const before = next(v, ar);
            const result = await send((c) => {
              const j = c.journals[v.actor.id];
              const h = j?.holds.find((x) => x.id === existing.id);
              if (!h) return;
              h.date = date;
              h.start = start;
              h.end = end;
            });
            if (result?.role !== 'student')
              return reply(l('I couldn’t move that. Try again from My rhythm.', 'تعذر النقل. جرّب من إعداداتي.'));
            const moved = next(result, ar).filter((x) => !before.includes(x)).length;
            reply(
              l(
                `Moved ${existing.label} to ${when(date, v.now.day, ar, l)}${existing.weekly ? ' and every week after' : ''}, ${plainTime(start)}–${plainTime(end)}. ` +
                  (moved ? `I rearranged ${moved} study session${moved === 1 ? '' : 's'} around it.` : 'Your study plan still fits.'),
                `نقلت ${existing.label} إلى ${when(date, v.now.day, ar, l)} ${plainTime(start)}–${plainTime(end)}. ` +
                  (moved ? `أعدت ترتيب ${moved} من جلسات الدراسة.` : 'خطتك ما زالت مناسبة.'),
              ),
            );
            go('home');
            return;
          }
        }
        if (event) {
          event.draft.label = tidyLabel(event.draft.label);
          const twin = v.journal.holds.find(
            (h) =>
              h.date === event.draft.date &&
              h.start < event.draft.end &&
              event.draft.start < h.end &&
              h.label.toLowerCase() === event.draft.label.toLowerCase(),
          );
          if (twin)
            return reply(
              l(
                `${twin.label} is already in your plan ${when(twin.date, v.now.day, ar, l)}, ${plainTime(twin.start)}–${plainTime(twin.end)}. Nothing to change.`,
                `${twin.label} موجود في خطتك ${when(twin.date, v.now.day, ar, l)} ${plainTime(twin.start)}–${plainTime(twin.end)}. لا حاجة للتغيير.`,
              ),
            );
          if (!event.exact) {
            reply(l('Check the time before I move anything.', 'تحقق من الموعد قبل التعديل.'));
            open('hold', event.draft);
            return;
          }
          const before = next(v, ar);
          const result = await send({ kind: 'hold', value: event.draft });
          if (result?.role !== 'student')
            return reply(
              l('I couldn’t save that. Check the date and time.', 'تعذر الحفظ. راجع التاريخ والوقت.'),
            );
          const after = next(result, ar),
            changed = after.filter((x) => !before.includes(x));
          const gaps = arrange(result.journal, result.jobs, result.now).conflicts;
          const h = result.journal.holds.at(-1)!;
          const movedTitles = [...new Set(changed.map((x) => x.split(' · ')[0]))];
          const on = (x: typeof h) =>
            !x.skip?.includes(h.date) &&
            (x.date === h.date || (x.weekly && x.date < h.date && (Date.parse(h.date) - Date.parse(x.date)) % 604800000 === 0));
          const clash = v.journal.holds.find((x) => x.id !== h.id && on(x) && x.start < h.end && h.start < x.end);
          reply(
            l(
              `${h.label} is protected ${when(h.date, v.now.day, ar, l)}, ${plainTime(h.start)}–${plainTime(h.end)}. ` +
                (clash ? `It overlaps ${clash.label} (${plainTime(clash.start)}–${plainTime(clash.end)}), so check which one stays. ` : ''),
              `حجزت ${h.label} ${when(h.date, v.now.day, ar, l)} ${plainTime(h.start)}–${plainTime(h.end)}. ` +
                (clash ? `يتداخل مع ${clash.label} (${plainTime(clash.start)}–${plainTime(clash.end)})، فتأكد أيهما يبقى. ` : ''),
            ) +
              (movedTitles.length
                ? l(
                    `I moved ${join(
                      movedTitles.slice(0, 3).map((t) => {
                        const b = arrange(result.journal, result.jobs, result.now).blocks.find((x) => x.task.title === t);
                        return b ? `${t} to ${when(b.date, v.now.day, ar, l)} ${plainTime(b.at)}` : t;
                      }),
                      'and',
                    )}.`,
                    `نقلت ${movedTitles.slice(0, 3).join('، ')} إلى وقت فراغ آخر.`,
                  )
                : '') +
              (gaps.length
                ? '\n' +
                  gaps
                    .map((g) =>
                      l(
                        `${g.task.title} needs ${g.minutes} more minutes before it’s due. Want to move something?`,
                        `${g.task.title} يحتاج ${g.minutes} دقيقة إضافية قبل موعده.`,
                      ),
                    )
                    .join('\n')
                : movedTitles.length
                  ? ''
                  : l('Everything else still fits.', 'باقي المهام في موعدها.')),
            h.id,
          );
          go('home');
          return;
        }
        if (/^(?:(?:save|export|download)(?: my)? )?(?:pdf|calendar)|^(?:احفظ |تصدير )?(?:تقويم|pdf)/i.test(text.trim()) && !/[?؟]/.test(text)) {
          await output(v, ar, /pdf/i.test(text) ? 'pdf' : 'calendar');
          return reply(
            l(
              'Your plan is ready to download. Personal events are excluded.',
              'خطتك جاهزة للتحميل بدون المناسبات الخاصة.',
            ),
          );
        }
        if (isPlanLookup(text) || /^(what should i do first|what first|بماذا أبدأ)[?؟]?$/i.test(text.trim()) || (!remote && /next|first|start|priorit|behind|what should|what do i|tonight|this week|focus|when|plan|schedule|خطة|التالي|متى|أبدأ|ابدأ/i.test(text))) {
          const { blocks } = arrange(v.journal, v.jobs, v.now);
          const STOP = /^(what|should|first|next|start|tonight|today|this|week|focus|when|plan|planned|schedule|behind|priority|priorities|prioritise|prioritize|with|have|need|want|does|doing|there|about|from|into|tell|show|please)$/;
          const words = (text.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !STOP.test(w));
          const topic = blocks.filter((b) => words.some((w) => b.task.subject.toLowerCase().includes(w) || b.task.title.toLowerCase().includes(w)));
          const list = topic.length ? topic : blocks;
          if (!list.length)
            return reply(
              l(
                'Nothing is planned yet. Add a task or check Work for anything due soon.',
                'لا شيء مخطط بعد. أضف مهمة أو راجع العمل المستحق قريبًا.',
              ),
            );
          const b = list[0];
          const later = [...new Set(list.slice(1).map((x) => x.task.title))].filter((t) => t !== b.task.title).slice(0, 2);
          return reply(
            l(
              `Start with ${b.task.title} (${b.task.subject}), ${when(b.date, v.now.day, ar, l)} ${plainTime(b.at)}–${plainTime(b.end)}. It’s due ${when(b.task.due, v.now.day, ar, l)}${topic.length ? '' : ', the soonest of what’s left'}.` +
                (later.length ? ` After that: ${later.join(', then ')}.` : ''),
              `ابدأ بـ ${b.task.title} (${b.task.subject})، ${when(b.date, v.now.day, ar, l)} ${plainTime(b.at)}–${plainTime(b.end)}. موعده ${when(b.task.due, v.now.day, ar, l)}.` +
                (later.length ? ` بعدها: ${later.join('، ثم ')}.` : ''),
            ),
          );
        }
      } else if (v.students.some((p) => named(p.name, text))) {
        // a question about one student: answer from what that student chose to share, never more
        const p = v.students.find((p) => named(p.name, text))!;
        const status = { okay: l('is doing okay', 'بخير'), busy: l('says they’re overwhelmed', 'يشعر بالضغط'), support: l('has asked for a check-in', 'طلب متابعة'), off: l('hasn’t shared a status today', 'لم يشارك حالة اليوم') }[p.signal];
        return reply(
          l(
            `${p.name} ${status}, and has finished ${p.done} of ${p.total} school tasks. Murshid doesn’t record why a student asks for help or what they do in the evening; that’s theirs to tell you.` +
              (p.signal === 'support' || p.signal === 'busy'
                ? v.role === 'admin'
                  ? ' Open their row in Progress checks to record a follow-up.'
                  : ' The supervisor records the follow-up; you can talk to them in class.'
                : ''),
            `${p.name} ${status}، وأنجز ${p.done} من ${p.total} مهام مدرسية. لا يسجّل مرشد سبب طلب المساعدة أو ما يفعله الطالب مساءً؛ هذا له أن يخبرك به.`,
          ),
        );
      } else if (/(\d{2,3})\s*-?\s*(?:min|minutes?|دقيقة)/i.test(text) || /\b(?:fit|fits)\b|كم طالب/i.test(text)) {
        // "If I set a 60 minute worksheet for 11C due Wednesday, how many can fit it?"
        const minutes = Number(text.match(/(\d{2,3})\s*-?\s*(?:min|minutes?|دقيقة)/i)?.[1] ?? 30);
        const lower = text.toLowerCase();
        const dayIx = weekdays.findIndex((d) => d.test(lower));
        const ahead =
          dayIx !== -1
            ? (dayIx - new Date(v.now.day + 'T00:00Z').getUTCDay() + 7) % 7 || 7
            : /\btomorrow\b|غد/.test(lower)
              ? 1
              : -1;
        const course =
          v.courses.find((k) => {
            const tag = k.name.toLowerCase().split(' · ')[0];
            return lower.includes(tag);
          }) ?? v.courses.find((k) => lower.includes((k.name.split(' · ')[1] ?? '').toLowerCase())) ?? v.courses[0];
        if (!course) return reply(l('Link a class first.', 'اربط صفًا أولاً.'));
        const people = v.students.filter((p) => course.members.includes(p.id));
        const shared = people.filter((p) => p.capacity);
        const fit = (i: number) => shared.filter((p) => (p.capacity?.[i]?.minutes ?? 0) >= minutes).length;
        const goodDay = Array.from({ length: 7 }, (_, i) => i).find(
          (i) => i >= 2 && ![0, 6].includes(new Date(plusDay(v.now.day, i) + 'T00:00Z').getUTCDay()) && fit(i) >= Math.ceil(people.length * 0.8),
        );
        const lines: string[] = [];
        if (ahead >= 0 && ahead < 7)
          lines.push(
            l(
              `${course.name}: ${fit(ahead)} of ${people.length} students can fit ${minutes} minutes by ${stamp(plusDay(v.now.day, ahead), ar)}.`,
              `${course.name}: ${fit(ahead)} من ${people.length} يمكنهم إنجاز ${minutes} دقيقة قبل ${stamp(plusDay(v.now.day, ahead), ar)}.`,
            ),
          );
        lines.push(
          goodDay !== undefined
            ? l(
                `${stamp(plusDay(v.now.day, goodDay), ar)} is the first school day when at least 4 in 5 can fit it (${fit(goodDay)} of ${people.length}).`,
                `${stamp(plusDay(v.now.day, goodDay), ar)} أول يوم دراسي يستطيع فيه 4 من كل 5 إنجازها (${fit(goodDay)} من ${people.length}).`,
              )
            : l(
                `No school day this week works for 4 in 5 of them. Try less work or a date next week.`,
                `لا يوجد يوم دراسي هذا الأسبوع يناسب 4 من كل 5. جرّب عملًا أقل أو موعدًا في الأسبوع القادم.`,
              ),
        );
        if (shared.length < people.length)
          lines.push(
            l(
              `${people.length - shared.length} keep their estimates private, so they count as not yet.`,
              `${people.length - shared.length} يبقون تقديراتهم خاصة، فلا يُحتسبون بعد.`,
            ),
          );
        go('home');
        return reply(lines.join('\n'));
      } else if (/^(who needs support|من يحتاج للدعم)[?؟]?$/i.test(text.trim()) || (!remote && /support|help|الدعم|مساعدة/i.test(text))) {
        const flagged = v.students.filter((s) => s.signal === 'busy' || s.signal === 'support');
        return reply(
          flagged.length
            ? l('Check in today with ', 'تابع اليوم مع ') + flagged.map((s) => s.name).join(', ')
            : l('No one has shared a concern today.', 'لم يشارك أحد طلبًا اليوم.'),
        );
      } else if (/^(compare deadlines|قارن المواعيد)[?؟]?$/i.test(text.trim()) || (!remote && /compare|deadline|قارن|موعد/i.test(text))) {
        go('home');
        return reply(
          v.courses
            .map((k) => {
              const list = v.students.filter((p) => k.members.includes(p.id));
              for (let i = 0; i < 7; i++) {
                const n = list.filter((p) => (p.capacity?.[i]?.minutes ?? 0) >= 30).length;
                if (n > list.length / 2)
                  return (
                    k.name +
                    ' · 30 ' +
                    l('min', 'د') +
                    ' · ' +
                    stamp(plusDay(v.now.day, i), ar) +
                    ' · ' +
                    n +
                    '/' +
                    list.length
                  );
              }
              return (
                k.name + ' · ' + l('No confirmed majority for 30 minutes.', 'لا أغلبية مؤكدة لمدة ٣٠ دقيقة.')
              );
            })
            .join('\n') || l('Link a class first.', 'اربط صفًا أولاً.'),
        );
      }
      if (remote && !quiet) {
        // Only successful cloud turns enter this history. Never forward planner results or calendar data.
        try {
          const answer = await requestAI(code, { role: v.role, mode: routeMessage(mode, text), message: text, history: history.current });
          if (answer.source !== 'model' || !answer.text) throw Error('empty');
          history.current = [...history.current, { role: 'user' as const, content: text }, { role: 'assistant' as const, content: answer.text.slice(0, 1000) }].slice(-4);
          add((old) => [...old, { text: answer.text.replace(/\*\*([^*]+)\*\*/g, '$1'), model: answer.model }]);
        } catch (e) {
          if (e instanceof Error && e.message === 'locked') lock();
          fail(e instanceof Error ? e.message : 'unavailable');
          type(said);
        }
        return;
      }
      if (quiet)
        return reply(
          l(
            `I didn’t catch “${text}”. Say it with a day and a time, like “Dentist Wednesday 4 to 5 pm”.`,
            `لم أفهم «${text}». اذكر اليوم والوقت، مثل «طبيب الأسنان الأربعاء من 4 إلى 5».`,
          ),
        );
      reply(
        student
          ? l(
              'On my own I plan around your life: tell me what changed (“Dinner tomorrow at 6 pm”) or ask “What should I do first?”. For any other question, unlock Murshid AI with the test code.',
              'وحدي أخطط حول حياتك: أخبرني بما تغيّر («عشاء غدا الساعة 6») أو اسأل «بماذا أبدأ؟». لأي سؤال آخر، فعّل ذكاء مرشد برمز الاختبار.',
            )
          : l(
              'Ask me “Who needs support?”, “Compare deadlines”, or “How many can fit 60 minutes by Thursday?”',
              'اسألني «من يحتاج للدعم؟» أو «قارن المواعيد» أو «كم طالب يستطيع 60 دقيقة قبل الخميس؟»',
            ),
      );
    } catch {
      reply(
        l(
          'I couldn’t finish that request. Check your connection and try again.',
          'تعذّر إكمال الطلب. تحقق من الاتصال.',
        ),
      );
    } finally {
      if (!quiet) wait(false);
    }
  }
  return (
    <aside className="mw-chat" aria-label="Murshid">
      <header>
        <Glyph />
        <strong>Murshid</strong>
        <button
          type="button"
          className="ai-access"
          disabled={pending}
          onClick={() => {
            if (remote || unlocking) lock();
            else {
              showUnlock(true);
              fail('');
            }
          }}
        >
          <LockKeyhole size={14} />
          {remote ? l('Lock AI', 'قفل الذكاء') : unlocking ? l('Cancel', 'إلغاء') : l('Unlock AI', 'تفعيل الذكاء')}
        </button>
        {speech && (
          <button
            className="icon"
            aria-pressed={aloud}
            aria-label={aloud ? l('Stop reading replies aloud', 'أوقف قراءة الردود') : l('Read replies aloud', 'اقرأ الردود بصوت')}
            title={aloud ? l('Reading replies aloud', 'تُقرأ الردود بصوت') : l('Read replies aloud', 'اقرأ الردود بصوت')}
            onClick={() => {
              const on = !aloud;
              setAloud(on);
              if (!on) {
                window.speechSynthesis.cancel();
                setSpeaking(-1);
              }
              try {
                localStorage.setItem(ALOUD, on ? '1' : '0');
              } catch {}
            }}
          >
            {aloud ? <Volume2 /> : <VolumeX />}
          </button>
        )}
        <button className="icon" aria-label={l('Close chat', 'إغلاق المحادثة')} onClick={hide}>
          <X />
        </button>
      </header>
      <div ref={log} className="messages" aria-live="polite">
        {!lines.length && (
          <div className="hello">
            <Clay size={92} />
            <h2>{student ? l('What changed?', 'ماذا تغيّر؟') : l('How can I help?', 'كيف أساعدك؟')}</h2>
            <p>
              {student
                ? l(
                    'Tell me what’s happening and when. I’ll adjust the work around it.',
                    'أخبرني بالمناسبة وتوقيتها لأرتب مهامك حولها.',
                  )
                : l(
                    'I can check shared workloads and support requests.',
                    'يمكنني مراجعة العبء المشترك وطلبات الدعم.',
                  )}
            </p>
            {suggestions.map((t) => (
              <button key={t} onClick={() => type(t)}>
                {t}
              </button>
            ))}
          </div>
        )}
        {lines.map((x, i) => (
          <div key={i} className={x.mine ? 'mine' : 'theirs'} dir="auto">
            {!x.mine && (
              <small className="reply-origin">
                {x.model === 'gpt-6.1-terra' ? 'GPT-6.1 Terra' : x.model === 'gpt-6-luna' ? 'GPT-6 Luna' : l('Local planner', 'المخطط المحلي')}
              </small>
            )}
            <span dir="auto">{x.text}</span>
            {speech && !x.mine && x.text && (
              <button className="listen" onClick={() => listen(i, x.text)} aria-label={speaking === i ? l('Stop', 'إيقاف') : l('Listen', 'استمع')}>
                {speaking === i ? <Square /> : <Volume2 />}
                {speaking === i ? l('Stop', 'إيقاف') : l('Listen', 'استمع')}
              </button>
            )}
            {x.pick && (
              <button
                onClick={() => {
                  hide();
                  go('explore');
                  if (x.pick !== 'explore') open('pick:' + x.pick);
                }}
              >
                {x.pick === 'explore' ? l('Open Explore', 'استكشف') : l('View opportunity', 'عرض الفرصة')}
              </button>
            )}
            {x.offer && v.role === 'student' && !v.journal.holds.some((h) => h.date === x.offer && h.label === l('Rest', 'راحة')) && (
              <button
                onClick={async () => {
                  const done = await rest(x.offer!, '');
                  add((old) => [...old, { text: done.notes.join('\n').trim(), undo: done.hold }]);
                  go('home');
                }}
              >
                {l('Keep tonight free', 'أبقِ الليلة فارغة')}
              </button>
            )}
            {x.help && v.role === 'student' && (
              <button
                disabled={live(v.journal, v.now, v.reviewed) === 'support' && !v.reviewed}
                onClick={() =>
                  send(
                    { kind: 'status', signal: 'support' },
                    l(
                      'Your teachers and supervisor can see you asked for a check-in today.',
                      'يرى معلموك ومشرفك أنك طلبت متابعة اليوم.',
                    ),
                  )
                }
              >
                {live(v.journal, v.now, v.reviewed) === 'support' && !v.reviewed
                  ? l('Check-in requested', 'طُلبت المتابعة')
                  : l('Ask school to check in with me', 'اطلب من المدرسة متابعتي')}
              </button>
            )}
            {x.undo && v.role === 'student' && v.journal.holds.some((h) => x.undo!.split(',').includes(h.id)) && (
              <button
                onClick={async () => {
                  let ok = false;
                  for (const id of x.undo!.split(',')) ok = Boolean(await send({ kind: 'release', id })) || ok;
                  if (ok)
                    reply(l('Undone. That time is back in your plan, and your work moved back with it.', 'تراجعت. عاد الوقت إلى خطتك وعاد العمل معه.'));
                }}
              >
                {l('Undo', 'تراجع')}
              </button>
            )}
          </div>
        ))}
        {busy && <p role="status">{unlocking ? l('Checking code…', 'جارٍ التحقق…') : l('Working on it…', 'لحظة من فضلك…')}</p>}
      </div>
      {failure && (
        <p className="ai-error" role="alert">
          {errors[failure] || l('Couldn’t complete that request. Please try again.', 'تعذر إتمام الطلب. حاول مرة أخرى.')}
        </p>
      )}
      {unlocking ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void unlock();
          }}
        >
          <label htmlFor="private-ai-code">{l('Private test code', 'رمز الاختبار الخاص')}</label>
          <input id="private-ai-code" dir="ltr" type="password" value={entry} maxLength={64} autoComplete="off" onChange={(e) => setEntry(e.target.value)} />
          <p className="ai-notice">
            {l(
              'OpenAI receives voice clips and cloud messages, including the last two exchanges. Use fictional details only. Closing chat locks AI.',
              'تصل المقاطع والرسائل السحابية وآخر تبادلين إلى OpenAI. استخدم بيانات وهمية فقط. يُقفل الذكاء بإغلاق المحادثة.',
            )}
          </p>
          <button className="primary" disabled={pending || !entry.trim()}>
            {l('Enable private AI', 'تفعيل الذكاء الخاص')}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(msg);
          }}
        >
          {remote && (
            <div className="ai-controls">
              <select aria-label={l('Reply model', 'نموذج الرد')} value={mode} disabled={pending} onChange={(e) => choose(e.target.value as Mode)}>
                <option value="auto">{l('Auto', 'تلقائي')}</option>
                <option value="quick">GPT-6 Luna</option>
                <option value="plan">GPT-6.1 Terra</option>
              </select>
              <VoiceTyping
                code={code}
                disabled={busy}
                onBusy={setDictating}
                onError={fail}
                onText={(text) => {
                  const draft = [msg.trim(), text].filter(Boolean).join(' ');
                  if (draft.length > 750) return fail('long');
                  type(draft);
                  input.current?.focus();
                }}
              />
            </div>
          )}
          <div className="composer">
            <textarea
              ref={input}
              dir="auto"
              readOnly={pending}
              autoFocus
              aria-label={l('Message Murshid', 'أرسل رسالة إلى مرشد')}
              value={msg}
              onChange={(e) => type(e.target.value)}
              placeholder={remote ? l('Ask Murshid…', 'اسأل مرشد…') : student ? l('Dinner tonight at 7…', 'عشاء اليوم الساعة ٧…') : l('Ask Murshid', 'اسأل مرشد')}
              maxLength={750}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  run(msg);
                }
              }}
            />
            <button className="primary icon" disabled={pending || !msg.trim()} aria-label={l('Send', 'إرسال')}>
              <ArrowUp />
            </button>
          </div>
          <p className="ai-notice">
            {remote
              ? l('OpenAI · Test data only. Review voice text before sending.', 'OpenAI · بيانات تجريبية فقط. راجع النص قبل الإرسال.')
              : l('Local planner · Nothing you type leaves this browser. Unlock AI for open questions and voice typing.', 'المخطط المحلي · لا يغادر ما تكتبه المتصفح. فعّل الذكاء للأسئلة المفتوحة والإملاء الصوتي.')}
          </p>
        </form>
      )}
    </aside>
  );
}
