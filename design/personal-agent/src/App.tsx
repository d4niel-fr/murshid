import { createRoot } from 'react-dom/client';
import {
  useRef,
  useEffect,
  useLayoutEffect,
  useState,
  useMemo,
  type FormEvent,
  type ReactNode,
  type CSSProperties,
} from 'react';
import {
  ArrowUp,
  CalendarDays,
  Check,
  ChevronDown,
  BookOpen,
  CircleHelp,
  Clock3,
  Copy,
  FileText,
  LockKeyhole,
  MessageCircle,
  PenLine,
  Plus,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Users,
  Mail,
} from 'lucide-react';
import {
  openWeek,
  teacher,
  student,
  commitSample,
  dayLabel,
  propose,
  brief,
  now,
  editedWeek,
  update,
  type Week,
} from '@/components/judges/week';
import { askJudge, hostedAI, type Advice } from '@/components/judges/cloud';
import { teacherCommand, dayOverview } from '@/components/agent/decisions';
import { studentSafety } from '@/lib/student-safety';
import {
  dates,
  time,
  formatDay,
  schedule,
  reportOffer,
  accept,
  undo,
  savedReport,
  clubOffer,
  hasDeadline,
  practiceOffer,
  type Assignment,
  titleFor,
  studentQuery,
  resolveReply,
  awaiting,
  when,
  type Offer,
} from './plan';
import { Murshid, Receipt, Activity, IntroActivity, type Localise, type Role, type Mood } from './Presence';
import { Invitation, DateMark } from './Invitation';
import { Sheet, Settings, Evidence, Details, WeekSheet, Access, Row, Adjust, type Panel } from './Sheets';
import './style.css';

type Turn = {
  question?: string;
  messages: string[];
  advice?: Advice;
  pending?: boolean;
  steps?: string[];
  active?: boolean;
  invite?: boolean;
  blocked?: boolean;
  rejected?: boolean;
  stopped?: boolean;
};
type Session = {
  ar: boolean;
  l: Localise;
  role: Role;
  light: boolean;
  w: Week;
  write: (next: Week) => void;
  toggle: () => void;
  lang: () => void;
  select: (next: Role, assignment?: Assignment) => void;
  trial?: Assignment;
  reset: () => void;
};

