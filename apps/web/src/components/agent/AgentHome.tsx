'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  ChevronsUpDown,
  ChevronUp,
  Layers,
  Sunrise,
  Sparkles,
  PanelsTopLeft,
  Clock3,
  AudioLines,
  Plug,
  Clipboard,
  MessageCircle,
  ThumbsUp,
  Compass,
  FilePlus2,
  Files,
  GraduationCap,
  HandHeart as HandHeartIcon,
  LayoutDashboard,
  ListChecks,
  LockKeyhole,
  Menu,
  Moon,
  PanelLeft,
  Plus,
  RotateCcw,
  School,
  Search,
  Sun,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { clock, rankListings, type Match, type View } from '@murshid/core/compass';
import { addReport, editedWeek, propose, update, type Reply } from '../judges/week';
import { askJudge, hostedAI, studentFacts, type Advice } from '../judges/cloud';
import { checkEdit, interpret, type Draft } from '../judges/interpret';
import { planImpact } from '../manager/proposals';
import { reviewed } from '../manager/organizers';
import {
  route,
  suggestion,
  dayOverview,
  classDigest,
  dateLabel,
  refineSearch,
  teacherCommand,
  teamWork,
  shortlist,
  type DocKind,
} from './decisions';
import { weekFile, schoolList, handover, type AgentFile } from './documents';
import { Studio, CvBuilder, Panel, type Localise } from './Studio';
import { Calendar, Colleges, Creations, FileList, Opportunities, Team } from './Tools';
import { staffDocument, StudentBrief, Checkins, type Inspect, type Sample } from './Brief';
import { Companion } from './Companion';
import { ClassThread, type TeacherAsk } from './ClassThread';
import type { AskClass } from './class-check';
import { Sharing, StudentSources, Connectors, RoutineEditor, type WriteAction } from './Personal';
import { MessageActions, ReadAloud } from './MessageActions';
import MurshidGuide from '../guide/MurshidGuide';
import { Activity, Banner, Followups } from '../judges/AgentActivity';
import { Agenda } from '../judges/Agenda';
import './agent.css';
import '../judges/planner.css';

type Page =
  | 'class'
  | 'routine'
  | 'sources'
  | 'agent'
  | 'today'
  | 'calendar'
  | 'create'
  | 'files'
  | 'school'
  | 'team'
  | 'college'
  | 'opportunities'
  | 'privacy'
  | 'support'
  | 'management';
type Item = [Page, LucideIcon, string, string];
type Line = {
  steps?: string[];
  question?: string;
  answer: string;
  blocked?: boolean;
  advice?: Advice | 'pending';
};

export type Bridge = {
  compose: (submit: (s: string) => void) => ReactNode;
  ask: (s: string) => void;
  clear: () => void;
  transcript: ReactNode;
  count: number;
  busy: boolean;
  access?: ReactNode;
  remote: boolean;
};
export type AgentOptions = {
  sample?: Sample;
  askClass: AskClass;
  write: WriteAction;
  chooseCourse?: (id: string) => void;
  inspect: Inspect;
  switchRole?: () => void;
  changeLanguage: () => void;
  scope?: { course: string; target: string };
  effort?: number;
  chooseEffort?: (n: number) => void;
  demo?: boolean;
  openGuide?: boolean;
  onGuided?: () => void;
  matches?: Match[];
  files: AgentFile[];
  saveFiles: (files: AgentFile[]) => void;
};
type Props = AgentOptions & { view: View; ar: boolean; bridge?: Bridge };

