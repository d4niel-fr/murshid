import { HistoryPanel } from './clay/history/HistoryPanel';
import { Starters, Welcome } from './clay/history/Opening';
import {
  newVisit,
  saveRecord,
  freshId,
  resume,
  type Book,
  type ConversationRecord,
} from './clay/history/book';
import { createRoot } from 'react-dom/client';
import { Activity, useRef, useEffect, useLayoutEffect, useState, useMemo } from 'react';
import { Landing } from './clay/welcome/Landing';
import { Tour } from './clay/welcome/Tour';
import { Brief as DemoBrief } from './clay/welcome/Brief';
import { Account } from './clay/account/Account';
import { readRoute, screenUrl, startingScreen, isAccount, type Screen } from './clay/welcome/routes';
import './clay/foundation.css';
import './style.css';
import { teacher, student, now, dayLabel, propose, editedWeek, type Week } from '@/components/judges/week';
import { askPreview } from './clay/request';
import { hostedAI, type Advice } from '@/components/judges/cloud';
import { teacherCommand, dayOverview } from '@/components/agent/decisions';
import { studentSafety } from '@/lib/student-safety';
import {
  dates,
  time,
  when,
  reportOffer,
  accept,
  undo,
  savedReport,
  clubOffer,
  practiceOffer,
  studentQuery,
  resolveReply,
  awaiting,
  type Assignment,
  type Offer,
} from './plan';
import type { Localise, Role } from './Presence';
import { Invitation } from './Invitation';
import { Sheet, Settings, Evidence, Details, Row, Adjust } from './Sheets';
import { selectView, visualRequest, plannerLanguage } from './clay/visual-request';
import { calendarAnswer } from './clay/overview/minutes';
import { Analysis } from './clay/overview';
import { insightAnswer } from './clay/insights';
import { intro, workload, type Turn, type Chart } from './clay/ConversationModel';
import { MobileMenu, Header, Find, ChartShortcut } from './clay/Frame';
import { DayMargin } from './clay/DayMargin';
import { Response } from './clay/Response';
import { Sidebar } from './clay/navigation';
import { Composer } from './clay/composer';
import { ClayButton } from './clay/controls';
import { ClayIcon } from './clay/icons';
import {
  ArrowUpRight,
  AudioLines,
  CalendarDays,
  ChartColumn,
  CircleHelp,
  Clock3,
  FileText,
  Mail,
  MessageCircle,
  PenLine,
  Play,
  ShieldCheck,
  Undo2,
  Users,
  X,
} from './clay/glyphs';
import { placeLabel, type Place, type View, type SidebarProps } from './clay/places';
import type { StaffPage, PersonalPage, LibraryPage } from './clay/ports';
import { Mascot, type MascotMood, type MascotVariant } from './clay/Mascot';
import { Library, clearLibrary } from './clay/library';
import { Personal } from './clay/personal';
import { Staff, Brief } from './clay/staff';
const emptyTurn: Turn = { messages: [] };
// Yield one paint when a step starts so the live status is available to
// assistive technology. No artificial thinking delay or simulated tool calls.
const paint = () =>
  new Promise<void>((done) => {
    if (document.hidden) {
      done();
      return;
    }
    const timer = window.setTimeout(done, 80);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      done();
    });
  });