function workload(w: Week, minutes: number, day: number, ar: boolean, l: Localise) {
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
function intro(w: Week, role: Role, l: Localise, ar: boolean, offer?: Offer, trial?: Assignment): Turn {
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
    const end = offer.changes.at(-1)!;
    const tonight = end.date === now.day;
    const isClear =
      !schedule(w).some((g) => g.date === dates[1]) &&
      !student(w).journal.holds.some((h) => h.date === dates[1]);
    return {
      active: true,
      messages: [
        l(
          'Hey Sam, your physics lab report just came in. It’s due Wednesday at 9 am.',
          'مرحبًا سام، وصل تقرير مختبر الفيزياء. موعد التسليم الأربعاء الساعة 9 صباحًا.',
        ),
        tonight && isClear
          ? l(
              'I can fit it in tonight, after family time. That keeps tomorrow evening free.',
              'يمكنك إنهاؤه الليلة بعد وقت العائلة، وتبقى أمسية الغد لك.',
            )
          : l(
              'I found room before the deadline. Would this work?',
              'وجدت وقتًا قبل موعد التسليم. هل يناسبك؟',
            ),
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
function DrawerButton({ role, ar, onClick }: { role: Role; ar: boolean; onClick: () => void }) {
  return (
    <button
      className="profile"
      aria-label={ar ? 'الملف الشخصي واللغة' : 'Profile, role and language'}
      title={ar ? 'الإعدادات' : 'Switch role or appearance'}
      onClick={onClick}
    >
      {role === 'student' ? 'S' : role === 'teacher' ? 'A' : 'K'}
    </button>
  );
}
function Conversation({ ar, l, role, light, w, write, toggle, lang, select, trial, reset }: Session) {
  const learner = role === 'student',
    faculty = role === 'teacher';
  const locale = { ar, l };
  const [stack, setStack] = useState<Panel[]>([]);
  const sheet = stack.at(-1);
  const open = (panel: Panel) => setStack((list) => (list.at(-1) === panel ? list : [...list, panel]));
  const back = () => setStack((list) => list.slice(0, -1));
  const [date, pick] = useState(now.day);
  const [estimate, setEstimate] = useState(90);
  const [offer, showOffer] = useState<Offer | undefined>(() =>
    learner ? (trial ? practiceOffer(w, trial) : reportOffer(w)) : undefined,
  );
  const [saved, setSaved] = useState(false);
  const [turns, log] = useState<Turn[]>(() => [intro(w, role, l, ar, offer, trial)]);
  const originalLanguage = useRef(ar);
  useEffect(() => {
    if (ar === originalLanguage.current) return;
    originalLanguage.current = ar;
    // Keep free-form messages in their original language, along with the
    // proposal and calendar. Only the scripted opening needs translation.
    if (turns.length === 1 && !turns[0].question && !turns[0].blocked && !turns[0].pending)
      log([intro(w, role, l, ar, offer, trial)]);
  }, [ar]);
  const [input, type] = useState('');
  const [arrival, arrive] = useState(
    Boolean(offer) && !matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [smile, celebrate] = useState(false);
  const [day, setDay] = useState(1);
  const [work, setWork] = useState(120);
  const [copied, markCopied] = useState(false);
  const control = useRef<AbortController | null>(null);
  const edit = useRef<HTMLTextAreaElement>(null);
  const history = useRef<HTMLDivElement>(null);
  const last = turns.at(-1)!;
  const pending = Boolean(last.pending);
  const s = learner ? student(w) : null;
  const teams = !!s?.access.teams;
  const present = learner && awaiting(w);
  const preparedInvite = useMemo(
    () => (learner && (!offer || saved) ? clubOffer(w) : undefined),
    [w, learner, offer, saved],
  );
  const canInvite = !!preparedInvite && !pending && !last.blocked;
  const check = faculty ? workload(w, work, day, ar, l) : undefined;
  const grade = check?.grade;
  const best = check?.best ?? -1;
  const mood: Mood = pending
    ? 'thinking'
    : arrival
      ? 'reading'
      : smile
        ? 'happy'
        : input
          ? 'listening'
          : 'idle';
  const close = () => setStack([]);
  const focus = (fill?: string) => {
    if (fill !== undefined) type(fill);
    close();
    requestAnimationFrame(() => {
      const f = edit.current;
      if (f) {
        f.focus();
        f.setSelectionRange(f.value.length, f.value.length);
      }
    });
  };
  const openCalendar = (d?: string) => {
    pick(d || now.day);
    open('week');
  };
  const append = (turn: Turn) => {
    arrive(false);
    log((lines) => [...lines.slice(-15), turn]);
  };
  const finish = (turn: Turn) => log((lines) => [...lines.slice(0, -1), turn]);
  const hide = () => {
    showOffer(undefined);
    setSaved(false);
  };
  const show = (next: Offer) => {
    showOffer(next);
    setSaved(false);
  };
  useEffect(() => () => control.current?.abort(), []);
  useEffect(() => {
    if (!arrival) return;
    const timeout = setTimeout(() => arrive(false), 1020);
    return () => clearTimeout(timeout);
  }, [arrival]);
  useEffect(() => {
    if (!smile) return;
    const timeout = setTimeout(() => celebrate(false), 1550);
    return () => clearTimeout(timeout);
  }, [smile]);
  useLayoutEffect(() => {
    const el = history.current;
    if (!el) return;
    if (turns.length === 1 && !pending) {
      el.scrollTop = 0;
      return;
    }
    // Keep the current decision visible. Older messages stay in this thread.
    el.scrollTop = el.scrollHeight;
  }, [turns, offer, saved]);
  useLayoutEffect(() => {
    const field = edit.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = Math.min(field.scrollHeight, 126) + 'px';
  }, [input]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (sheet) return;
      if (e.key === 'Escape' && control.current) {
        e.preventDefault();
        stop();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open('browse');
      }
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  });
  function stop() {
    const c = control.current;
    if (!c) return;
    c.abort();
    control.current = null;
    finish({
      question: last.question,
      messages: [l('Stopped. Your calendar hasn’t changed.', 'تم الإيقاف. لم يتغير تقويمك.')],
      stopped: true,
    });
    focus(last.question);
  }
  function changeBrief(nextDay: number, nextWork: number) {
    if (pending) return;
    setDay(nextDay);
    setWork(nextWork);
    const q =
      nextWork === work
        ? l('Try ' + dayLabel(dates[nextDay], false), 'جرّب ' + dayLabel(dates[nextDay], true))
        : l('Try ' + nextWork + ' minutes.', 'جرّب ' + nextWork + ' دقيقة.');
    append({ question: q, messages: workload(w, nextWork, nextDay, ar, l).messages });
  }
  function showBrief() {
    markCopied(false);
    open('teacher');
  }
  function sampleInvite() {
    const next = preparedInvite;
    if (!next || control.current) return;
    close();
    show(next);
    append({
      active: true,
      invite: true,
      messages: [
        l(
          'Sam, robotics club just invited you for 5:30. That overlaps your first hour of physics.',
          'سام، وصلتك دعوة لنادي الروبوتات في 5:30. يتعارض الموعد مع أول ساعة من الفيزياء.',
        ),
        l(
          'If we move physics to 7, you can do both and finish by ' +
            time(next.changes[1].end, false, false) +
            '.',
          'يمكنك حضور النادي ثم بدء الفيزياء في السابعة والانتهاء بحلول ' +
            time(next.changes[1].end, true) +
            '.',
        ),
      ],
    });
  }
  function save() {
    if (!offer || saved || control.current) return;
    const next = accept(w, offer);
    close();
    if (next === w) {
      hide();
      append({
        messages: [
          l(
            'Your week changed. I’ll need to check that plan again.',
            'تغيّر الجدول. أحتاج لمراجعة الخطة من جديد.',
          ),
        ],
      });
      return;
    }
    write(next);
    setSaved(true);
    celebrate(true);
    const g = offer.primary,
      end = offer.changes.at(-1)!;
    const message =
      offer.practice && present
        ? l(
            'Added the practice sessions. You can still choose when to work on your lab report.',
            'أضفت جلسات التدريب. يمكنك اختيار وقت العمل على التقرير.',
          )
        : offer.invite
          ? l(
              'You’re set for both. Your lab report is still due Wednesday at 9 am.',
              'أضفت الموعدين. تسليم التقرير لا يزال الأربعاء الساعة التاسعة صباحًا.',
            )
          : offer.physicsOnly && offer.changes.length > 1
            ? l(
                'The report is in your week. Check each session below.',
                'أضفت التقرير إلى أسبوعك. راجع الجلسات أدناه.',
              )
            : offer.physicsOnly
              ? g.date === dates[1]
                ? l(
                    'Tuesday is set. You’ll finish at ' +
                      time(end.end) +
                      ', before Wednesday’s 9 am deadline.',
                    'تم الحفظ ليوم الثلاثاء. تنتهي الساعة ' + time(end.end, true) + ' قبل التسليم الأربعاء.',
                  )
                : l(
                    'Done, Sam. Your first session starts at ' +
                      time(g.start) +
                      '. You’ll finish by ' +
                      time(end.end) +
                      '.',
                    'تم يا سام. تبدأ جلستك الأولى الساعة ' +
                      time(g.start, true) +
                      ' وتنتهي بحلول ' +
                      time(end.end, true) +
                      '.',
                  )
              : g.removed
                ? l('I removed it from your sample calendar.', 'حذفت الموعد من التقويم التجريبي.')
                : l('All set. You can see the changes in My week.', 'تم الحفظ. ستجد التغييرات في «أسبوعي».');
    append({
      invite: offer.invite,
      question: offer.invite
        ? l('Update my week', 'حدّث أسبوعي')
        : offer.physicsOnly && present
          ? l('Add to calendar', 'أضف إلى التقويم')
          : l('Apply plan', 'طبّق الخطة'),
      messages: [message],
      active: true,
    });
  }
  function restore() {
    if (!w.undo.length || control.current) return;
    const next = undo(w);
    close();
    if (next === w) {
      append({
        messages: [
          l('I couldn’t undo that change. Your calendar is unchanged.', 'تعذر التراجع. لم يتغير التقويم.'),
        ],
      });
      return;
    }
    write(next);
    setSaved(false);
    const previous = savedReport(next);
    const before = previous ?? reportOffer(next, estimate);
    setSaved(!!previous);
    showOffer(before);
    append({
      question: l('Undo', 'تراجع'),
      messages: [l('I restored your previous calendar.', 'استعدت تقويمك السابق.')],
      active: !!before,
    });
  }
  function discard() {
    close();
    hide();
    const active = offer?.invite ? savedReport(w) : undefined;
    if (active) {
      showOffer(active);
      setSaved(true);
    }
    append({
      active: !!active,
      question: offer?.invite ? l('Keep my plan', 'احتفظ بخطتي') : undefined,
      messages: [l('I left your calendar as it was.', 'لم أغيّر التقويم.')],
    });
  }
  function flip() {
    if (!offer || control.current) return;
    const tomorrow = offer.primary.date === now.day;
    const next = reportOffer(w, estimate, tomorrow ? 1 : 0);
    const q = tomorrow ? l('Let’s try tomorrow.', 'لنجرب غدًا.') : l('Let’s try tonight.', 'لنجرب الليلة.');
    if (!next) {
      append({
        question: q,
        active: true,
        messages: [
          l(
            'There isn’t enough time that evening. The original suggestion is still here.',
            'لا يكفي الوقت في تلك الأمسية. الاقتراح الأصلي ما زال متاحًا.',
          ),
        ],
      });
      return;
    }
    show(next);
    const end = next.changes.at(-1)!;
    append({
      question: q,
      active: true,
      messages: [
        tomorrow
          ? l(
              'That works, too. You could finish by ' +
                time(end.end, false, false) +
                ' tomorrow evening, before the 9 am deadline on Wednesday.',
              'يناسبك الغد أيضًا. تنتهي بحلول ' + time(end.end, true) + ' قبل التسليم الأربعاء صباحًا.',
            )
          : l(
              'Tonight works. Your last session would end at ' + time(end.end) + '.',
              'الليلة مناسبة. تنتهي جلستك الأخيرة الساعة ' + time(end.end, true) + '.',
            ),
      ],
    });
  }
  function changeTime(next: Offer, minutes: number) {
    close();
    show(next);
    setEstimate(minutes);
    const g = next.primary;
    append({
      question: l(
        'Try ' + time(g.start) + ' ' + when(g.date, false).toLowerCase() + '.',
        'لنجرّب ' + when(g.date, true) + ' الساعة ' + time(g.start, true) + '.',
      ),
      messages: [
        l('That fits. Here’s how the sessions would look.', 'هذا الوقت مناسب. إليك الجلسات المقترحة.'),
      ],
      active: true,
    });
  }
  async function send(raw: string) {
    const q = raw.trim();
    if (!q || q.length > 260 || control.current) return;
    type('');
    close();
    arrive(false);
    const safety = studentSafety(q, ar);
    if (safety) {
      hide();
      log([{ messages: [safety.text], blocked: true }]);
      return;
    }
    if (
      learner &&
      offer &&
      !saved &&
      last.active &&
      offer.changes.length <= 3 &&
      /^(?:yes|ok|sure|add (?:it|to calendar)|save (?:it|that)|apply(?: plan)?|go ahead|schedule it|نعم|أضف إلى التقويم|احفظها|طبق الخطة)[.! ]*$/i.test(
        q,
      )
    )
      return save();
    if (
      learner &&
      offer &&
      !saved &&
      last.active &&
      /^(?:no|never mind|cancel|discard|لا|إلغاء)[.! ]*$/i.test(q)
    )
      return discard();
    if (learner && w.undo.length && /^(?:undo(?: that)?|تراجع)[.! ]*$/i.test(q)) return restore();
    if (learner && /^(?:open |show )?(?:my |the )?(?:week|calendar|أسبوعي|التقويم)[.!? ]*$/i.test(q))
      return openCalendar();
    if (/^(?:help|guide|مساعدة|دليل)[.!? ]*$/i.test(q)) return open('guide');
    const local = learner ? propose(w, q, ar) : undefined;
    if (local?.safety || local?.intent === 'integrity') {
      hide();
      log([{ messages: [local.text], blocked: true }]);
      return;
    }
    const prior =
      last.advice?.source === 'model' && !last.active && !last.blocked && !last.rejected
        ? last.question
        : undefined;
    const cmd = faculty ? teacherCommand(q, now.day) : undefined;
    const duration = cmd?.minutes || work;
    const target = cmd && cmd.day >= 0 ? cmd.day : day;
    const data = faculty ? teacher(w, duration) : undefined;
    if (cmd?.invalid) {
      return append({
        question: q,
        messages: [
          l('Choose 30 to 180 minutes, in half-hour steps.', 'اختر من 30 إلى 180 دقيقة بخطوات نصف ساعة.'),
        ],
      });
    }
    const facts = data
      ? {
          day: target,
          total: data.total,
          minutes: duration,
          fits: data.fits[target],
          withheld: data.unknown,
          ...(data.first > target && { alternativeDay: data.first, alternativeFits: data.fits[data.first] }),
        }
      : {};
    const steps = learner
      ? [
          ...(present && offer?.physicsOnly
            ? [
                l(
                  'Found the ' + estimate + ' min lab report',
                  'وجدت تقرير المختبر لمدة ' + estimate + ' دقيقة',
                ),
              ]
            : []),
          l('Checked your study hours', 'راجعت ساعات الدراسة'),
        ]
      : faculty
        ? [l('Checked shared availability in 10B', 'راجعت الأوقات التي شاركها الصف 10B')]
        : [l('Checked the school role', 'تحققت من الصلاحيات')];
    const c = new AbortController();
    control.current = c;
    append({ question: q, messages: [], pending: true, steps });
    const response: Advice = hostedAI
      ? await askJudge(
          learner ? studentQuery(w, q, ar, offer, prior) : { role, message: q, ar, facts },
          c.signal,
        )
      : { source: 'offline', text: '' };
    if (c.signal.aborted || control.current !== c) return;
    control.current = null;
    if (response.source === 'safety') {
      hide();
      log([{ messages: [response.text], blocked: true }]);
      return;
    }
    if (learner && local) {
      const result = resolveReply(w, response, local, q, ar, estimate, offer);
      if (result.offer) show(result.offer);
      else if (result.rejected || result.blocked || saved) hide();
      const answer =
        response.source !== 'model' && s && !result.offer && !result.rejected
          ? dayOverview(s, q, ar, present ? estimate : undefined) || result.answer
          : result.answer;
      finish({
        question: q,
        messages: [answer],
        advice: hostedAI ? response : undefined,
        active: !!result.offer,
        rejected: result.rejected,
        blocked: result.blocked,
      });
    } else {
      if (data) {
        setDay(target);
        setWork(duration);
      }
      const fallback = data
        ? l(
            'I checked the proposed deadline against the time students chose to share.',
            'راجعت موعد التسليم بناءً على الأوقات المشتركة.',
          )
        : l(
            'Open Manage connectors to review this sample school.',
            'افتح إدارة المصادر لمراجعة المدرسة التجريبية.',
          );
      finish({ question: q, messages: [response.text || fallback], advice: hostedAI ? response : undefined });
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!pending) void send(input);
  }
  const draftBrief = grade ? brief(grade, day, ar) : '';
  const weekLabel = l('My week', 'أسبوعي');
  const roleTitle = learner ? weekLabel : faculty ? l('10B Physics', 'فيزياء 10B') : l('Classes', 'الصفوف');
  function menu() {
    return (
      <>
        <Row
          icon={MessageCircle}
          title={l('After school', 'بعد المدرسة')}
          hint={l('Return to the conversation', 'العودة للمحادثة')}
          action={() => focus()}
        />
        {learner && (
          <>
            <Row icon={CalendarDays} title={weekLabel} action={() => openCalendar()} />
            <Row
              icon={FileText}
              title={l('Schoolwork', 'الواجبات')}
              hint={l('Assignments and deadlines', 'الواجبات ومواعيد التسليم')}
              action={() => open('assignments')}
            />
            <Row icon={LockKeyhole} title={l('Sharing', 'المشاركة')} action={() => open('sharing')} />
          </>
        )}
        {!learner && (
          <Row icon={Users} title={l('Review classes', 'مراجعة الصفوف')} action={() => open('classes')} />
        )}
        {role === 'admin' && (
          <Row
            icon={ShieldCheck}
            title={l('Manage connectors', 'إدارة المصادر')}
            action={() => open('access')}
          />
        )}
        <Row
          icon={Settings2}
          title={l('Profile, role and language', 'الحساب والدور واللغة')}
          hint={l('Student, teacher or admin', 'طالب، معلم أو مشرف')}
          action={() => open('settings')}
        />
        <Row icon={CircleHelp} title={l('How to try Murshid', 'تجربة مرشد')} action={() => open('guide')} />
        <Row icon={RotateCcw} title={l('Start over', 'إعادة البدء')} action={() => open('reset')} />
      </>
    );
  }
  const printDay = (n: number) => dayLabel(dates[n], ar);
  const headings: Record<Panel, string> = {
    browse: l('Murshid', 'مرشد'),
    week: dayLabel(date, ar) + ', ' + formatDay(date, ar),
    sources: l('What I checked', 'ما راجعته'),
    tools: l('Add to the conversation', 'أضف إلى المحادثة'),
    details: l(saved ? 'Saved times' : 'Review the plan', saved ? 'المواعيد المحفوظة' : 'مراجعة الخطة'),
    settings: l('Your profile', 'حسابك'),
    guide: l('Try Murshid', 'جرّب مرشد'),
    reset: l('Start over?', 'إعادة البدء؟'),
    access: l('Manage connectors', 'إدارة المصادر'),
    classes: l('Classes', 'الصفوف'),
    teacher: l('Draft for Teams', 'مسودة تيمز'),
    sharing: l('Sharing', 'المشاركة'),
    estimate: l('Physics lab report', 'تقرير مختبر الفيزياء'),
    assignments: l('Schoolwork', 'الواجبات'),
  };
  function contents(k: Panel): ReactNode {
    switch (k) {
      case 'browse':
        return menu();
      case 'sources':
        return <Evidence {...locale} role={role} offer={offer} w={w} />;
      case 'settings':
        return (
          <Settings
            {...locale}
            role={role}
            light={light}
            lang={() => {
              close();
              lang();
            }}
            toggle={toggle}
            select={(r) => {
              close();
              select(r);
            }}
          />
        );
      case 'week':
        return <WeekSheet {...locale} day={date} setDay={pick} w={w} write={() => focus()} />;
      case 'details':
        return (
          offer && (
            <Details
              {...locale}
              offer={offer}
              apply={saved || pending ? undefined : save}
              change={present && offer.physicsOnly && !pending ? () => open('estimate') : undefined}
              cancel={discard}
            />
          )
        );
      case 'estimate':
        return (
          <Adjust
            {...locale}
            w={w}
            minutes={estimate}
            current={offer?.physicsOnly ? offer.primary : undefined}
            save={changeTime}
          />
        );
      case 'tools':
        return (
          <>
            {learner && (
              <>
                <Row
                  icon={PenLine}
                  title={l('New task', 'مهمة جديدة')}
                  hint={l('Give it a name, duration and deadline.', 'أدخل اسم المهمة والمدة والموعد.')}
                  action={() => focus(l('Add time for ', 'خصص وقتًا لـ'))}
                />
                <Row
                  icon={Clock3}
                  title={l('Keep time free', 'حجز وقت')}
                  hint={l('Tell me the day, start and end.', 'أخبرني باليوم ووقت البدء والانتهاء.')}
                  action={() => focus(l('Keep time free for ', 'احجز وقتًا لـ'))}
                />
                {canInvite && (
                  <Row
                    icon={Mail}
                    title={l('Try a sample calendar invite', 'جرّب دعوة تقويم')}
                    action={sampleInvite}
                  />
                )}
                {present && (
                  <Row
                    icon={FileText}
                    title={l('Adjust the lab report', 'عدّل تقرير المختبر')}
                    action={() => open('estimate')}
                  />
                )}
                <Row icon={CalendarDays} title={weekLabel} action={() => openCalendar()} />
              </>
            )}
            {faculty && (
              <Row
                icon={FileText}
                title={l('Draft for Teams', 'مسودة تيمز')}
                action={() => open('teacher')}
              />
            )}
            {role === 'admin' && (
              <Row
                icon={ShieldCheck}
                title={l('Manage connectors', 'إدارة المصادر')}
                action={() => open('access')}
              />
            )}
            <Row
              icon={CircleHelp}
              title={l('What can I ask?', 'ماذا يمكنني أن أسأل؟')}
              action={() => open('guide')}
            />
          </>
        );
      case 'assignments':
        return (
          <>
            {present && (
              <Row
                icon={FileText}
                title={l('Physics lab report', 'تقرير مختبر الفيزياء')}
                hint={l(
                  'Due Wednesday at 9 am · Not scheduled yet',
                  'التسليم الأربعاء الساعة 9 صباحًا · لم يُجدول بعد',
                )}
                action={() => open('estimate')}
              />
            )}
            {s?.jobs.map((j) => (
              <Row
                key={j.id}
                icon={FileText}
                title={titleFor(j.title, ar)}
                hint={
                  !hasDeadline(w, j.id) ? (
                    l('Personal · ' + j.minutes + ' min', 'شخصي · ' + j.minutes + ' دقيقة')
                  ) : (
                    <>
                      {l('Due ', 'التسليم ')}
                      {dayLabel(j.due, ar)} · <bdi dir="ltr">{time(j.by, ar)}</bdi>
                    </>
                  )
                }
                action={() => openCalendar(schedule(w).find((b) => b.task.id === j.id)?.date || j.due)}
              />
            ))}
            {!present && !s?.jobs.length && <p>{l('No open assignments.', 'لا توجد واجبات مفتوحة.')}</p>}
            <Row
              icon={PenLine}
              title={l('New personal task', 'مهمة شخصية جديدة')}
              action={() => focus(l('Add time for ', 'خصص وقتًا لـ'))}
            />
          </>
        );
      case 'sharing':
        return (
          <>
            <Row
              icon={ShieldCheck}
              title={l('Your calendar is private', 'تقويمك خاص')}
              hint={l(
                'You can share whether an assignment fits before a deadline. Your teacher won’t see event names, your messages or your study hours.',
                'شارك إمكانية إنجاز واجب قبل موعده دون كشف مواعيدك أو رسائلك أو ساعات دراستك.',
              )}
            />
            <button
              disabled={pending}
              className="switch"
              role="switch"
              aria-checked={s?.journal.prefs.share}
              onClick={() => {
                const next = update(w, 'share', !s?.journal.prefs.share);
                write(next);
                if (offer && !saved) {
                  const revised = update(offer.draft.week, 'share', !s?.journal.prefs.share);
                  showOffer({ ...offer, draft: { ...offer.draft, week: revised, basedOn: next.revision } });
                }
              }}
            >
              {l('Share workload estimate', 'مشاركة تقدير الوقت')}
              <span aria-hidden />
            </button>
          </>
        );
      case 'teacher':
        return (
          <>
            <p>
              {l(
                'This is a draft for a sample class. You decide what to post in Teams.',
                'هذه مسودة لصف تجريبي. اختر ما تنشره في تيمز.',
              )}
            </p>
            <pre>{draftBrief}</pre>
            <button
              className="primary full-action"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(draftBrief);
                  markCopied(true);
                } catch {
                  markCopied(false);
                }
              }}
            >
              {copied ? <Check size={17} /> : <Copy size={17} />}
              {copied ? l('Copied', 'نُسخت') : l('Copy brief', 'نسخ الموجز')}
            </button>
            <Row
              icon={BookOpen}
              title={l('Switch to Sam’s view', 'عرض الطالب سام')}
              hint={l(
                'Try the draft as a student. Sam chooses whether to add it.',
                'جرّب المسودة كطالب. يختار سام ما إذا كان يريد إضافتها.',
              )}
              action={() => select('student', { minutes: work, day })}
            />
          </>
        );
      case 'classes':
        return (
          <>
            {w.campus.courses.map((c) => (
              <Row
                icon={Users}
                key={c.id}
                title={c.name}
                hint={
                  (w.campus.teachers.find((x) => x.id === c.teacher)?.name || '') +
                  ' · ' +
                  c.members.length +
                  l(' students', ' طلاب')
                }
              />
            ))}
          </>
        );
      case 'access':
        return (
          <Access
            {...locale}
            w={w}
            change={(id, key, before) => {
              const next = commitSample(w, 'admin', {
                kind: 'connector',
                student: id,
                connector: key,
                before,
                enabled: !before,
              });
              if (next) write(next);
            }}
          />
        );
      case 'guide':
        return (
          <>
            <Row
              icon={MessageCircle}
              title={l('Reply in your own words', 'اكتب بطريقتك')}
              hint={l(
                'Try “I’ve got pottery until 7 tonight. Can we start after that?” or ask to set aside time for a different deadline.',
                'جرّب «لدي تدريب حتى السابعة مساءً، هل نبدأ بعدها؟» أو اطلب تخصيص وقت لمهمة جديدة.',
              )}
              action={
                learner
                  ? () =>
                      focus(
                        l(
                          'I’ve got pottery until 7 tonight. Can we start after that?',
                          'لدي تدريب حتى السابعة مساءً، هل نبدأ تقرير الفيزياء بعدها؟',
                        ),
                      )
                  : undefined
              }
            />
            <Row
              icon={CalendarDays}
              title={l('Check before saving', 'راجع قبل الحفظ')}
              hint={l(
                'Try a different time. Only an approved change goes into your sample calendar. You can undo it.',
                'جرّب وقتًا آخر. لا تُضاف التغييرات للتقويم إلا بعد الموافقة ويمكنك التراجع.',
              )}
            />
            <Row
              icon={Users}
              title={l('Change role', 'غيّر الدور')}
              hint={l(
                'See how a teacher checks deadlines without seeing private calendars.',
                'راجع مواعيد التسليم كمعلم دون كشف تفاصيل الطلاب.',
              )}
              action={() => open('settings')}
            />
            <Row
              icon={ShieldCheck}
              title={l('Fictional week in Dubai', 'أسبوع تجريبي في دبي')}
              hint={
                hostedAI
                  ? l(
                      'The demo starts on 28 Dec. Chat sends your message, relevant prior wording and limited schedule facts to OpenAI. No school accounts are connected. Changes stay in this tab.',
                      'تبدأ التجربة في 28 ديسمبر. يُرسَل نص المحادثة ومعلومات محدودة إلى OpenAI. الحسابات تجريبية والتعديلات في هذه الصفحة فقط.',
                    )
                  : l(
                      'The offline planner understands a smaller set of requests. No messages leave your device.',
                      'المخطط المحلي يفهم مجموعة محدودة من الطلبات. تبقى الرسائل على جهازك.',
                    )
              }
            />
          </>
        );
      case 'reset':
        return (
          <>
            <p>
              {l(
                'Clear this tab’s sample messages and calendar edits and return to Monday afternoon?',
                'هل تريد محو تعديلات هذه التجربة والعودة إلى ظهر الإثنين؟',
              )}
            </p>
            <div className="actions">
              <button className="primary" onClick={reset}>
                {l('Start over', 'إعادة البدء')}
              </button>
              <button onClick={close}>{l('Cancel', 'إلغاء')}</button>
            </div>
          </>
        );
    }
  }
  return (
    <div className="after" data-light={light} lang={ar ? 'ar' : 'en'} dir={ar ? 'rtl' : 'ltr'}>
      <header className="bar">
        <div className="bar-side">
          <button
            className="menu-button"
            onClick={() => open('browse')}
            aria-label={l('Menu', 'القائمة')}
            aria-keyshortcuts="Meta+K Control+K"
          >
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path
                d="M3 7.5h18M3 15.5h12"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="1.9"
              />
            </svg>
          </button>
        </div>
        <button className="identity" onClick={() => open('guide')} aria-label={l('About Murshid', 'عن مرشد')}>
          <Murshid mood={mood} length={input.length} />
          <span className="wordmark">{l('Murshid', 'مرشد')}</span>
        </button>
        <div className="bar-side end">
          <button
            className="week-button"
            aria-label={roleTitle}
            onClick={() =>
              learner ? openCalendar(saved ? offer?.primary.date : undefined) : open('classes')
            }
          >
            {learner ? <CalendarDays size={20} /> : <Users size={20} />}
            <span>{roleTitle}</span>
          </button>
          <DrawerButton role={role} ar={ar} onClick={() => open('settings')} />
        </div>
      </header>
      <main
        ref={history}
        onScroll={(e) => {
          e.currentTarget.classList.toggle('scrolled', e.currentTarget.scrollTop > 4);
        }}
        aria-label={l('Conversation', 'المحادثة')}
        tabIndex={-1}
      >
        <div className="thread">
          <div
            className={arrival ? 'stream initial' : 'stream'}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
          >
            <div className="timestamp">{l('Today, 3:00 pm', 'اليوم، 3:00 م')}</div>
            {turns.map((turn, j) => {
              const recent = j === turns.length - 1;
              return (
                <div key={j} className={'turn' + (recent ? ' latest' : '')}>
                  {turn.invite && !turn.question && (
                    <div className="timestamp">{l('Today, 3:05 pm', 'اليوم، 3:05 م')}</div>
                  )}
                  {turn.question && (
                    <div className="bubble student" dir="auto">
                      {turn.question}
                    </div>
                  )}
                  {arrival && !j ? (
                    <IntroActivity l={l} teams={teams} draft={!!trial} />
                  ) : (
                    !turn.blocked &&
                    !turn.stopped &&
                    (recent || !j) &&
                    (turn.invite ? (
                      <div className="receipt">
                        <button className="source" onClick={() => open(recent && saved ? 'week' : 'sources')}>
                          <Mail size={17} />
                          {recent && saved
                            ? l('Checked your calendar', 'راجعت تقويمك')
                            : l('New invite · School calendar', 'دعوة جديدة · التقويم المدرسي')}
                          <span aria-hidden>›</span>
                        </button>
                      </div>
                    ) : (
                      <Receipt
                        {...locale}
                        role={role}
                        teams={teams}
                        advice={turn.advice}
                        onOpen={() => open('sources')}
                        retry={turn.question ? () => void send(turn.question!) : undefined}
                      />
                    ))
                  )}
                  {turn.pending ? (
                    <Activity steps={turn.steps || []} label={l('Murshid is thinking…', 'مرشد يفكّر…')} />
                  ) : (
                    turn.messages.map((m, i) => (
                      <div
                        className={'bubble agent' + (turn.blocked ? ' caution' : '')}
                        key={i}
                        dir="auto"
                        style={{ '--i': i } as CSSProperties}
                      >
                        {m}
                      </div>
                    ))
                  )}
                </div>
              );
            })}
            {!pending && offer && !last.blocked && last.active && (
              <Invitation
                key={turns.length + '-' + offer.primary.date + '-' + offer.primary.start + '-' + saved}
                {...locale}
                offer={offer}
                saved={saved}
                onMore={() => open('details')}
                onSave={save}
                onOther={present ? flip : undefined}
                onUndo={restore}
                showUndo={!!w.undo.length}
                onCancel={discard}
              />
            )}
            {!pending && learner && offer && !last.blocked && !last.active && (
              <div className="actions secondary">
                <button onClick={() => open('details')}>
                  {saved
                    ? l('Review saved times', 'راجع الأوقات المحفوظة')
                    : l('Review earlier suggestion', 'مراجعة الاقتراح السابق')}
                </button>
                {saved && !!w.undo.length && <button onClick={restore}>{l('Undo', 'تراجع')}</button>}
              </div>
            )}
            {present && saved && offer?.practice && (
              <button className="try-invite" onClick={() => open('estimate')}>
                <FileText size={16} />
                {l('Plan the report', 'تخطيط التقرير')}
              </button>
            )}
            {canInvite && (
              <button className="try-invite" onClick={sampleInvite}>
                <Mail size={16} />
                {l('Try a sample calendar invite', 'جرّب دعوة تقويم')}
              </button>
            )}
            {!pending && learner && !offer && !last.blocked && (
              <div className="actions secondary">
                {present ? (
                  <button onClick={() => open('estimate')}>{l('Choose a time', 'اختيار الموعد')}</button>
                ) : (
                  <button onClick={() => openCalendar(schedule(w)[0]?.date)}>
                    {l('View my week', 'عرض أسبوعي')}
                  </button>
                )}
                {!!w.undo.length && <button onClick={restore}>{l('Undo', 'تراجع')}</button>}
              </div>
            )}
            {!pending && !last.blocked && grade && (
              <section className="invitation class-invite">
                <div className="time-summary">
                  <DateMark day={dates[day]} ar={ar} />
                  <div className="time-content">
                    <strong>{l('Practice problems', 'مسائل تدريبية')}</strong>
                    <span>
                      {l('10B Physics · ', 'فيزياء 10B · ')}
                      <label className="inline-select">
                        {l(work + ' min', work + ' دقيقة')}
                        <ChevronDown size={13} />
                        <select
                          aria-label={l('Workload', 'مدة العمل')}
                          value={work}
                          onChange={(e) => changeBrief(day, +e.target.value)}
                        >
                          {[30, 60, 90, 120, 150, 180].map((n) => (
                            <option key={n} value={n}>
                              {l(n + ' min', n + ' دقيقة')}
                            </option>
                          ))}
                        </select>
                      </label>
                    </span>
                  </div>
                </div>
                <div className="due-check">
                  <label className="inline-select">
                    {l('Due ', 'التسليم ')}
                    {printDay(day)}
                    <ChevronDown size={14} />
                    <select
                      aria-label={l('Due by', 'التسليم')}
                      value={day}
                      onChange={(e) => changeBrief(+e.target.value, work)}
                    >
                      {dates.map((d, n) => (
                        <option key={d} value={n}>
                          {printDay(n)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span data-ok={grade.fits[day] === grade.total - grade.unknown} aria-live="polite">
                    {l(
                      grade.fits[day] + ' of ' + (grade.total - grade.unknown) + ' have time',
                      grade.fits[day] + ' من ' + (grade.total - grade.unknown) + ' لديهم وقت كافٍ',
                    )}
                  </span>
                </div>
                <small className="protected">
                  <ShieldCheck size={16} />
                  {l(
                    grade.unknown + ' students kept their availability private.',
                    grade.unknown + ' أبقوا أوقاتهم خاصة.',
                  )}
                </small>
                <div className="actions">
                  {best > day ? (
                    <>
                      <button className="primary" onClick={() => changeBrief(best, work)}>
                        {l('Try ', 'جرّب ')}
                        {printDay(best)}
                      </button>
                      <button onClick={showBrief}>{l('Draft for Teams', 'مسودة تيمز')}</button>
                    </>
                  ) : (
                    <>
                      <button className="primary" onClick={showBrief}>
                        {l('Draft for Teams', 'مسودة تيمز')}
                      </button>
                      {day !== 1 && (
                        <button onClick={() => changeBrief(1, work)}>
                          {l('Try Tuesday', 'جرّب الثلاثاء')}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </section>
            )}
            {!pending && !last.blocked && role === 'admin' && (
              <div className="actions secondary">
                <button className="primary" onClick={() => open('access')}>
                  {l('Manage connectors', 'إدارة المصادر')}
                </button>
                <button onClick={() => open('classes')}>{l('Review classes', 'مراجعة الصفوف')}</button>
              </div>
            )}
          </div>
        </div>
      </main>
      <footer className="dock">
        <form onSubmit={submit} className="composer">
          <button
            type="button"
            className="tool"
            onClick={() => open('tools')}
            disabled={pending}
            aria-label={l('Add or explore', 'إضافة أو استكشاف')}
          >
            <Plus size={22} />
          </button>
          <textarea
            ref={edit}
            dir="auto"
            aria-label={l('Message Murshid', 'راسل مرشد')}
            placeholder={pending ? l('Checking…', 'أراجع…') : l('Message Murshid…', 'راسل مرشد…')}
            maxLength={260}
            rows={1}
            value={input}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!pending) void send(input);
              }
            }}
          />
          {pending ? (
            <button key="stop" type="button" onClick={stop} className="send" aria-label={l('Stop', 'إيقاف')}>
              <span className="stop" />
            </button>
          ) : (
            <button
              key="go"
              type={input.trim() ? 'submit' : 'button'}
              className="send"
              aria-label={input.trim() ? l('Send', 'إرسال') : l('Start a message', 'كتابة رسالة')}
              onClick={(e) => {
                if (!input.trim()) {
                  e.preventDefault();
                  focus();
                }
              }}
            >
              <ArrowUp size={22} strokeWidth={2.3} />
            </button>
          )}
        </form>
        <button className="privacy-note" onClick={() => open('guide')}>
          {input.length > 225
            ? l(260 - input.length + ' characters left', 260 - input.length + ' حرف متبقٍ')
            : hostedAI
              ? l('Sample week · Use fictional details with AI', 'أسبوع تجريبي · استخدم بيانات افتراضية فقط')
              : l('Sample week · Offline planner', 'أسبوع تجريبي · التخطيط محلي')}
        </button>
      </footer>
      {sheet && (
        <Sheet
          key={sheet}
          title={headings[sheet]}
          close={close}
          back={stack.length > 1 ? back : undefined}
          ar={ar}
        >
          {contents(sheet)}
        </Sheet>
      )}
    </div>
  );
}
function App() {
  const params = new URLSearchParams(location.search);
  const [w, write] = useState(openWeek);
  const [session, reset] = useState(0);
  const [trial, setTrial] = useState<Assignment>();
  const [ar, lang] = useState(params.get('lang') === 'ar');
  const [role, select] = useState<Role>(
    params.get('role') === 'teacher' ? 'teacher' : params.get('role') === 'admin' ? 'admin' : 'student',
  );
  const [light, setLight] = useState(params.get('theme') !== 'dark');
  const l: Localise = (en, arabic) => (ar ? arabic : en);
  useLayoutEffect(() => {
    document.documentElement.lang = ar ? 'ar' : 'en';
    document.documentElement.dir = ar ? 'rtl' : 'ltr';
  }, [ar]);
  return (
    <Conversation
      key={role + '-' + session}
      ar={ar}
      l={l}
      w={w}
      write={write}
      trial={trial}
      select={(next, assignment) => {
        setTrial(assignment);
        select(next);
      }}
      role={role}
      light={light}
      toggle={() => setLight(!light)}
      lang={() => lang(!ar)}
      reset={() => {
        setTrial(undefined);
        write(openWeek());
        reset((n) => n + 1);
        select('student');
      }}
    />
  );
}
createRoot(document.getElementById('root')!).render(<App />);