export default function AgentHome({
  view: v,
  ar,
  sample,
  write,
  askClass,
  chooseCourse,
  inspect,
  switchRole,
  changeLanguage,
  bridge,
  scope,
  effort = 120,
  chooseEffort = () => {},
  demo,
  openGuide,
  onGuided,
  matches,
  files,
  saveFiles,
}: Props) {
  const l: Localise = (en, arabic) => (ar ? arabic : en);
  const isStudent = v.role === 'student',
    admin = v.role === 'admin';
  const [page, show] = useState<Page>(sample?.start ?? 'agent');
  const [query, filter] = useState('');
  const [open, setOpen] = useState(false),
    [compact, collapse] = useState(false);
  const [guide, explain] = useState(!!openGuide);
  useEffect(() => {
    if (openGuide) explain(true);
  }, [openGuide]);
  const [search, find] = useState(''),
    [searching, setSearching] = useState(false);
  const [lightMode, setLightMode] = useState(false);
  const light = sample?.light ?? lightMode;
  const toggle = sample?.setLight ?? setLightMode;
  const [text, type] = useState('');
  const [lines, add] = useState<Line[]>([]);
  const cloud = sample && hostedAI;
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [draft, preview] = useState<Draft>();
  useEffect(() => {
    if (draft && sample?.week.revision !== draft.basedOn) preview(undefined);
  }, [draft, sample?.week.revision]);
  const [editing, edit] = useState<{ file: AgentFile; index: number }>();
  const [building, cv] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [minutes, estimate] = useState(90);
  const [chosen, setDay] = useState(-1);
  const [reading, read] = useState(false);
  const [checking, check] = useState(false);
  const [context, options] = useState(false);
  const [request, sendTeacher] = useState<TeacherAsk>();
  const [group, setGroup] = useState(scope?.course ?? '');
  const [back, pushBack] = useState<{ id: Page; q: string; group: string }[]>([]);
  const [forward, pushForward] = useState<{ id: Page; q: string; group: string }[]>([]);
  const [channelList, listChannels] = useState(false);
  const [account, showAccount] = useState(false);
  const classes = v.role === 'student' ? [] : v.courses;
  const course = classes.find((c) => c.id === group) ?? classes[0];
  const activeScope = { course: course?.id ?? '', target: scope?.target ?? '' };
  const currentClass = course?.id ?? '';
  const roleName = (id: string) =>
    id === 'student'
      ? l('Student', 'الطالب')
      : id === 'admin'
        ? l('Admin', 'المشرف')
        : l('Teacher', 'المعلّم');
  const follow = () =>
    requestAnimationFrame(() => {
      const el = main.current;
      if (el) el.scrollTop = el.scrollHeight;
    });

  const [reacting, react] = useState(false);
  const [action, signal] = useState(0);
  const [changed, change] = useState('');
  const main = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const samples = !!sample;
  const incoming =
    sample && v.role === 'student' && v.access.teams && sample.week.campus.work[0].recipients !== null;
  const contextSearch = useRef('');
  const info = v.role === 'student' ? suggestion(v, ar) : undefined;
  const openCount = info?.plan.open.length ?? 0;
  const studentMatches =
    matches ?? (v.role === 'student' ? rankListings(reviewed, v.journal, v.now, v.profile) : []);
  const role = isStudent
    ? l('Student', 'الطالب')
    : admin
      ? l('Supervisor', 'المشرف')
      : l('Teacher', 'المعلّم');
  const currentRole = sample
    ? l('Sample class', 'صف تجريبي')
    : demo
      ? l('Demo', 'تجربة')
      : l('Workspace', 'مساحة العمل');
  const firstAction = useRef<string | undefined>(undefined);
  const signature = info?.intent + '|' + info?.detail;
  useEffect(() => {
    if (
      firstAction.current !== undefined &&
      firstAction.current !== signature &&
      info &&
      !sample &&
      page !== 'agent'
    ) {
      change(
        info.intent === 'conflict' ? info.detail : l('Your study plan has changed.', 'تغيرت خطتك الدراسية.'),
      );
    }
    firstAction.current = signature;
  }, [signature, page]);
  useEffect(() => {
    if (!action) return;
    react(true);
    const timer = setTimeout(() => react(false), 1250);
    return () => clearTimeout(timer);
  }, [action]);
  useEffect(() => {
    if (!open) return;
    const first = root.current?.querySelector<HTMLElement>('.ma-rail .ma-mobile');
    first?.focus();
    const narrow = matchMedia('(max-width: 840px)');
    const resize = () => {
      if (!narrow.matches) setOpen(false);
    };
    narrow.addEventListener('change', resize);
    return () => narrow.removeEventListener('change', resize);
  }, [open]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape') {
        options(false);
        listChannels(false);
        showAccount(false);
        setOpen(false);
        if (root.current?.dataset.menu === 'true')
          requestAnimationFrame(() =>
            root.current?.querySelector<HTMLElement>('.ma-top .ma-mobile')?.focus(),
          );
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching(true);
        find('');
      }
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    const el = main.current;
    if (!el) return;
    const id = requestAnimationFrame(() => {
      if (
        (page === 'agent' && (lines.length || draft || bridge?.count)) ||
        ((page === 'agent' || page === 'class') && request)
      )
        el.scrollTop = el.scrollHeight;
      else el.scrollTop = 0;
    });
    return () => cancelAnimationFrame(id);
  }, [page, lines, draft, bridge?.count, bridge?.busy, action]);
  useEffect(() => {
    if (!feedback) return;
    const id = setTimeout(() => setFeedback(''), 3800);
    return () => clearTimeout(id);
  }, [feedback]);
  function navigateHistory(direction: 'back' | 'forward') {
    const next = direction === 'back' ? back.at(-1) : forward.at(-1);
    if (!next) return;
    const here = { id: page, q: query, group: currentClass };
    if (direction === 'back') {
      pushBack((a) => a.slice(0, -1));
      pushForward((a) => [...a, here]);
    } else {
      pushForward((a) => a.slice(0, -1));
      pushBack((a) => [...a, here]);
    }
    go(next.id, next.q, true);
    if (next.group) {
      setGroup(next.group);
      chooseCourse?.(next.group);
    }
  }
  function go(id: Page, q = '', historic = false) {
    options(false);
    listChannels(false);
    showAccount(false);
    if (!historic && (id !== page || query !== q)) {
      pushBack((a) => [...a.slice(-24), { id: page, q: query, group: currentClass }]);
      pushForward([]);
    }
    if (id === 'class' && q) {
      setGroup(q);
      chooseCourse?.(q);
      sendTeacher(undefined);
      sample?.pick(-1);
    }
    if (id !== 'agent' && id !== 'class') sendTeacher(undefined);
    contextSearch.current = q;
    show(id);
    filter(q);
    setOpen(false);
    setSearching(false);
    signal((n) => n + 1);
    if (id === 'agent') change('');
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }
  function reply(answer: string, question?: string, blocked = false) {
    if (blocked) pending.current?.abort();
    add((prev) => [...(blocked ? [] : prev.slice(-11)), { answer, question, blocked }]);
    if (blocked) bridge?.clear();
    go('agent');
  }
  const conflictMessage = l(
    'I couldn’t fit that change into the current week. Check the day and time, or try a shorter session. Your saved calendar is unchanged.',
    'لم أتمكن من إجراء التعديل. راجع اليوم والوقت أو جرّب جلسة أقصر. لم يتغير التقويم.',
  );
  const latestWeek = useRef(sample?.week);
  useEffect(() => {
    latestWeek.current = sample?.week;
  }, [sample?.week]);
  // Only free-form student requests can propose changes. The model never saves a week.
  function advise(message: string, fallback: string, week = sample?.week, local?: Reply) {
    if (!cloud || !week) return reply(fallback, message);
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const facts = isStudent ? studentFacts(week, false) : undefined;
    const steps = facts
      ? [
          ...(facts.pendingReport
            ? [l('Found the sample Teams assignment', 'وجدت تكليف تيمز التجريبي')]
            : []),
          facts.tasks
            ? l('Read ' + facts.slots.length + ' saved study blocks', 'راجعت فترات الدراسة المحفوظة')
            : l('Checked the calendar for saved study blocks', 'راجعت فترات الدراسة المحفوظة'),
        ]
      : [l('Checked the current role', 'تحققت من الدور الحالي')];
    const turn: Line = { question: message, answer: fallback, advice: 'pending', steps };
    const previous = lines.at(-1);
    add((old) => [...old.slice(-11).filter((item) => item.advice !== 'pending'), turn]);
    go('agent');
    void askJudge(
      {
        role: v.role,
        message,
        ar,
        facts: facts ?? {},
        ...(local && isStudent && { schedule: true }),
        previous:
          previous?.advice !== 'pending' && previous?.advice?.source === 'model'
            ? previous.question
            : undefined,
      },
      controller.signal,
    ).then((advice) => {
      if (controller.signal.aborted) return;
      pending.current = null;
      let answer = advice.text || fallback;
      const completed = [...steps];
      if (advice.source === 'model')
        completed.push(l('Received a reply from GPT-6 Luna', 'تلقيت ردًا من GPT-6 Luna'));
      if (local && isStudent && advice.source !== 'safety') {
        let next: Draft | undefined;
        if (latestWeek.current !== week) {
          answer = l(
            'The calendar changed while I was checking. Please ask again.',
            'تغير التقويم أثناء التحقق. أعد الطلب.',
          );
        } else if (advice.source === 'model') {
          if (advice.proposal) {
            next = interpret(week, advice.proposal, ar, minutes);
            if (!next) answer = conflictMessage;
          }
        } else if (local.edit) {
          next = checkEdit(week, local.edit, local.text);
          if (!next) answer = conflictMessage;
        }
        if (next)
          completed.push(
            l('Checked for overlaps and missed deadlines', 'تحققت من التعارضات والمواعيد النهائية'),
          );
        preview(next);
      }
      add((old) =>
        old.map((item) =>
          item === turn
            ? { ...turn, steps: completed, advice, answer, blocked: advice.source === 'safety' }
            : item,
        ),
      );
    });
  }
  function newFile(file: AgentFile) {
    cv(false);
    options(false);
    signal((n) => n + 1);
    const next = [file, ...files].slice(0, 25);
    saveFiles(next);
    edit({ file, index: 0 });
  }
  function makeBrief(q: string) {
    if (v.role === 'student') return;
    const command = teacherCommand(q, v.now.day);
    if (command.invalid)
      return reply(
        l('Choose 30, 60, 90, 120, 150 or 180 minutes.', 'اختر ٣٠ أو ٦٠ أو ٩٠ أو ١٢٠ أو ١٥٠ أو ١٨٠ دقيقة.'),
      );
    const duration = command.minutes ?? sample?.minutes ?? effort;
    const stats = classDigest(v, duration, currentClass, activeScope.target);
    if (v.role === 'admin' || !stats.count)
      return reply(
        l('Ask a linked teacher to prepare the assignment.', 'اطلب من المعلم المرتبط بالصف إعداد التكليف.'),
      );
    const selection = sample?.selected ?? chosen;
    const day =
      command.day >= 0 ? command.day : selection >= 0 ? selection : sample ? 1 : Math.max(0, stats.first);
    if (sample) {
      sample.setMinutes(duration);
      sample.pick(day);
    } else {
      chooseEffort(duration);
      setDay(day);
    }
    newFile(
      staffDocument(v, ar, duration, day, activeScope, currentClass === 'physics' ? sample : undefined),
    );
  }
  function planReport(duration = minutes) {
    if (!sample || !incoming) return;
    const planned = addReport(sample.week, duration);
    sample.save(planned);
    go('agent');
    preview(undefined);
    setFeedback(l('Physics added to Calendar.', 'أضفت الفيزياء إلى التقويم.'));
    if (cloud)
      advise(
        l('Plan my report', 'خطّط لتقريري'),
        l(
          'I added the report to your calendar. Review the study blocks above.',
          'أضفت التقرير إلى تقويمك. راجع فترات الدراسة أعلاه.',
        ),
        planned,
      );
  }
  function make(type: DocKind) {
    if (type === 'brief') return makeBrief('');
    if (v.role !== 'student') return;
    if (type === 'cv') cv(true);
    if (type === 'team') go('team');
    if (type === 'colleges') go('college');
    if (type === 'competition') go('opportunities');
    if (type === 'week') {
      if (!openCount) {
        reply(
          l(
            'I need at least one task to prepare your study plan.',
            'أحتاج إلى مهمة واحدة على الأقل لإعداد الخطة.',
          ),
        );
        return;
      }
      newFile(weekFile(v, ar));
    }
  }
  function ask(raw: string) {
    const q = raw.trim();
    if (!q || bridge?.busy) return;
    if (pending.current) {
      pending.current.abort();
      pending.current = null;
      add((old) => old.filter((item) => item.advice !== 'pending'));
    }
    type('');
    read(false);
    options(false);
    let intent = route(q, ar);
    // A timed team meeting, contest or college visit is a calendar request.
    if (
      cloud &&
      isStudent &&
      ['team', 'competitions', 'college', 'cv', 'privacy'].includes(intent.kind) &&
      /\b(?:tonight|today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|hours?|minutes?|reschedule)\b|\d\s*(?:am|pm)|اليوم|غد|ساعة|دقيقة/i.test(
        q,
      )
    )
      intent = { kind: 'planner' };
    if (intent.kind === 'safety') {
      preview(undefined);
      return reply(intent.text, undefined, true);
    }
    if (/^(?:show |open |go to )?(?:my )?(?:files|documents|artifacts?|ملفاتي|الملفات)[.?!؟]?$/i.test(q))
      return go('files');
    if (
      isStudent &&
      /^(?:go to |open |show )?(?:school|schoolwork|assignments|school channel|المدرسة|التكليفات)[.?!؟]?$/i.test(
        q,
      )
    )
      return go('school');
    if (isStudent && /^(?:go to |open )?(?:team|team channel|الفريق)[.?!؟]?$/i.test(q)) return go('team');
    if (
      /^(?:what can you do|help|how does this work|guide|show me around|الدليل|كيف تعمل|ماذا يمكنك أن تفعل)[.?!؟]?$/i.test(
        q,
      )
    )
      return explain(true);
    if (
      isStudent &&
      /^(?:show |open |help me |let.s )?(?:create|creations|make|new document|إنشاء|أنشئ مستنداً)[.?!؟]?$/i.test(
        q,
      )
    )
      return go('create');
    if (v.role === 'student') {
      const overview = dayOverview(v, q, ar, incoming ? minutes : undefined);
      if (overview && intent.kind === 'planner' && (!cloud || /^what.?s next today[?]?$/i.test(q)))
        return reply(overview, q);
      if (
        incoming &&
        /^(?:(?:yes|ok|sure|please)[, ]*)?(?:plan it|add it|schedule (?:it|that)|put it on my calendar|set it up|plan the assignment|خطط له|أضفه)[.?!؟ ]*$/i.test(
          q,
        )
      )
        return planReport();
      if (
        sample &&
        sample.week.undo.length &&
        /^(?:undo(?: (?:it|that|the last change))?|تراجع عن التغيير)[.?!؟ ]*$/i.test(q) &&
        !draft
      ) {
        sample.save(update(sample.week, 'undo'));
        return reply(l('I restored the previous plan.', 'أعدت الخطة السابقة.'), q);
      }
      if (/^(?:(?:what(?:’|')?s|what is) (?:a |the )?)?(?:liveliness|workload) score[.?!؟ ]*$/i.test(q))
        return reply(
          l(
            'It’s the share of a proposed assignment that fits before the deadline. I round down to the nearest quarter. You can turn it off in Sharing. Your activities and times stay private.',
            'هو نسبة المهمة التي تتّسع قبل الموعد مقربة للربع الأدنى. يمكنك إيقافها من المشاركة وتبقى تفاصيل أنشطتك وأوقاتها خاصة.',
          ),
          q,
        );
    }
    if (
      isStudent &&
      /^(?:hi|hey|hello|hey murshid|hello murshid|hi murshid|مرحبا|أهلا|السلام عليكم)[.!؟?]*$/i.test(q)
    )
      return advise(
        q,
        l(
          'Hi! I can plan your week, look for competitions, or help prepare your CV. Try “Find AI universities in Dubai”.',
          'أهلًا! أساعدك في تنظيم أسبوعك والعثور على مسابقات وإعداد سيرتك. جرّب «جامعات الذكاء الاصطناعي في دبي».',
        ),
      );
    if (draft && sample && /^(?:cancel|discard|never mind|no thanks|تراجع|إلغاء|الغ)[.?!؟]?$/i.test(q)) {
      preview(undefined);
      return reply(l('Cancelled. Your saved plan is unchanged.', 'ألغيت المعاينة. لم تتغير الخطة.'), q);
    }
    if (
      draft &&
      sample &&
      /^(?:sure|yes|apply( it| plan)?|save( it)?|ok(ay)?|confirm|احفظ|نعم|اعتمد)[.?!؟]?$/i.test(q)
    ) {
      return reply(
        l(
          'Choose “Apply plan” on the preview to confirm the exact times.',
          'اختر «اعتماد الخطة» لتأكيد المواعيد المعروضة.',
        ),
        q,
      );
    }
    if (cloud && admin && /^(how|why|what|can|could|when|which|كيف|ما |هل|لماذا)|[?؟]/i.test(q))
      return advise(
        q,
        l('Open Connectors to review access for each student.', 'افتح المصادر لمراجعة صلاحيات كل طالب.'),
      );
    if (intent.kind === 'dashboard') return admin && sample ? go('management') : inspect('home');
    if (/connectors?|school (?:e-?mail|sources)|teams account|موصلات|البريد المدرسي|مصادر المدرسة/i.test(q))
      return go(v.role === 'teacher' ? 'management' : 'sources');
    if (
      isStudent &&
      /daily routine|edit (?:my )?(?:meals|routine)|routine settings|روتيني|الروتين اليومي/i.test(q)
    )
      return go('routine');
    if (intent.kind === 'support') return go(isStudent ? 'privacy' : 'support');
    if (intent.kind === 'privacy') return go(isStudent ? 'privacy' : admin ? 'sources' : 'management');
    if (intent.kind === 'brief' && !isStudent) return makeBrief(q);
    if (isStudent) {
      if (intent.kind === 'college') {
        const items = shortlist(q);
        if (
          items.length &&
          /\b(?:create|give me|make|prepare|draft|export|download|build)\b.*\b(?:shortlist|document|file|list|docx|word)\b|أنشئ قائمة|جهز قائمة/i.test(
            q,
          )
        )
          return newFile(schoolList(items, ar));
        return go('college', q);
      }
      if (intent.kind === 'planner' && (page === 'college' || page === 'opportunities')) {
        const refinement = refineSearch(page, contextSearch.current, q);
        if (refinement !== undefined) return go(page, refinement);
      }
      if (intent.kind === 'competitions') return go('opportunities', q);
      if (intent.kind === 'cv') return cv(true);
      if (intent.kind === 'team') {
        if (/(?:draft|prepare|make|create|write|build|جهز|أنشئ|أعد)/i.test(q))
          return newFile(handover(teamWork(v)[0], ar));
        return go('team');
      }
      if (intent.kind === 'week') return make('week');
      if (/^(?:calendar|show (?:my )?calendar|open (?:my )?calendar|تقويمي|التقويم)[.?؟]?$/i.test(q))
        return go('calendar');
      if (/^(?:today|today’s tasks|today's tasks|my tasks|مهام اليوم|اليوم)[.?؟]?$/i.test(q))
        return go('today');
    }
    if (!isStudent && /\b(?:manage|permissions|access|classes)\b|صلاحيات|إدارة|الصفوف/i.test(q))
      return go(admin ? 'sources' : 'management');
    if (!isStudent) {
      const command = teacherCommand(q, v.now.day);
      if (command.invalid)
        return reply(
          l(
            'Use a workload estimate between 30 and 180 minutes, in 30-minute steps.',
            'اختر مدة بين ٣٠ و١٨٠ دقيقة بزيادات ٣٠ دقيقة.',
          ),
          q,
        );
      if (
        !admin &&
        (command.day >= 0 ||
          command.minutes ||
          /\b(?:check|why|reason|available|availability|explain|what about|how about|who can|fit|deadline|compare|workload|capacity|liveliness)\b|تسليم|قارن|لماذا|ليش|تحقق|افحص|متاح/i.test(
            q,
          ))
      ) {
        const match = classes.find((x) =>
          x.name
            .toLowerCase()
            .split(/ +|·/)
            .some((part) => part.length > 1 && q.toLowerCase().includes(part)),
        );
        if (match) {
          setGroup(match.id);
          chooseCourse?.(match.id);
        }
        if (command.day >= 0) setDay(command.day);
        add([]);
        bridge?.clear();
        if (page !== 'class') go('agent');
        sendTeacher((prev) => ({ query: q, id: (prev?.id ?? 0) + 1 }));
        return;
      }
      if (sample) {
        return advise(
          q,
          admin
            ? l(
                'Choose Connectors to manage a student’s school sources, or open Classes to see teacher assignments.',
                'اختر المصادر لإدارة صلاحيات الطالب أو الصفوف لعرض المعلمين.',
              )
            : l(
                'I can check class deadlines, see check-in requests or draft a Teams brief. Try “Check Tuesday for 120 minutes”.',
                'أستطيع مقارنة المواعيد أو مراجعة طلبات المتابعة أو إعداد مسودة تيمز.',
              ),
        );
      }
    }
    if (sample) {
      if (
        incoming &&
        /^(?:(?:yes|ok|please)[, ]+)*(?:plan|schedule|add|accept)(?: my| the)?(?: physics| lab| physics lab)? report(?: for \d+ minutes)?[.?!]?$|^خطّ?ط لتقريري/i.test(
          q,
        )
      ) {
        const duration = teacherCommand(q, v.now.day);
        if (duration.invalid)
          return reply(
            l('Choose the time estimate above, then plan the report.', 'اختر المدة أعلاه ثم خطّط للتقرير.'),
            q,
          );
        return planReport(duration.minutes ?? minutes);
      }
      preview(undefined);
      const result = propose(sample.week, q, ar);
      if (result.safety || result.intent === 'integrity') return reply(result.text, undefined, true);
      if (cloud) return advise(q, result.text, sample.week, result);
      if (result.edit) {
        const next = checkEdit(sample.week, result.edit, result.text);
        if (!next) return reply(conflictMessage, q);
        preview(next);
      }
      return reply(result.text, q);
    }
    if (bridge) {
      add([]);
      go('agent');
      bridge.ask(q);
    }
  }
  const menu: Item[] = [
    [
      'agent',
      sample ? MessageCircle : Layers,
      sample ? l('Ask Murshid', 'اسأل مرشد') : l('Murshid', 'مرشد'),
      'copper',
    ],
    ...(isStudent
      ? ([
          ['today', ListChecks, l('Today', 'اليوم'), 'copper'],
          ['create', PanelsTopLeft, l('Create', 'إنشاء'), 'copper'],
          ['calendar', CalendarDays, l('Calendar', 'التقويم'), 'copper'],
        ] as Item[])
      : ([
          ['support', HandHeartIcon, l('Check-ins', 'المتابعات'), 'copper'],
          ...(admin
            ? [['sources', Plug, l('Connectors', 'المصادر'), 'copper']]
            : [['create', PanelsTopLeft, l('Create', 'إنشاء'), 'copper']]),
        ] as Item[])),
    ...(!admin ? ([['files', Files, l('Files', 'الملفات'), 'copper']] as Item[]) : []),
  ];
  const channels: Item[] = isStudent
    ? [
        ['school', School, l('School', 'المدرسة'), 'blue'],
        ['team', Users, l('Team', 'الفريق'), 'peach'],
        ['college', GraduationCap, l('College', 'الجامعة'), 'pink'],
        ['opportunities', Compass, l('Opportunities', 'الفرص'), 'blue'],
      ]
    : [
        [
          'management',
          Users,
          admin ? l('Class access', 'صلاحيات الصفوف') : l('Class management', 'إدارة الصف'),
          'gray',
        ],
      ];
  const personal: Item[] = isStudent
    ? [
        ['routine', Clock3, l('Daily routine', 'الروتين اليومي'), 'gray'],
        ['privacy', LockKeyhole, l('Sharing', 'المشاركة'), 'gray'],
        ['sources', Plug, l('Connectors', 'المصادر'), 'gray'],
      ]
    : [];
  const everything = [...menu, ...channels, ...personal];
  const current = everything.find((row) => row[0] === page) ?? menu[0];
  const currentName = page === 'class' ? course?.name : current[2];
  const pages = (items: Item[]) =>
    items.map(([key, Icon, name, tint]) => (
      <button
        key={key}
        title={name}
        aria-label={name}
        aria-current={page === key ? 'page' : undefined}
        onClick={() => go(key)}
      >
        <Icon size={17} data-tint={tint} />
        <span>{name}</span>
        {(key === 'today' && openCount > 0) || (key === 'school' && (incoming || changed)) ? (
          <i className="ma-dot" />
        ) : key === 'files' && files.length ? (
          <small>{files.length}</small>
        ) : null}
      </button>
    ));
  const reset = () => {
    pending.current?.abort();
    add([]);
    type('');
    preview(undefined);
    bridge?.clear();
    go('agent');
  };

  const promised = draft && sample?.week.revision === draft.basedOn ? editedWeek(draft.week) : null;
  const impact = promised && info ? planImpact(info.plan.blocks, promised.blocks) : undefined;
  const after = impact?.added[0] ?? impact?.moved[0]?.after[0];
  const active = page === 'agent' || page === 'school' || page === 'class';
  const closed = search.trim().toLowerCase();
  const dashboard = () => {
    if (sample && admin) go('management');
    else inspect('home');
  };
  const faceState =
    checking || bridge?.busy || lines.at(-1)?.advice === 'pending'
      ? 'checking'
      : reading
        ? 'reading'
        : lines.at(-1)?.blocked
          ? 'quiet'
          : reacting
            ? 'happy'
            : 'idle';
  const drawer = (
    <>
      {sample && (
        <div className="mj-brand">
          <i>
            <Sunrise size={24} />
          </i>
          <span>{l('Murshid', 'مرشد')}</span>
        </div>
      )}
      <div className="ma-rail-head">
        <button
          aria-label={l('Toggle sidebar', 'تبديل الشريط الجانبي')}
          className="ma-icon ma-desktop"
          onClick={() => collapse(!compact)}
        >
          <PanelLeft size={19} />
        </button>
        <button
          aria-label={l('Search', 'بحث')}
          title={l('Search', 'بحث')}
          className="ma-icon"
          onClick={() => {
            setSearching(true);
            find('');
          }}
        >
          <Search size={19} />
        </button>
        <button
          className="ma-icon ma-desktop"
          title={l('Back', 'السابق')}
          aria-label={l('Back', 'السابق')}
          disabled={!back.length}
          onClick={() => navigateHistory('back')}
        >
          <ChevronLeft size={19} />
        </button>
        <button
          className="ma-icon ma-desktop"
          title={l('Forward', 'التالي')}
          aria-label={l('Forward', 'التالي')}
          disabled={!forward.length}
          onClick={() => navigateHistory('forward')}
        >
          <ChevronRight size={19} />
        </button>
        <button
          aria-label={l('Close menu', 'أغلق القائمة')}
          className="ma-icon ma-mobile"
          onClick={() => setOpen(false)}
        >
          <X size={20} />
        </button>
      </div>
      <nav className="ma-nav" aria-label={l('My workspace', 'مساحتي')}>
        {pages(menu)}
        <h2>{isStudent ? l('Channels', 'القنوات') : l('Classes', 'الصفوف')}</h2>
        {v.role !== 'student' &&
          classes.map((c, i) => (
            <button
              key={c.id}
              aria-current={page === 'class' && c.id === currentClass ? 'page' : undefined}
              title={c.name}
              onClick={() => go('class', c.id)}
            >
              <BookOpen size={17} data-tint={i % 2 === 0 ? 'pink' : 'blue'} />
              <span>{c.name}</span>
            </button>
          ))}
        {pages(channels)}
        {isStudent && (
          <>
            <h2>{l('Personal', 'خاص')}</h2>
            {pages(personal)}
          </>
        )}
        {!!files.length && (
          <>
            <h2>{l('Recent files', 'أحدث الملفات')}</h2>
            {files.slice(0, 3).map((f, i) => (
              <button
                key={i}
                title={f.title}
                onClick={() => {
                  edit({ file: f, index: i });
                  setOpen(false);
                }}
              >
                <Files data-tint="gray" size={16} />
                <span>{f.title}</span>
              </button>
            ))}
          </>
        )}
      </nav>
      <div className="ma-foot">
        <button
          className="ma-profile"
          onClick={() => {
            setOpen(false);
            if (switchRole) switchRole();
            else showAccount(true);
          }}
        >
          <span className="ma-avatar">{v.actor.name?.trim().slice(0, 1) || role[0]}</span>
          <span>
            <b>{v.actor.name || role}</b>
            <small>
              {' '}
              · {v.actor.name === roleName(v.role) || !v.actor.name ? currentRole : roleName(v.role)}
            </small>
          </span>
          <ChevronsUpDown size={16} />
        </button>
      </div>
    </>
  );
  const common = { sample, l, ar, inspect };
  const baseGuide = sample ? 'walkthrough' : isStudent ? 'agent' : v.role;
  return (
    <div
      className={sample ? 'murshid-agent mj' : 'murshid-agent'}
      data-agenda={!!sample && page === 'agent' && isStudent}
      data-home={!!sample && page === 'agent'}
      data-page={page}
      data-thread={lines.length > 0}
      data-busy={faceState === 'checking'}
      ref={root}
      dir={ar ? 'rtl' : 'ltr'}
      lang={ar ? 'ar' : 'en'}
      data-light={light}
      data-mini={compact}
      data-menu={open}
    >
      {open && (
        <button
          className="ma-scrim"
          aria-label={l('Dismiss menu', 'إخفاء القائمة')}
          onClick={() => setOpen(false)}
        />
      )}
      {(channelList || context) && (
        <button
          tabIndex={-1}
          className="ms-outside"
          aria-label={l('Dismiss', 'إغلاق')}
          onClick={() => {
            listChannels(false);
            options(false);
          }}
        />
      )}
      <aside className="ma-rail">{drawer}</aside>
      <div className="ma-body" inert={open}>
        <div className="ma-top">
          <div>
            <button
              className="ma-icon ma-mobile"
              aria-label={l('Open menu', 'افتح القائمة')}
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
            <button
              className="ms-header-title"
              aria-label={l('Channel menu', 'قائمة القنوات')}
              aria-expanded={channelList}
              onClick={() => listChannels(!channelList)}
            >
              {sample ? (
                <>
                  <Sparkles size={17} />
                  <span className="mj-compact-title">
                    {page === 'agent' ? l('Murshid', 'مرشد') : currentName}
                  </span>
                </>
              ) : (
                <Companion size={29} mood={faceState} />
              )}
              <b>{currentName}</b>
              <ChevronDown size={14} />
            </button>
            {channelList && (
              <div className="ms-pop ms-channels">
                {[...menu, ...channels, ...personal].map(([id, Icon, label]) => (
                  <button key={id} onClick={() => go(id)}>
                    <Icon size={16} />
                    {label}
                  </button>
                ))}
                {v.role === 'teacher' &&
                  classes.map((c) => (
                    <button key={c.id} onClick={() => go('class', c.id)}>
                      <BookOpen size={16} />
                      {c.name}
                    </button>
                  ))}
              </div>
            )}
          </div>
          <div className="ma-top-actions">
            {sample && (
              <div className="ma-roles">
                {(['student', 'teacher', 'admin'] as const).map((id) => (
                  <button
                    key={id}
                    aria-pressed={v.role === id}
                    onClick={() => {
                      if (v.role !== id) sample.go(id);
                    }}
                  >
                    {roleName(id)}
                  </button>
                ))}
              </div>
            )}
            <button
              className="ma-icon ma-theme"
              title={l('Change theme', 'غيّر المظهر')}
              aria-label={l('Change theme', 'غيّر المظهر')}
              onClick={() => toggle(!light)}
            >
              {light ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <button className="ma-lang" title={ar ? 'English' : 'العربية'} onClick={changeLanguage}>
              {ar ? 'EN' : 'ع'}
            </button>
            <button
              className="ma-guide-trigger"
              onClick={() => explain(true)}
              aria-label={l('Guide', 'الدليل')}
              title={l('Guide', 'الدليل')}
            >
              <BookOpen size={17} />
              <span>{l('Guide', 'الدليل')}</span>
            </button>
            <button
              className="ma-dashboard"
              title={isStudent ? l('Open planner', 'افتح المخطط') : l('Open dashboard', 'افتح لوحة التحكم')}
              aria-label={
                isStudent ? l('Open planner', 'افتح المخطط') : l('Open dashboard', 'افتح لوحة التحكم')
              }
              onClick={dashboard}
            >
              {isStudent ? <ListChecks size={18} /> : <LayoutDashboard size={18} />}
              {sample && <span>{isStudent ? l('Planner', 'المخطط') : l('Dashboard', 'لوحة التحكم')}</span>}
            </button>
          </div>
        </div>
        <div id="main" ref={main} tabIndex={-1} role="main" className="ma-flow">
          <div className="ma-width">
            <div className="ma-contents" key={page + query}>
              <h1 className="ms-sr">{currentName}</h1>
              <div className="ma-response" data-role={v.role}>
                {sample && (active || page === 'today' || page === 'calendar') ? (
                  <Banner
                    asset={sample.asset}
                    title={
                      page === 'today'
                        ? l('Today’s agenda', 'برنامج اليوم')
                        : page === 'calendar'
                          ? l('Your week', 'أسبوعك')
                          : admin
                            ? l('School access', 'صلاحيات المدرسة')
                            : isStudent
                              ? l('Good afternoon, Sam.', 'مساء الخير، سام.')
                              : l('Class workload', 'عبء الصف')
                    }
                    subtitle={l('Monday, 28 Dec · 3:00 pm', 'الاثنين ٢٨ ديسمبر · ٣ مساءً')}
                  />
                ) : sample ? (
                  <div className="mj-intro">
                    <h2>
                      <span>{currentName}</span>
                    </h2>
                  </div>
                ) : null}
                {sample && !isStudent && active && (
                  <Activity
                    ar={ar}
                    l={l}
                    mood={faceState}
                    steps={[
                      l('Loaded the fictional class roster', 'تم تحميل قائمة الصف التجريبي'),
                      l('Checked access for this role', 'راجعت صلاحيات هذا الدور'),
                    ]}
                    headline={
                      admin
                        ? l('Manage access for your school.', 'أدر صلاحيات مدرستك.')
                        : l('Let’s find a deadline that works for your class.', 'لنجد موعدًا يناسب صفك.')
                    }
                  />
                )}
                {active && !sample && (
                  <div className="ms-time">
                    {sample ? l('Monday, 3:00 pm', 'الإثنين ٣ مساءً') : dateLabel(v.now.day, ar)}
                  </div>
                )}
                {sample && page === 'create' && (
                  <p>
                    {l(
                      'Choose what you’d like to create. I’ll help you prepare an editable draft.',
                      'اختر ما تريد إنشاءه وسأساعدك في إعداد مسودة قابلة للتعديل.',
                    )}
                  </p>
                )}
                {page === 'college' && (
                  <p>
                    {l(
                      'I can compare UAE programmes by subject and city. Select the ones to keep in a Word document.',
                      'أقارن برامج الإمارات حسب التخصص والمدينة. حدّد ما تريد إضافته إلى ملف وورد.',
                    )}
                  </p>
                )}
                {page === 'opportunities' && (
                  <p>
                    {l(
                      'I checked the listings against your week. Open one to review the rules or make a checklist.',
                      'راجعت الفرص مع جدولك. اختر فرصة لمراجعة الشروط وإعداد قائمة.',
                    )}
                  </p>
                )}
                {page === 'files' && (
                  <p>
                    {l(
                      'Your drafts stay in this tab. Download a copy before leaving.',
                      'المسودات في هذه الصفحة فقط. نزّل نسخة قبل المغادرة.',
                    )}
                  </p>
                )}
                {active && v.role === 'student' && (
                  <StudentBrief
                    go={go}
                    minutes={minutes}
                    set={(n) => {
                      estimate(n);
                      react(true);
                      signal((x) => x + 1);
                    }}
                    mood={lines.length ? 'idle' : faceState}
                    onPlan={() => planReport()}
                    v={v}
                    {...common}
                    ask={ask}
                    onShare={() => go('privacy')}
                    onEvents={() => (sample ? go('opportunities') : inspect('explore'))}
                    guide={() => explain(true)}
                  />
                )}
                {active && v.role === 'teacher' && (
                  <ClassThread
                    key={JSON.stringify([
                      currentClass,
                      sample?.week.revision,
                      v.students.filter((s) => course?.members.includes(s.id)).map((s) => [s.id, s.capacity]),
                    ])}
                    v={v}
                    l={l}
                    ar={ar}
                    request={request}
                    sample={sample}
                    course={currentClass}
                    askClass={askClass}
                    make={newFile}
                    effort={effort}
                    setEffort={(n) => {
                      chooseEffort(n);
                    }}
                    busy={check}
                    follow={follow}
                    open={() => go('management')}
                  />
                )}
                {page === 'support' && v.role !== 'student' && (
                  <Checkins v={v} {...common} course={currentClass} />
                )}
                {v.role === 'admin' && page === 'agent' && (
                  <div className="ms-conversation">
                    {sample && (
                      <img className="mj-art" src={sample.asset?.('study')} width="112" height="112" alt="" />
                    )}
                    <p>
                      <b>{l(sample ? 'Sample school' : 'School access', 'صلاحيات المدرسة')}</b>
                    </p>
                    <p>
                      {v.students.length} {l('students across ', 'طلاب في ')}
                      {classes.length}{' '}
                      {l(
                        'classes. You can assign teachers and choose which school sources each student can use.',
                        'صفوف. يمكنك تعيين المعلمين وتحديد مصادر كل طالب.',
                      )}
                    </p>
                    <div className="ms-links">
                      <button className="ms-action" onClick={() => go('sources')}>
                        {l('Manage connectors', 'إدارة المصادر')}
                        <ArrowRight size={15} />
                      </button>
                      <button className="ma-link" onClick={() => go('management')}>
                        {l('Review classes', 'راجع الصفوف')}
                      </button>
                    </div>
                  </div>
                )}
                {page === 'sources' && v.role === 'admin' && (
                  <Connectors
                    v={v}
                    l={l}
                    ar={ar}
                    sample={sample}
                    write={write}
                    setup={() => inspect('tools')}
                  />
                )}
                {page === 'sources' && v.role === 'student' && (
                  <StudentSources v={v} l={l} ar={ar} sample={sample} write={write} />
                )}
                {page === 'routine' && v.role === 'student' && (
                  <RoutineEditor v={v} l={l} ar={ar} write={write} />
                )}
                {page === 'school' && v.role === 'student' && (
                  <div className="ma-school-list">
                    {teamWork(v).map((job, i) => (
                      <article key={i}>
                        <small>
                          {job.subject} · {dateLabel(job.due, ar)} · {clock(job.by)}
                        </small>
                        <b>{job.title}</b>
                        <button className="ma-quiet" onClick={() => newFile(handover(job, ar))}>
                          {l('Prepare a team brief', 'جهّز موجز فريق')}
                          <FilePlus2 size={15} />
                        </button>
                      </article>
                    ))}
                    {!teamWork(v).length && !incoming && (
                      <small>
                        {l(
                          'No outstanding work from your classes. Personal tasks stay in Today.',
                          'لا توجد مهام صفية متبقية. تظهر المهام الخاصة في «اليوم».',
                        )}
                      </small>
                    )}
                  </div>
                )}
                {(page === 'management' || (admin && page === 'class')) && v.role !== 'student' && (
                  <div className="ms-conversation">
                    <p>{l('Here are your linked classes.', 'هذه صفوفك المرتبطة.')}</p>
                    {(page === 'class' ? classes.filter((c) => c.id === currentClass) : classes).map((c) => (
                      <div key={c.id} className="ms-line">
                        <span>
                          <b>{c.name}</b>
                          <small>
                            {v.teachers.find((t) => t.id === c.teacher)?.name || l('Unassigned', 'غير معيّن')}
                          </small>
                        </span>
                        <small>
                          {c.members.length} {l('students', 'طلاب')}
                        </small>
                      </div>
                    ))}
                    {sample && admin ? (
                      <button className="ms-action" onClick={() => go('sources')}>
                        {l('Manage connectors', 'إدارة المصادر')}
                        <ArrowRight size={15} />
                      </button>
                    ) : (
                      <button className="ms-action" onClick={() => inspect('tools')}>
                        {l('Open class tools', 'افتح أدوات الصف')}
                        <ArrowRight size={15} />
                      </button>
                    )}
                  </div>
                )}
                {page === 'create' && <Creations student={isStudent} make={make} l={l} />}
                {page === 'files' && (
                  <FileList
                    files={files}
                    l={l}
                    edit={(index) => edit({ file: files[index], index })}
                    create={() => (isStudent ? go('create') : makeBrief(''))}
                  />
                )}
                {v.role === 'student' && (
                  <>
                    {page === 'privacy' && <Sharing {...common} v={v} write={write} />}
                    {(page === 'today' || page === 'calendar') && info && (
                      <Calendar
                        plan={info.plan}
                        v={v}
                        demo={
                          sample ? { incoming: !!incoming, plan: () => go('agent'), ask, minutes } : undefined
                        }
                        today={page === 'today'}
                        ar={ar}
                        l={l}
                        open={() => inspect('week')}
                      />
                    )}
                    {page === 'team' && <Team l={l} ar={ar} v={v} make={newFile} />}
                    {page === 'college' && (
                      <Colleges
                        refine={(q) => {
                          contextSearch.current = q;
                        }}
                        query={query}
                        l={l}
                        ar={ar}
                        make={newFile}
                      />
                    )}
                    {page === 'opportunities' && (
                      <Opportunities
                        refine={(q) => {
                          contextSearch.current = q;
                        }}
                        matches={studentMatches}
                        query={query}
                        ar={ar}
                        l={l}
                        make={newFile}
                        show={sample ? undefined : (id) => inspect('explore', 'pick:' + id)}
                      />
                    )}
                  </>
                )}
              </div>
            </div>
            {sample && isStudent && page === 'agent' && (
              <Agenda
                week={sample.week}
                draft={promised ? draft : undefined}
                minutes={minutes}
                openCalendar={() => go('calendar')}
                ar={ar}
                l={l}
              />
            )}
            {page === 'agent' && (
              <div className="ma-transcript" aria-live="polite">
                {lines.map((line, i) => (
                  <div className="ma-turn" key={i}>
                    {line.question && (
                      <p className="ma-mine" dir="auto">
                        {line.question}
                      </p>
                    )}
                    <div className="ma-agent-line ms-conversation">
                      <div>
                        {line.advice && (
                          <Activity
                            ar={ar}
                            l={l}
                            steps={line.steps ?? []}
                            advice={line.advice}
                            live={
                              line.advice === 'pending'
                                ? isStudent
                                  ? l('Thinking through your week', 'أراجع أسبوعك')
                                  : l('Preparing a reply', 'أحضّر الرد')
                                : undefined
                            }
                            headline={
                              line.advice === 'pending'
                                ? l('Thinking', 'أفكر')
                                : line.advice.source === 'model'
                                  ? l('Murshid', 'مرشد')
                                  : l('Local guidance', 'إرشاد محلي')
                            }
                            stop={() => {
                              pending.current?.abort();
                              pending.current = null;
                              add((old) => old.filter((item) => item !== line));
                              type(line.question ?? '');
                            }}
                          />
                        )}
                        {line.advice !== 'pending' && <p dir="auto">{line.answer}</p>}
                      </div>
                      {!line.blocked && line.advice !== 'pending' && (
                        <MessageActions
                          value={line.answer}
                          l={l}
                          focus={() => composer.current?.querySelector('textarea')?.focus()}
                        />
                      )}
                    </div>
                  </div>
                ))}
                {draft && promised && sample && (
                  <div className="ms-conversation ma-preview">
                    <div className="ma-label">{l('Proposed change', 'التغيير المقترح')}</div>
                    <p dir="auto">{draft.label}</p>
                    {impact?.moved.map((group) => (
                      <div className="mj-change" key={group.id}>
                        <b>{group.title}</b>
                        {group.before.map((slot, i) => {
                          const replacement = group.after[i];
                          return (
                            <div key={i} dir="ltr">
                              <s>
                                {!replacement || slot.date !== replacement.date
                                  ? dateLabel(slot.date, ar) + ' '
                                  : ''}
                                {clock(slot.at)}
                              </s>
                              {replacement && (
                                <>
                                  {' '}
                                  → {dateLabel(replacement.date, ar)} {clock(replacement.at)}–
                                  {clock(replacement.end)}
                                </>
                              )}
                            </div>
                          );
                        })}
                        {group.after.slice(group.before.length).map((slot, i) => (
                          <div key={i} dir="ltr">
                            {dateLabel(slot.date, ar)} {clock(slot.at)}–{clock(slot.end)}
                          </div>
                        ))}
                      </div>
                    ))}
                    {impact?.added.map((slot, i) => (
                      <div className="mj-change" key={i}>
                        <b>{slot.task.title}</b>{' '}
                        <bdi dir="ltr">
                          {dateLabel(slot.date, ar)} {clock(slot.at)}–{clock(slot.end)}
                        </bdi>
                      </div>
                    ))}
                    <div className="ma-row">
                      <button
                        className="ma-primary"
                        onClick={() => {
                          sample.save(draft.week);
                          preview(undefined);
                          reply(
                            l('Saved to Calendar. ', 'حُفظ في التقويم. ') +
                              draft.label +
                              (after && !draft.label.includes(after.task.title)
                                ? ' · ' +
                                  after.task.title +
                                  ' · ' +
                                  dateLabel(after.date, ar) +
                                  ' · ' +
                                  clock(after.at)
                                : ''),
                          );
                        }}
                      >
                        <Check size={15} />
                        {l('Apply plan', 'اعتماد الخطة')}
                      </button>
                      <button
                        className="ma-quiet"
                        onClick={() => {
                          preview(undefined);
                          reply(
                            l('Cancelled. Your saved plan is unchanged.', 'ألغيت المعاينة. لم تتغير الخطة.'),
                          );
                        }}
                      >
                        {l('Cancel', 'إلغاء')}
                      </button>
                    </div>
                  </div>
                )}
                {sample &&
                  isStudent &&
                  !draft &&
                  lines.length > 0 &&
                  !!sample.week.undo.length &&
                  lines.at(-1)?.advice !== 'pending' &&
                  !lines.at(-1)?.blocked && (
                    <div className="mj-receipt">
                      <button onClick={() => go('calendar')}>
                        <CalendarDays size={15} />
                        {l('View calendar', 'عرض التقويم')}
                      </button>
                      <button
                        onClick={() => {
                          const restored = update(sample.week, 'undo');
                          sample.save(restored);
                          reply(
                            restored === sample.week
                              ? l('That edit can no longer be undone.', 'تعذّر التراجع عن التعديل.')
                              : l('I restored the previous plan.', 'استعدت الخطة السابقة.'),
                          );
                        }}
                      >
                        <RotateCcw size={14} />
                        {l('Undo last change', 'تراجع عن آخر تغيير')}
                      </button>
                    </div>
                  )}
                {bridge?.transcript}
              </div>
            )}
            {page === 'agent' && !!(lines.length || bridge?.count) && (
              <button className="ma-link ma-clear" onClick={reset}>
                {l('Clear conversation', 'مسح المحادثة')}
              </button>
            )}
          </div>
        </div>
        {changed && page !== 'agent' && (
          <button className="ma-changed" onClick={() => go('agent')}>
            {changed}
            <ArrowRight size={15} />
          </button>
        )}
        {feedback && (
          <p className="ma-feedback" role="status">
            {feedback}
          </p>
        )}
        <div className="ma-dock">
          <div className="ma-width">
            {sample && page === 'agent' && !lines.length && !checking && !request && !context && (
              <Followups
                ask={(q) => {
                  if (q === l('What’s next?', 'ماذا لدي اليوم؟')) go('today');
                  else if (admin && q === l('Review classes', 'الصفوف')) go('management');
                  else ask(q);
                }}
                items={
                  isStudent
                    ? [
                        l('What’s next?', 'ماذا لدي اليوم؟'),
                        l('Move my report to Tuesday', 'انقل تقريري إلى الثلاثاء'),
                      ]
                    : admin
                      ? [l('How do I turn on Teams?', 'كيف أفعّل تيمز؟'), l('Review classes', 'الصفوف')]
                      : [
                          l('Check Thursday for 90 minutes', 'افحص الخميس لمدة ٩٠ دقيقة'),
                          l('Draft a Teams brief', 'جهز مسودة تيمز'),
                        ]
                }
              />
            )}
            {context && (
              <div className="ms-pop ms-context">
                {isStudent ? (
                  <>
                    <button
                      onClick={() => {
                        options(false);
                        if (sample) {
                          go('agent');
                          type(
                            l(
                              'Add a worksheet for Friday, 45 minutes',
                              'أضف واجبًا ليوم الجمعة لمدة ٤٥ دقيقة',
                            ),
                          );
                          requestAnimationFrame(() => composer.current?.querySelector('textarea')?.focus());
                        } else inspect('home', 'own');
                      }}
                    >
                      <ListChecks size={16} />
                      {l('Add a task', 'أضف مهمة')}
                    </button>
                    <button onClick={() => go('routine')}>
                      <Clock3 size={16} />
                      {l('Protect a time', 'احجز وقتًا خاصًا')}
                    </button>
                    <button onClick={() => go('create')}>
                      <FilePlus2 size={16} />
                      {l('Create a document', 'أنشئ مستندًا')}
                    </button>
                  </>
                ) : admin ? (
                  <button onClick={() => go('sources')}>
                    <Plug size={16} />
                    {l('Manage connectors', 'إدارة المصادر')}
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      options(false);
                      makeBrief('');
                    }}
                  >
                    <Files size={16} />
                    {l('Draft a Teams brief', 'جهز مسودة تيمز')}
                  </button>
                )}
                <button
                  onClick={() => {
                    options(false);
                    explain(true);
                  }}
                >
                  <BookOpen size={16} />
                  {l('Guide', 'الدليل')}
                </button>
                <button
                  onClick={() => {
                    options(false);
                    toggle(!light);
                  }}
                >
                  {light ? <Moon size={16} /> : <Sun size={16} />}
                  {l('Change theme', 'غيّر المظهر')}
                </button>
                {sample && (
                  <button
                    onClick={() => {
                      options(false);
                      sample.reset();
                    }}
                  >
                    <RotateCcw size={16} />
                    {l('Start over', 'ابدأ من جديد')}
                  </button>
                )}
              </div>
            )}
            <div
              className="ma-composer"
              ref={composer}
              onInput={(e) => {
                const t = e.target;
                if (t instanceof HTMLTextAreaElement) read(!!t.value);
              }}
              onBlur={() => read(false)}
            >
              <button
                className="ma-plus"
                aria-expanded={context}
                aria-label={l('More actions', 'خيارات إضافية')}
                onClick={() => options(!context)}
              >
                <Plus size={21} />
              </button>
              {sample && (
                <span className="mj-context">
                  <span />{' '}
                  {cloud &&
                  (lines.at(-1)?.advice === 'pending' ||
                    !['offline', 'limit'].includes(
                      (lines.at(-1)?.advice as Advice | undefined)?.source ?? '',
                    ))
                    ? 'GPT-6 Luna'
                    : l('On device', 'محلي')}
                </span>
              )}
              {bridge ? (
                bridge.compose(ask)
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    ask(text);
                  }}
                >
                  <div className="composer">
                    <textarea
                      rows={1}
                      maxLength={260}
                      aria-label={l('Message Murshid', 'رسالة إلى مرشد')}
                      dir="auto"
                      placeholder={
                        sample && isStudent
                          ? l('Ask me to plan, move or protect time…', 'أخبرني بالتغيير أو اطلب تخطيط مهمة…')
                          : l('Message Murshid…', 'راسل مرشد…')
                      }
                      value={text}
                      onChange={(e) => type(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          ask(text);
                        }
                      }}
                    />
                    {sample && !text.trim() && (
                      <ReadAloud ar={ar} content={() => main.current?.innerText ?? ''} error={setFeedback} />
                    )}
                    {sample || text.trim() ? (
                      <button disabled={!text.trim()} aria-label={l('Send', 'إرسال')}>
                        <ArrowUp size={18} />
                      </button>
                    ) : (
                      <ReadAloud ar={ar} content={() => main.current?.innerText ?? ''} error={setFeedback} />
                    )}
                  </div>
                </form>
              )}
            </div>
            <div className="ma-note">
              {samples ? (
                <>
                  {cloud
                    ? l(
                        'Chat uses OpenAI · Use sample data only',
                        'الدردشة تستخدم OpenAI · بيانات تجريبية فقط',
                      )
                    : l('Sample class · Runs on this device', 'صف تجريبي · يعمل على هذا الجهاز')}
                  <button
                    title={l('Start over', 'ابدأ من جديد')}
                    aria-label={l('Start over', 'ابدأ من جديد')}
                    onClick={() => sample?.reset()}
                  >
                    <RotateCcw size={13} />
                  </button>
                </>
              ) : (
                <>
                  {bridge?.remote
                    ? l('Private AI · Use sample data only', 'ذكاء خاص · بيانات تجريبية فقط')
                    : demo
                      ? l(
                          'Demo on this device · Use sample data only',
                          'تجربة على الجهاز · بيانات تجريبية فقط',
                        )
                      : l('Check details before approving changes.', 'راجع التفاصيل قبل اعتماد التغييرات.')}
                  {bridge?.access}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      {account && (
        <Panel title={currentRole} ar={ar} close={() => showAccount(false)}>
          <div className="ma-list">
            {sample ? (
              (['student', 'teacher', 'admin'] as const).map((id) => (
                <button
                  key={id}
                  onClick={() => {
                    showAccount(false);
                    sample.go(id);
                  }}
                >
                  {roleName(id)} {id === v.role ? <Check size={15} /> : null}
                </button>
              ))
            ) : (
              <button onClick={dashboard}>{l('Open workspace', 'افتح المساحة')}</button>
            )}
            <button
              onClick={() => {
                showAccount(false);
                toggle(!light);
              }}
            >
              {l('Change theme', 'غيّر المظهر')}
            </button>
            <button
              onClick={() => {
                showAccount(false);
                explain(true);
              }}
            >
              {l('Guide', 'الدليل')}
            </button>
            {sample && (
              <button
                onClick={() => {
                  showAccount(false);
                  sample.reset();
                }}
              >
                {l('Reset sample class', 'إعادة ضبط الصف التجريبي')}
              </button>
            )}
          </div>
        </Panel>
      )}
      {editing && (
        <Studio
          file={editing.file}
          ar={ar}
          close={() => edit(undefined)}
          save={(file) => {
            saveFiles(files.map((x, i) => (i === editing.index ? file : x)));
            setFeedback(l('Saved in Files.', 'حُفظ في الملفات.'));
          }}
        />
      )}
      {building && v.role === 'student' && <CvBuilder v={v} ar={ar} close={() => cv(false)} make={newFile} />}
      {searching && (
        <Panel title={l('Search Murshid', 'ابحث في مرشد')} close={() => setSearching(false)} ar={ar}>
          <input
            className="ma-find"
            autoFocus
            value={search}
            placeholder={l('Channels, tools and files', 'القنوات والأدوات والملفات')}
            aria-label={l('Search workspace', 'بحث في المساحة')}
            onChange={(e) => find(e.target.value)}
          />
          <div className="ma-list">
            {everything
              .filter((x) => x[2].toLowerCase().includes(closed))
              .map(([key, Icon, name]) => (
                <button key={key} onClick={() => go(key)}>
                  <Icon />
                  {name}
                </button>
              ))}
            {!everything.some((x) => x[2].toLowerCase().includes(closed)) &&
              !files.some((f) => f.title.toLowerCase().includes(closed)) && (
                <p className="ma-find-empty">{l('No matching channel or file.', 'لا توجد نتائج.')}</p>
              )}
            {files.map((file, index) =>
              file.title.toLowerCase().includes(closed) ? (
                <button
                  key={index}
                  onClick={() => {
                    setSearching(false);
                    edit({ file, index });
                    setOpen(false);
                  }}
                >
                  <Files />
                  {file.title}
                </button>
              ) : null,
            )}
          </div>
        </Panel>
      )}
      {guide && (
        <MurshidGuide
          role={baseGuide}
          initial={sample ? (admin ? 'connect' : isStudent ? 'plan' : 'dates') : undefined}
          ar={ar}
          demo={demo}
          onClose={() => {
            explain(false);
            onGuided?.();
          }}
          onOpen={(target) => {
            explain(false);
            onGuided?.();
            if (target === 'close') return;
            if (sample) {
              if (target === 'student') return isStudent ? go('agent') : sample.go('student');
              if (target === 'connect') return admin ? go('sources') : sample.go('admin', 'sources');
              if (target === 'compare') return v.role === 'teacher' ? go('agent') : sample.go('teacher');
              if (target === 'sharing') return isStudent ? go('privacy') : sample.go('student', 'privacy');
              if (target === 'routine' || target === 'create')
                return isStudent ? go(target) : sample.go('student', target);
            }
            if (target === 'routine') return go('routine');
            if (target === 'ask' || target === 'message') {
              go('agent');
              requestAnimationFrame(() => composer.current?.querySelector('textarea')?.focus());
              return;
            }
            if (target === 'assignment') return go('school');
            if (target === 'tools') return go(admin ? 'sources' : 'management');
            if (target === 'people') return go('support');
            if (target === 'home') return go('agent');
            if (target === 'sharing' || target === 'settings') return go('privacy');
            if (target === 'compare' && sample) return sample.go('teacher');
            if (['today', 'team', 'college', 'opportunities', 'create'].includes(target))
              return go(target as Page);
            if (target === 'own') return inspect('home', 'own');
            inspect(target);
          }}
        />
      )}
    </div>
  );
}