type Session = {
  book: Book;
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
  variant: MascotVariant;
  choose: (v: MascotVariant) => void;
  reset: () => void;
  tour: () => void;
  visit: number;
  home: () => void;
};
const personal: PersonalPage[] = ['today', 'week', 'assignments', 'sharing', 'routine', 'connectors'];
const library: LibraryPage[] = [
  'create',
  'files',
  'school',
  'team',
  'college',
  'opportunities',
  'cv',
  'week-file',
];
const staff: StaffPage[] = ['classes', 'teacher', 'access', 'support'];
type Page = PersonalPage | LibraryPage | StaffPage | 'insights' | 'chat';
function isPage(p: Place): p is Page {
  return (
    p === 'chat' || p === 'insights' || [...personal, ...library, ...staff].includes(p as PersonalPage)
  );
}
function reviewUrl(path: string) {
  return location.protocol === 'file:'
    ? ({ '/motion': './Murshid motion.html', '/studio': './Murshid studio.html' }[path] ??
        './References.html')
    : path;
}
function Conversation({
  book,
  ar,
  l,
  role,
  light,
  w,
  write,
  toggle,
  lang,
  select,
  trial,
  reset,
  visit,
  tour,
  home,
  variant,
  choose,
}: Session) {
  const learner = role === 'student',
    faculty = role === 'teacher';
  const locale = { ar, l };
  const [stack, setStack] = useState<View[]>([]);
  const sheet = stack.at(-1);
  const [page, go] = useState<Page>(() => (learner && location.hash === '#insights' ? 'insights' : 'chat'));
  const [expanded, inspect] = useState<Chart>();
  const [drawer, menu] = useState(false);
  const [compact, collapse] = useState(true);
  const [showDay, tellDay] = useState(false);
  const [speaking, animate] = useState(false);
  const [notice, notify] = useState('');
  const [fromChat, remember] = useState<Page>('chat');
  const pageBody = useRef<HTMLDivElement>(null);
  function startTour() {
    if (pending) return;
    setStack([]);
    menu(false);
    modalShelf(false);
    tour();
  }
  function open(place: Place) {
    menu(false);
    if (place === 'profile') place = 'settings';
    if (place === 'browse') place = 'search';
    if (place === 'new') return switchChat();
    if (place === 'history') return showHistory();
    if (isPage(place)) {
      if (learner && staff.includes(place as StaffPage)) return;
      if (!learner && place !== 'chat' && !staff.includes(place as StaffPage)) return;
      if ((role === 'teacher' && place === 'access') || (role === 'admin' && place === 'teacher')) return;
      if (place === 'insights') {
        inspect(undefined);
        replot((n) => n + 1);
      }
      setStack([]);
      go(place);
      remember(page);
      return;
    }
    const panel = place;
    setStack((list) => (list.at(-1) === panel ? list : [...list, panel]));
  }
  const back = () => setStack((x) => x.slice(0, -1));
  const dismiss = () => setStack([]);
  const close = () => {
    menu(false);
    dismiss();
    go('chat');
  };
  function expand(chart: Chart) {
    remember(page);
    replot((n) => n + 1);
    inspect(chart);
    go('insights');
    dismiss();
  }
  const [date, pick] = useState(now.day);
  const [restorePoint] = useState(() =>
    trial
      ? undefined
      : resume(
          book.shelves[role].chats.find((c) => c.id === book.shelves[role].selected),
          w,
        ),
  );
  const [libraryIndex, reindex] = useState(() => book.shelves[role]);
  const [chatId, nameChat] = useState(() => restorePoint?.id ?? freshId());
  const [estimate, setEstimate] = useState(restorePoint?.estimate ?? 90);
  const [saved, setSaved] = useState(restorePoint?.saved ?? false);
  const [offer, showOffer] = useState<Offer | undefined>(() =>
    trial && learner ? practiceOffer(w, trial) : restorePoint?.offer,
  );
  const [turns, log] = useState<Turn[]>(
    () => restorePoint?.turns ?? (trial ? [intro(w, role, l, ar, offer, trial)] : []),
  );
  const [input, type] = useState('');
  const [smile, celebrate] = useState(false);
  const [day, setDay] = useState(restorePoint?.day ?? 1);
  const [work, setWork] = useState(restorePoint?.work ?? 120);
  const [shelfVisible, toggleShelf] = useState(true);
  const [mobileHistory, modalShelf] = useState(false);
  const [fitsPanel, allowPanel] = useState(() => matchMedia('(min-width:1000px)').matches);
  const [graphKey, replot] = useState(0);
  const start = turns.length === 0;
  const last: Turn = turns.at(-1) ?? emptyTurn;
  const pending = !!last.pending;
  const shelf = useMemo(
    () =>
      saveRecord(libraryIndex, {
        id: chatId,
        revision: w.revision,
        turns,
        day,
        work,
        offer,
        saved,
        estimate,
      }),
    [libraryIndex, chatId, turns, day, work, offer, saved, estimate, w.revision],
  );
  const showPanel = shelfVisible && fitsPanel && (page === 'chat' || page === 'insights');
  useLayoutEffect(() => {
    if (pending) return;
    book.week = w;
    book.shelves[role] = shelf;
  }, [book, shelf, w, role, pending]);
  useEffect(() => {
    const m = matchMedia('(min-width:1000px)');
    const resize = () => {
      allowPanel(m.matches);
      if (m.matches) modalShelf(false);
    };
    m.addEventListener('change', resize);
    return () => m.removeEventListener('change', resize);
  }, []);
  function switchChat(record?: ConversationRecord, collection = shelf) {
    if (control.current) return;
    if (!record?.id && start && collection === shelf) {
      type('');
      modalShelf(false);
      focus();
      return;
    }
    const row = resume(record, w);
    reindex(collection);
    nameChat(row?.id ?? freshId());
    log(row?.turns ?? []);
    setEstimate(row?.estimate ?? 90);
    showOffer(row?.offer);
    setSaved(!!row?.saved);
    if (!row) tellDay(false);
    setDay(row?.day ?? 1);
    setWork(row?.work ?? 120);
    pick(now.day);
    type('');
    modalShelf(false);
    celebrate(false);
    close();
    inspect(undefined);
    if (!row) requestAnimationFrame(() => edit.current?.focus({ preventScroll: true }));
    else if (record?.revision !== w.revision && record?.offer)
      notify(
        l('Your week changed. I’ve cleared the older suggestion.', 'تغيّر أسبوعك. حذفت الاقتراح السابق.'),
      );
  }
  function removeThread(r: ConversationRecord) {
    if (control.current) return;
    const next = { ...shelf, chats: shelf.chats.filter((x) => x.id !== r.id) };
    if (r.id === chatId) switchChat(undefined, next);
    else reindex(next);
    if (expanded && r.turns.some((t) => t.visual === expanded)) {
      inspect(undefined);
      replot((n) => n + 1);
    }
  }
  function showHistory() {
    if (!fitsPanel) modalShelf(true);
    else {
      if (window.innerWidth < 1320) tellDay(false);
      collapse(true);
      toggleShelf(true);
    }
  }
  const control = useRef<AbortController | null>(null);
  const edit = useRef<HTMLTextAreaElement>(null);
  const audioFile = useRef<HTMLInputElement>(null);
  const history = useRef<HTMLDivElement>(null);
  const s = learner ? student(w) : null;
  const teams = !!s?.access.teams;
  const present = learner && awaiting(w);
  const preparedInvite = useMemo(
    () => (learner && (!offer || saved) ? clubOffer(w) : undefined),
    [w, learner, offer, saved],
  );
  const canInvite = !!preparedInvite && !pending && !last.blocked;
  const mood: MascotMood = pending
    ? last.stage === 'calendar'
      ? 'reading'
      : last.stage === 'validate'
        ? 'checking'
        : last.stage === 'compose'
          ? 'speaking'
          : 'thinking'
    : smile
      ? 'saved'
      : input
        ? 'reading'
        : speaking
          ? 'speaking'
          : last.rejected || last.blocked
            ? 'question'
            : 'idle';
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
    log((lines) => [...lines.slice(-79), turn]);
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
    if (!smile) return;
    const timeout = setTimeout(() => celebrate(false), 1550);
    return () => clearTimeout(timeout);
  }, [smile]);

  useEffect(() => {
    if (start || pending || smile || last.stopped || last.blocked) return;
    animate(true);
    const timer = setTimeout(
      () => animate(false),
      Math.max(1300, Math.min(4400, last.messages.join('').length * 21)),
    );
    return () => {
      clearTimeout(timer);
      animate(false);
    };
  }, [last, pending, start, smile]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => notify(''), 3600);
    return () => clearTimeout(t);
  }, [notice]);
  useLayoutEffect(() => {
    const el = history.current;
    if (!el || page !== 'chat') return;
    if (start) {
      el.scrollTop = 0;
      return;
    }
    const answer = el.querySelector<HTMLElement>('[data-last-turn=true]');
    if (!answer) return;
    const top = answer.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 20;
    const plot = answer.querySelector('.kiln-graph,figure');
    const showLabels = plot
      ? plot.getBoundingClientRect().top -
        el.getBoundingClientRect().top +
        el.scrollTop +
        Math.min(plot.getBoundingClientRect().height, el.clientHeight * 0.73) -
        el.clientHeight +
        22
      : 0;
    el.scrollTop = Math.max(0, Math.min(Math.max(top, showLabels), el.scrollHeight - el.clientHeight));
  }, [turns, offer, saved, chatId]);
  useLayoutEffect(() => {
    if (page === 'chat') return;
    pageBody.current?.scrollTo(0, 0);
    pageBody.current?.focus({ preventScroll: true });
  }, [page, expanded]);
  useEffect(() => {
    if (page !== 'insights' && location.hash === '#insights' && location.protocol !== 'file:') {
      window.history.replaceState(null, '', location.pathname + location.search);
    }
  }, [page]);
  function locate(n: number) {
    close();
    requestAnimationFrame(() => {
      const el = history.current?.querySelector<HTMLElement>('[data-turn="' + n + '"]');
      el?.scrollIntoView({ block: 'start' });
      el?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (sheet || drawer || mobileHistory) return;
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        switchChat();
        return;
      }
      if (e.key === 'Escape' && page !== 'chat' && !e.defaultPrevented) {
        e.preventDefault();
        close();
        return;
      }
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
    focus(input || last.question);
  }
  function changeBrief(nextDay: number, nextWork: number) {
    if (pending) return;
    if (page === 'chat') close();
    setDay(nextDay);
    setWork(nextWork);
    const q =
      nextWork === work
        ? l('Try ' + dayLabel(dates[nextDay], false), 'جرّب ' + dayLabel(dates[nextDay], true))
        : l('Try ' + nextWork + ' minutes.', 'جرّب ' + nextWork + ' دقيقة.');
    append({ question: q, messages: workload(w, nextWork, nextDay, ar, l).messages });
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
                    'تم الحفظ ليوم الثلاثاء. تنتهي الساعة ' +
                      time(end.end, true) +
                      ' قبل التسليم الأربعاء.',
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
                : l(
                    'All set. You can see the changes in My week.',
                    'تم الحفظ. ستجد التغييرات في «أسبوعي».',
                  );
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
    const checked = plannerLanguage(q);
    const safety = studentSafety(checked, ar);
    if (safety) {
      hide();
      append({ messages: [safety.text], blocked: true });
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
    if (/^(?:guide|tour|دليل|جولة)[.!? ]*$/i.test(q)) return startTour();
    if (/^(?:help|مساعدة)[.!? ]*$/i.test(q)) return open('guide');
    const local = learner ? propose(w, checked, ar) : undefined;
    if (local?.safety || local?.intent === 'integrity') {
      hide();
      append({ messages: [local.text], blocked: true });
      return;
    }
    const prior =
      last.advice?.source === 'model' && !last.active && !last.blocked && !last.rejected && !last.visual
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
          ...(data.first > target && {
            alternativeDay: data.first,
            alternativeFits: data.fits[data.first],
          }),
        }
      : {};
    const hello =
      /^(?:(?:hi|hey|hello|good (?:morning|evening|afternoon))(?: there| murshid)?|مرحبا|أهلا|السلام عليكم|هلا)[!.؟ ]*$/i.test(
        q,
      );
    const focusReport =
      learner &&
      present &&
      !offer &&
      (q === planQuestion ||
        /\b(?:lab report|physics|can we start after|can we start at)\b|تقرير الفيزياء|تقرير المختبر/.test(
          q.toLowerCase(),
        ))
        ? reportOffer(w, estimate)
        : undefined;
    const currentPlan = offer ?? focusReport;
    const steps = hello
      ? []
      : learner
        ? [
            ...(present && currentPlan?.physicsOnly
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
    const started = performance.now();
    const waiting = (stage: Turn['stage'], items: string[]) => ({
      question: q,
      messages: [],
      pending: true,
      steps: items,
      stage,
    });
    append(waiting(hello ? 'model' : 'calendar', []));
    const active = () => !c.signal.aborted && control.current === c;
    const conclude = (turn: Turn, extra: string[] = []) => {
      if (!active()) return;
      control.current = null;
      finish({
        ...turn,
        steps: [...steps, ...extra],
        elapsed: Math.max(0, Math.round((performance.now() - started) / 1000)),
      });
    };
    if (!hello) await paint();
    if (!active()) return;
    const view =
      learner && !local?.edit
        ? visualRequest(checked, last.visual?.spec, last.visual?.calendar)
        : undefined;
    if (view) {
      finish(waiting('chart', steps));
      const selected = await selectView(w, checked, ar, view, c.signal, hostedAI);
      if (c.signal.aborted || control.current !== c) return;
      if (!selected.spec || selected.selectedBy === 'blocked') {
        control.current = null;
        hide();
        finish({
          messages: [
            selected.advice?.text || l('Try asking about your own schedule.', 'جرّب السؤال عن جدولك.'),
          ],
          blocked: true,
        });
        return;
      }
      const chart: Chart = {
        calendar: selected.calendar,
        spec: selected.spec,
        week: w,
        offer: saved ? undefined : offer,
        origin: selected.selectedBy,
      };
      const operation =
        selected.selectedBy === 'model'
          ? l('AI chose the chart', 'اختار الذكاء الاصطناعي الرسم')
          : l('Selected a local chart', 'اخترت رسمًا محليًا');
      finish(waiting('draw', [...steps, operation]));
      await paint();
      if (!active()) return;
      const message = chart.calendar
        ? calendarAnswer(w, ar, chart.spec.day)
        : insightAnswer(w, chart.spec, ar, chart.offer);
      conclude({ question: q, advice: selected.advice, visual: chart, messages: [message] }, [
        operation,
        l('Calculated the totals from your calendar', 'حسبت المجموع من تقويمك'),
      ]);
      return;
    }
    finish(waiting('model', steps));
    const response: Advice = hostedAI
      ? await askPreview(
          learner
            ? studentQuery(w, q, ar, currentPlan, focusReport ? undefined : prior)
            : { role, message: q, ar, facts },
          c.signal,
        )
      : { source: 'offline', text: '' };
    if (c.signal.aborted || control.current !== c) return;
    if (response.source === 'safety') {
      control.current = null;
      hide();
      finish({ messages: [response.text], blocked: true });
      return;
    }
    const action = !!response.proposal || !!local?.edit;
    const got = response.source === 'model' ? [l('Received the model’s reply', 'وصل رد النموذج')] : [];
    finish(waiting(action ? 'validate' : 'compose', [...steps, ...got]));
    await paint();
    if (!active()) return;
    if (learner && local) {
      const reply = resolveReply(w, response, local, q, ar, estimate, currentPlan);
      // The explicit report shortcut refers to the imported assignment, even
      // when the provider returns just a sentence or is offline.
      const suggested =
        q === planQuestion && present && !reply.blocked ? reportOffer(w, 90, 0, 1080) : undefined;
      const result = suggested
        ? {
            ...reply,
            rejected: false,
            offer: suggested,
            answer: l(
              'That fits before Wednesday’s deadline. How do these three sessions look?',
              'هذا مناسب قبل موعد التسليم الأربعاء. ما رأيك في هذه الجلسات الثلاث؟',
            ),
          }
        : reply;
      if (result.offer?.physicsOnly && present) {
        const planned = result.offer.changes.flatMap((g) => g.slots).reduce((n, b) => n + b.end - b.at, 0);
        if (planned > 0) setEstimate(planned);
      }
      if (result.offer) show(result.offer);
      else if (result.rejected || result.blocked || saved) hide();
      const answer =
        hello && response.source !== 'model'
          ? l(
              'Hi, Sam. Want to look at your week or make time for something?',
              'أهلاً يا سام. هل نراجع أسبوعك أم نخصص وقتًا لشيء جديد؟',
            )
          : response.source !== 'model' && s && !result.offer && !result.rejected
            ? dayOverview(s, q, ar, present ? estimate : undefined) || result.answer
            : result.answer;
      conclude(
        {
          question: q,
          messages: [answer],
          advice: hostedAI ? response : undefined,
          active: !!result.offer,
          rejected: result.rejected,
          blocked: result.blocked,
        },
        [
          ...got,
          ...(result.offer
            ? [l('Checked the new times against your schedule', 'تحققت من توافق الأوقات مع جدولك')]
            : []),
        ],
      );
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
      conclude(
        { question: q, messages: [response.text || fallback], advice: hostedAI ? response : undefined },
        got,
      );
    }
  }

  const weekLabel = placeLabel('week', ar);
  const openChartQuestion = l(
    'Which evenings have the most free time this week? Show me a chart.',
    'اعرض لي رسمًا بيانيًا لوقت الفراغ هذا الأسبوع.',
  );
  const showFree = () => {
    if (!pending) void send(openChartQuestion);
  };
  function contents(k: View) {
    switch (k) {
      case 'search':
        return <Find {...locale} role={role} go={open} turns={turns} locate={locate} />;
      case 'settings':
        return (
          <>
            <Settings
              {...locale}
              role={role}
              light={light}
              lang={() => {
                lang();
                dismiss();
              }}
              toggle={toggle}
              select={(r) => {
                dismiss();
                if (r !== role) select(r);
              }}
            />
            <Row
              icon={ArrowUpRight}
              title={l('Leave demo', 'مغادرة التجربة')}
              hint={l(
                'Clear this practice week and return to the home page.',
                'امسح الأسبوع التجريبي وارجع إلى الصفحة الرئيسية.',
              )}
              action={
                pending
                  ? undefined
                  : () => {
                      dismiss();
                      home();
                    }
              }
            />
            <p className="sheet-sub">{l('Headphones', 'السماعات')}</p>
            <div className="choose-face">
              {(['peach', 'lime'] as const).map((v) => (
                <button key={v} aria-pressed={v === variant} onClick={() => choose(v)}>
                  <Mascot size={57} mood={v === variant ? 'idle' : 'resting'} variant={v} />
                  {v === 'peach' ? l('Apricot', 'مشمشي') : l('Lime', 'ليموني')}
                </button>
              ))}
            </div>
            <div className="specimen-links">
              <a href={reviewUrl('/studio')} target="_blank" rel="noreferrer">
                {l('Component studio', 'معرض المكونات')}
                <ArrowUpRight size={16} />
              </a>
              <a href={reviewUrl('/motion')} target="_blank" rel="noreferrer">
                {l('Motion study', 'معاينة الحركة')}
                <ArrowUpRight size={16} />
              </a>
            </div>
          </>
        );
      case 'sources':
        return <Evidence {...locale} role={role} offer={offer} w={w} />;
      case 'details':
        return (
          offer && (
            <Details
              {...locale}
              offer={offer}
              apply={saved || pending ? undefined : save}
              change={present && offer.physicsOnly && !pending ? () => open('estimate') : undefined}
              cancel={saved || pending ? undefined : discard}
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
                <Row
                  icon={ChartColumn}
                  title={l('Chart my free time', 'اعرض وقت فراغي')}
                  action={() => focus(openChartQuestion)}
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
            {hostedAI && (
              <Row
                icon={AudioLines}
                title={l('Transcribe an audio clip', 'حوّل مقطعًا صوتيًا إلى نص')}
                hint={l('Up to 20 seconds. Review before sending.', 'حتى 20 ثانية. راجع النص قبل الإرسال.')}
                action={() => {
                  dismiss();
                  audioFile.current?.click();
                }}
              />
            )}
            <Row
              icon={CircleHelp}
              title={l('What can I ask?', 'ماذا يمكنني أن أسأل؟')}
              action={() => open('guide')}
            />
          </>
        );
      case 'guide':
        return (
          <>
            <Row
              icon={Play}
              title={l('Take a guided tour', 'ابدأ جولة مع مرشد')}
              hint={l(
                'Follow Sam from a physics deadline to a plan the class can finish.',
                'تجوّل مع سام من تقرير الفيزياء إلى موعد يناسب الصف.',
              )}
              action={pending ? undefined : startTour}
            />
            <Row
              icon={ArrowUpRight}
              title={l('Murshid home', 'الصفحة الرئيسية لمرشد')}
              hint={l(
                'Leave the demo and clear this practice week.',
                'غادر التجربة وامسح الأسبوع التدريبي.',
              )}
              action={
                pending
                  ? undefined
                  : () => {
                      dismiss();
                      home();
                    }
              }
            />
            {learner && (
              <Row
                icon={ChartColumn}
                title={l('Ask for a chart', 'اطلب رسمًا بيانيًا')}
                hint={openChartQuestion}
                action={() => focus(openChartQuestion)}
              />
            )}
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
                      'The demo starts on 28 Dec. Chat sends your message, relevant prior wording and limited schedule facts to OpenAI. Tap the mic to dictate. Only the checkmark sends audio for transcription. Review the text before sending it to chat. No school accounts are connected. Reloading, leaving the demo or choosing Start over clears chats, charts and sample changes.',
                      'تبدأ التجربة في 28 ديسمبر. اضغط على الميكروفون للإملاء ثم علامة الصح لإرسال الصوت إلى OpenAI وتحويله إلى نص. راجع النص قبل إرساله. يُرسَل نص المحادثة ومعلومات محدودة إلى OpenAI. الحسابات تجريبية، وتُمسح المحادثات والتعديلات عند تحديث الصفحة أو مغادرة التجربة أو إعادة البدء.',
                    )
                  : l(
                      'The offline planner understands a smaller set of requests. Reloading, leaving the demo or choosing Start over clears messages.',
                      'المخطط المحلي يفهم مجموعة محدودة من الطلبات. تُمسح الرسائل عند تحديث الصفحة أو مغادرة التجربة أو إعادة البدء.',
                    )
              }
            />
            <div className="specimen-links">
              <a href={reviewUrl('/studio')} target="_blank" rel="noreferrer">
                {l('Explore the components', 'استكشف المكونات')}
                <ArrowUpRight size={16} />
              </a>
            </div>
          </>
        );
      case 'reset':
        return (
          <>
            <p>
              {l(
                'Clear the messages and calendar changes in this tab and return to Monday afternoon?',
                'هل تريد محو المحادثة وتعديلات التقويم والعودة إلى ظهر يوم الإثنين؟',
              )}
            </p>
            <div className="sheet-actions">
              <ClayButton tone="danger" onClick={reset}>
                {l('Start over', 'إعادة البدء')}
              </ClayButton>
              <ClayButton tone="secondary" onClick={dismiss}>
                {l('Cancel', 'إلغاء')}
              </ClayButton>
            </div>
          </>
        );
    }
  }
  function onProposal(next: Offer, description: string) {
    if (control.current) return;
    close();
    show(next);
    append({ active: true, messages: [description] });
  }
  function updateWeek(next: Week, message?: string) {
    if (control.current || next === w) return;
    write(next);
    notify(message || l('Updated your sample week.', 'حُدِّث أسبوعك التجريبي.'));
    if (learner) {
      const nextPlan = awaiting(next) ? reportOffer(next, estimate) : savedReport(next);
      setSaved(!awaiting(next) && !!nextPlan);
      showOffer(nextPlan);
      append({
        messages: [message || l('I’ve checked your week again.', 'راجعت أسبوعك من جديد.')],
        active: !!nextPlan,
      });
    }
  }
  const plan = learner && !saved && !last.blocked ? offer : undefined;
  const routes = {
    ...locale,
    week: w,
    navigate: open,
    focus,
    openDay: openCalendar,
    offer: plan,
    pending,
    onProposal,
  };
  const staffProps = {
    ...locale,
    week: w,
    pending,
    minutes: work,
    day,
    onChange: changeBrief,
    navigate: open,
  };
  const side: SidebarProps = {
    ar,
    role,
    active: page,
    compact,
    onCompact: () => {
      if (compact && showPanel) toggleShelf(false);
      collapse(!compact);
    },
    navigate: (place) => (place === 'guide' && !pending ? startTour() : open(place)),
    openCount: learner ? editedWeek(w).open.length + Number(present) : 0,
  };
  function pageContent(p: Page) {
    if (p === 'chat') return null;
    if (p === 'insights' && learner)
      return (
        <Analysis
          {...locale}
          week={w}
          offer={plan}
          openDay={openCalendar}
          ask={() => focus()}
          review={() => open('details')}
          chart={expanded}
          onLatest={() => inspect(undefined)}
        />
      );
    if (learner && personal.includes(p as PersonalPage))
      return (
        <Personal
          {...routes}
          page={p as PersonalPage}
          day={date}
          pick={pick}
          write={updateWeek}
          onUndo={restore}
        />
      );
    if (learner && library.includes(p as LibraryPage))
      return <Library {...routes} page={p as LibraryPage} canInvite={canInvite} onInvite={sampleInvite} />;
    if (!learner && staff.includes(p as StaffPage))
      return (
        <Staff
          {...staffProps}
          page={p as StaffPage}
          write={updateWeek}
          role={role}
          onPreview={(assignment) => select('student', assignment)}
        />
      );
    return null;
  }

  const chat = page === 'chat';
  const returnToChat = () => {
    if ((page === 'cv' || page === 'week-file') && (fromChat === 'create' || fromChat === 'files'))
      open(fromChat);
    else close();
  };
  const full = learner && chat && showDay;
  const fresh = start;
  const turnControls = !start && !pending && !last.blocked;
  const planQuestion = l(
    'Can you plan 90 minutes for my physics lab report tonight, starting at 6 pm?',
    'هل يمكنك جدولة تقرير الفيزياء لمدة 90 دقيقة الليلة بدءًا من السادسة مساءً؟',
  );
  const startReport = () => {
    modalShelf(false);
    if (plan?.physicsOnly) {
      open('details');
      return;
    }
    void send(planQuestion);
  };
  function list(modal = false) {
    return (
      <HistoryPanel
        {...locale}
        busy={pending}
        student={learner}
        chats={shelf.chats}
        activeId={chat ? chatId : undefined}
        expanded={page === 'insights' ? expanded : undefined}
        modal={modal}
        onClose={() => (modal ? modalShelf(false) : toggleShelf(false))}
        onChat={(r) => switchChat(r)}
        onDelete={removeThread}
        onNew={() => switchChat()}
        onChart={(c) => {
          modalShelf(false);
          if (c) expand(c);
          else open('insights');
        }}
        onTask={startReport}
        hasTask={present}
        onBrowse={() => {
          modalShelf(false);
          open('guide');
        }}
      />
    );
  }
  function status(t: Turn) {
    switch (t.stage) {
      case 'calendar':
        return l('Checking your calendar…', 'أراجع تقويمك…');
      case 'draw':
        return l('Building your chart…', 'أعدّ الرسم…');
      case 'chart':
        return l('Choosing a chart…', 'أختار الرسم المناسب…');
      case 'validate':
        return l('Checking the proposed times…', 'أتحقق من الأوقات المقترحة…');
      case 'compose':
        return l('Preparing your reply…', 'أجهّز الردّ…');
      default:
        return hostedAI ? l('Thinking…', 'أفكّر…') : l('Planning on this device…', 'أرتّبها على جهازك…');
    }
  }

  return (
    <div
      className="clay-app workspace"
      dir={ar ? 'rtl' : 'ltr'}
      data-theme={light ? 'light' : 'dark'}
      data-compact={compact}
      data-shelf={showPanel}
      data-lens={full}
      data-light={light}
    >
      <div className="side-area">
        <Sidebar {...side} />
      </div>
      {showPanel && <div className="history-area">{list()}</div>}
      <div className="work-area">
        <Header
          {...locale}
          mood={mood}
          variant={variant}
          busy={pending}
          online={hostedAI}
          fresh={fresh}
          shelf={showPanel}
          active={page}
          role={role}
          light={light}
          menu={() => menu(true)}
          open={open}
          back={returnToChat}
          tour={startTour}
          lang={lang}
          toggle={toggle}
          showDay={showDay}
          toggleDay={() => {
            if (!showDay && showPanel && window.innerWidth < 1320) toggleShelf(false);
            tellDay(!showDay);
          }}
        />
        <div className="day-work" hidden={!chat}>
          <main className="thread-area" data-new={fresh} aria-label={l('Conversation', 'المحادثة')}>
            <div className="reading" hidden={fresh} tabIndex={-1} ref={history}>
              <div className="thread-measure" data-start={fresh}>
                <div role="log" aria-live="polite" aria-relevant="additions text" className="messages">
                  {turns.map((t, i) => {
                    const recent = i === turns.length - 1;
                    return (
                      <div key={chatId + 'answer' + i} data-turn={i} data-last-turn={recent} tabIndex={-1}>
                        <Response
                          {...locale}
                          turn={t}
                          standalone={false}
                          activityLabel={status(t)}
                          first={!i}
                          recent={recent}
                          arrival={false}
                          draft={!!trial}
                          teams={teams}
                          role={role}
                          mood={mood}
                          variant={variant}
                          onRetry={() => t.question && void send(t.question)}
                          open={() => open('sources')}
                          stop={stop}
                          reply={() => focus()}
                          expand={expand}
                        />
                      </div>
                    );
                  })}
                </div>
                {turnControls && (
                  <div className="decision" key={turns.length + (saved ? 'saved' : 'pending')}>
                    {learner && offer && last.active && (
                      <Invitation
                        {...locale}
                        offer={offer}
                        saved={saved}
                        onMore={() => open('details')}
                        onSave={save}
                        onOther={present ? flip : undefined}
                        onEdit={present && offer.physicsOnly && !saved ? () => open('estimate') : undefined}
                        onUndo={restore}
                        showUndo={!!w.undo.length}
                        onCancel={discard}
                      />
                    )}
                    {learner && (
                      <div className="next-actions">
                        {offer && !last.active && (
                          <ClayButton
                            compact
                            tone="secondary"
                            onClick={() => open('details')}
                            icon={<FileText size={17} />}
                          >
                            {saved
                              ? l('Review saved times', 'عرض الأوقات المحفوظة')
                              : l('Review earlier suggestion', 'راجع الاقتراح السابق')}
                          </ClayButton>
                        )}
                        {present && (!offer || (saved && offer.practice)) && (
                          <ClayButton compact onClick={() => open('estimate')}>
                            {l('Plan the report', 'جدولة التقرير')}
                          </ClayButton>
                        )}
                        {!present && !offer && (
                          <ClayButton compact tone="secondary" onClick={() => openCalendar()}>
                            {weekLabel}
                          </ClayButton>
                        )}
                        {!last.active && !!w.undo.length && (
                          <ClayButton tone="quiet" compact onClick={restore} icon={<Undo2 size={17} />}>
                            {l('Undo', 'تراجع')}
                          </ClayButton>
                        )}
                        {canInvite && (
                          <ClayButton
                            tone="secondary"
                            compact
                            onClick={sampleInvite}
                            icon={<ClayIcon name="mail" size={23} />}
                          >
                            {l('Try a sample calendar invite', 'جرّب دعوة تقويم')}
                          </ClayButton>
                        )}
                        {!last.visual && !last.stopped && <ChartShortcut {...locale} action={showFree} />}
                      </div>
                    )}
                    {faculty && <Brief {...staffProps} />}
                    {role === 'admin' && (
                      <div className="admin-choice">
                        <ClayButton
                          icon={<ClayIcon name="connectors" size={25} />}
                          onClick={() => open('access')}
                        >
                          {placeLabel('access', ar)}
                        </ClayButton>
                        <ClayButton tone="secondary" onClick={() => open('classes')}>
                          {l('Review classes', 'مراجعة الصفوف')}
                        </ClayButton>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="message-dock">
              {fresh && <Welcome {...locale} variant={variant} mood={mood} role={role} />}
              <Composer
                key={chatId + ':' + visit}
                audioFile={audioFile}
                active={chat && !drawer && !sheet && !mobileHistory}
                {...locale}
                role={role}
                value={input}
                onChange={type}
                inputRef={edit}
                onSend={(q) => void send(q)}
                onStop={stop}
                pending={pending}
                onTools={() => open('tools')}
                online={hostedAI}
                onGuide={() => open('guide')}
              />
              {fresh && (
                <Starters
                  {...locale}
                  role={role}
                  free={showFree}
                  hasJobs={!!s?.jobs?.length}
                  report={present}
                  planning={startReport}
                  send={(q) => void send(q)}
                  open={open}
                />
              )}
            </div>
          </main>
          {full && (
            <DayMargin
              {...locale}
              week={w}
              offer={plan}
              review={() => open('details')}
              openDay={openCalendar}
              collapse={() => tellDay(false)}
              expand={(day) =>
                expand({
                  week: w,
                  offer: plan,
                  spec: { kind: 'week', metric: 'free', day },
                  origin: 'local',
                })
              }
            />
          )}
        </div>
        {!chat && (
          <main className="page-body" ref={pageBody} tabIndex={-1} aria-label={placeLabel(page, ar)}>
            <div className="page-content" key={page + graphKey} data-page={page}>
              {pageContent(page)}
            </div>
          </main>
        )}
        {notice && (
          <div className="notice" role="status">
            {notice}
            <button onClick={() => notify('')} aria-label={l('Dismiss', 'إخفاء')}>
              <X size={16} />
            </button>
          </div>
        )}
      </div>
      {mobileHistory && (
        <Sheet
          className="history-sheet"
          title={placeLabel('history', ar)}
          ar={ar}
          close={() => modalShelf(false)}
        >
          {list(true)}
        </Sheet>
      )}
      {drawer && <MobileMenu {...side} onClose={() => menu(false)} />}
      {sheet && (
        <Sheet
          ar={ar}
          title={placeLabel(sheet, ar)}
          close={dismiss}
          back={stack.length > 1 ? back : undefined}
        >
          {contents(sheet)}
        </Sheet>
      )}
    </div>
  );
}
function App() {
  const params = new URLSearchParams(location.search);
  const initial = readRoute(new URL(location.href));
  const online = hostedAI && location.protocol !== 'file:';
  const introduced = useRef(false);
  const [signedIn, setSignedIn] = useState(false);
  const [screen, setScreen] = useState<Screen>(() => startingScreen(initial.screen, false, online));
  const [visit, setVisit] = useState(0);
  const [hasChat, setHasChat] = useState(false);
  const [returnTo, setReturnTo] = useState<'brief' | 'chat'>('brief');
  const [book, updateBook] = useState(() => newVisit());
  const [w, write] = useState(book.week);
  const [session, reset] = useState(0);
  const [trial, setTrial] = useState<Assignment>();
  const [ar, lang] = useState(params.get('lang') === 'ar');
  const [role, select] = useState<Role>(initial.role);
  const [variant, choose] = useState<MascotVariant>(params.get('headphones') === 'lime' ? 'lime' : 'peach');
  const [light, setLight] = useState(params.get('theme') !== 'dark');
  const l: Localise = (en, arabic) => (ar ? arabic : en);
  useLayoutEffect(() => {
    document.documentElement.lang = ar ? 'ar' : 'en';
    document.documentElement.dir = ar ? 'rtl' : 'ltr';
  }, [ar]);
  function clearSample() {
    clearLibrary();
    setTrial(undefined);
    const clean = newVisit();
    updateBook(clean);
    write(clean.week);
    reset((n) => n + 1);
  }
  function leaveSample() {
    introduced.current = false;
    setHasChat(false);
    clearSample();
    setReturnTo('brief');
  }
  useEffect(() => {
    function restore() {
      const route = readRoute(new URL(location.href));
      const next = startingScreen(
        history.state?.introduction ? 'brief' : route.screen,
        introduced.current,
        online,
      );
      if (next === 'home' || next === 'brief' || isAccount(next)) leaveSample();
      if (next === 'chat') setHasChat(true);
      if (location.protocol !== 'file:') select(route.role);
      setTrial(undefined);
      setReturnTo(introduced.current && history.state?.from === 'chat' ? 'chat' : 'brief');
      if (next !== 'chat') setVisit((n) => n + 1);
      setScreen(next);
    }
    // A browser can revive an entire document, including React state, from its back/forward cache.
    function resumeDocument(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    window.addEventListener('pageshow', resumeDocument);
    window.addEventListener('popstate', restore);
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pageshow', resumeDocument);
    };
  }, [online]);
  useLayoutEffect(() => {
    const title = {
      home: l('AI study planner', 'مخطط الدراسة الذكي'),
      brief: l('Meet Sam’s class', 'تعرّف إلى صف سام'),
      tour: l('Guided simulation', 'المحاكاة الإرشادية'),
      chat: l('After school', 'بعد المدرسة'),
      login: l('Log in', 'تسجيل الدخول'),
      signup: l('Create account', 'إنشاء حساب'),
      account: l('My planner', 'مخططي'),
    };
    document.title = l('Murshid', 'مرشد') + ' · ' + title[screen];
  }, [screen, ar]);
  useLayoutEffect(() => {
    if (location.protocol === 'file:') return;
    const url = new URL(location.href);
    if (ar) url.searchParams.set('lang', 'ar');
    else url.searchParams.delete('lang');
    if (!light) url.searchParams.set('theme', 'dark');
    else url.searchParams.delete('theme');
    if (variant === 'lime') url.searchParams.set('headphones', 'lime');
    else url.searchParams.delete('headphones');
    if (screen === 'chat') {
      if (role !== 'student') url.searchParams.set('role', role);
      else if (url.pathname === '/judges' || url.searchParams.has('chat')) url.searchParams.delete('role');
      else if (url.searchParams.has('role')) url.searchParams.set('role', 'student');
    }
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }, [screen, role, ar, light, variant]);
  function navigate(next: Screen, seat = role, replace = false) {
    if (next === 'home' || isAccount(next) || next === 'brief') leaveSample();
    if (next === 'chat' || next === 'tour') introduced.current = true;
    if (next === 'chat') setHasChat(true);
    if (role !== seat) {
      select(seat);
      setTrial(undefined);
    }
    const from = screen === 'chat' ? 'chat' : 'brief';
    if (next === 'tour') setReturnTo(from);
    const href = screenUrl(new URL(location.href), next, { ar, light, variant }, seat);
    // If /judges opened cold, going back from chat should restore the
    // introduction, not another identical chat at the same address.
    if (screen === 'brief' && !replace) history.replaceState({ introduction: true }, '', location.href);
    if (replace) history.replaceState({ from }, '', href);
    else if (next !== screen || location.hash || location.pathname + location.search !== href)
      history.pushState({ from }, '', href);
    if (next !== 'chat') setVisit((n) => n + 1);
    setScreen(next);
    window.scrollTo(0, 0);
  }
  const welcome = {
    ar,
    light,
    variant,
    l,
    lang: () => lang(!ar),
    toggle: () => setLight(!light),
    home: () => navigate('home', 'student'),
    chat: (seat?: Role) => navigate('chat', seat),
    tour: () => navigate('tour'),
    signedIn,
    login: online ? () => navigate(signedIn ? 'account' : 'login', 'student') : undefined,
    signup: online ? () => navigate('signup', 'student') : undefined,
  };
  return (
    <>
      {screen === 'home' && (
        <Landing
          {...welcome}
          tour={() => navigate('brief', 'student')}
          chat={(seat = 'student') => navigate('brief', seat)}
        />
      )}
      {screen === 'brief' && <DemoBrief {...welcome} seat={role} />}
      {screen === 'tour' && (
        <Tour {...welcome} resume={returnTo === 'chat'} exit={() => navigate(returnTo)} />
      )}
      {online && isAccount(screen) && (
        <Account
          {...welcome}
          membership={setSignedIn}
          page={screen}
          go={(next, replace) => navigate(next, 'student', replace)}
        />
      )}
      {hasChat && (
        <Activity mode={screen === 'chat' ? 'visible' : 'hidden'}>
          <Conversation
            key={role + '-' + session}
            visit={visit}
            home={welcome.home}
            tour={welcome.tour}
            book={book}
            ar={ar}
            l={l}
            w={w}
            write={write}
            variant={variant}
            choose={choose}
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
              clearSample();
              if (location.hash === '#insights' && location.protocol !== 'file:')
                window.history.replaceState(null, '', location.pathname + location.search);
              select('student');
            }}
          />
        </Activity>
      )}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
