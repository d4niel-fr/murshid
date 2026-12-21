'use client';
import { Clay } from '@murshid/design/learning';
import { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { PanelMark, moveInList } from '@murshid/design/panels';
import { WorkspaceNav, defaultScope } from './WorkspaceNav';
import { describeChange } from './day';
import type { RoutineDraft } from './routine-request';
import { inverse, canUndo, afterUndo, type Receipt, type Proposal } from './proposals';
import type { Seat, View } from '@murshid/core/compass';
import { useApp } from '@/components/providers/app-provider';
import { onAuthChange } from '@/lib/auth';
import { Context, request, key, type ResponseView, type Request, type Draft } from './workspace-kit';
import { Sandbox } from './Sandbox';
import { useFocusSession } from './FocusSession';
import { StudentBoard } from './StudentBoard';
import { StaffBoard } from './StaffBoard';
import ManagerChat from './ManagerChat';
import { useDiscovery } from './discovery';
import { StudentSheets } from './ExploreDetails';
import { SchoolEvents } from './SchoolEvents';
import './workspace.css';
import './explore.css';
import './student-day.css';
import './routines.css';

export default function Workspace({ role }: { role?: Seat }) {
  const { tx: l, locale, setPrefs } = useApp();
  const ar = locale === 'ar',
    demo = !!role;
  const [data, set] = useState<ResponseView>(),
    [tab, select] = useState('home'),
    [dialog, show] = useState(''),
    [draft, fill] = useState<Draft>(),
    [chat, talk] = useState(false);
  const [dockNode, dock] = useState<HTMLDivElement | null>(null);
  const [routineDraft, setRoutineDraft] = useState<RoutineDraft>();
  const [selectedDay, pickDay] = useState<{ date: string }>();
  const [effort, size] = useState(30);
  const [session, resetSession] = useState(0);
  const dismissChat = () => {
    talk(false);
    resetSession((n) => n + 1);
  };
  const [scope, setScope] = useState(defaultScope);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 959px)');
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  const [error, fail] = useState(''),
    [note, notice] = useState(''),
    [busy, wait] = useState(false),
    [tour, step] = useState(-1);
  const chatTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (chat || !chatTrigger.current) return;
    const trigger = chatTrigger.current;
    chatTrigger.current = null;
    // A command may have opened a new dialog or navigated while the chat was visible.
    if (document.activeElement !== document.body || document.querySelector('dialog[open]')) return;
    const target = trigger.getClientRects().length
      ? trigger
      : document.querySelector<HTMLElement>('.mw .toolbar .ask');
    target?.focus({ preventScroll: true });
  }, [chat]);
  const prior = useRef<View | undefined>(undefined);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [latest, setLatest] = useState<{
    actor: string;
    day: string;
    minute: number;
    text: string;
    ar: boolean;
  }>();
  useEffect(() => {
    const before = prior.current,
      after = data?.view;
    prior.current = after;
    if (
      before?.role !== 'student' ||
      after?.role !== 'student' ||
      before.actor.id !== after.actor.id ||
      before.now.day !== after.now.day
    ) {
      setLatest(undefined);
      setReceipts([]);
      return;
    }
    const text = describeChange(before, after, ar);
    if (text) setLatest({ actor: after.actor.id, ...after.now, text, ar });
  }, [data, ar]);
  const previous = useRef('');
  const lock = useRef(false),
    sequence = useRef(0);
  const open = (name: string, d?: Draft) => {
    fill(d);
    setRoutineDraft(undefined);
    show(name);
    step(-1);
    notice('');
  };
  const close = () => {
    show('');
    fill(undefined);
    setRoutineDraft(undefined);
  };
  const go = (name: string) => {
    select(name);
    if (name === 'home' && data?.view.role === 'student') pickDay({ date: data.view.now.day });
    const url = new URL(location.href);
    if (name === 'explore') url.searchParams.set('tab', 'explore');
    else url.searchParams.delete('tab');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    window.scrollTo({ top: 0 });
  };
  const send = useCallback(
    async (cmd: Request, message?: string): Promise<View | undefined> => {
      if (lock.current) return;
      lock.current = true;
      wait(true);
      const n = ++sequence.current;
      try {
        const result = await request(role, cmd);
        if (n !== sequence.current) return;
        previous.current = '';
        if (typeof cmd === 'object' && cmd.kind !== 'status') setLatest(undefined);
        set(result);
        if (message) notice(message);
        return result.view;
      } catch (e) {
        notice((e as Error).message);
      } finally {
        wait(false);
        lock.current = false;
      }
    },
    [role],
  );
  useEffect(() => {
    let active = true;
    async function load() {
      if (lock.current) return;
      const n = ++sequence.current;
      try {
        const result = await request(role);
        if (active && sequence.current === n) {
          if (result.view.role === 'student') {
            const snapshot = JSON.stringify(result.view.jobs.map((w) => [w.id, w.due, w.by, w.minutes]));
            if (previous.current && previous.current !== snapshot)
              notice(l('Schoolwork changed. I checked your plan again.', 'تغيّرت المهام. راجعت الخطة مجددًا.'));
            previous.current = snapshot;
          }
          set(result);
          fail('');
        }
      } catch (e) {
        if (active && sequence.current === n) {
          set(undefined);
          fail((e as Error).message);
        }
      }
    }
    const params = new URLSearchParams(location.search);
    if (params.has('tour')) step(0);
    else if (params.get('tab') === 'explore') select('explore');
    if (role === 'admin' && params.has('setup')) show('course');
    load();
    const tick = () => {
      if (!document.hidden) load();
    };
    const store = (e: StorageEvent) => {
      if (e.key === key && demo) tick();
    };
    const timer = setInterval(tick, 60000);
    const dispose = demo
      ? null
      : onAuthChange((s) => {
          if (!s) {
            sequence.current++;
            set(undefined);
            fail('Sign in to continue.');
          } else
            setTimeout(() => {
              if (active) void load();
            }, 0);
        });
    window.addEventListener('storage', store);
    document.addEventListener('visibilitychange', tick);
    return () => {
      active = false;
      dispose?.();
      clearInterval(timer);
      window.removeEventListener('storage', store);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [role, demo]);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => notice(''), 2600);
    return () => clearTimeout(id);
  }, [note]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !dialog && !document.querySelector('dialog[open]')) {
        if (chat) dismissChat();
        step(-1);
      }
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [dialog, chat]);
  const v = data?.view,
    student = v?.role === 'student',
    admin = v?.role === 'admin';
  useEffect(() => {
    setScope(defaultScope);
  }, [v?.actor.id]);
  const focus = useFocusSession(student ? v : undefined, demo);
  const feed = useDiscovery(v?.role === 'student' ? v : undefined);
  const steps = [
    [
      'main',
      student
        ? l(
            'I keep your next task here. Add a personal task or import a sample Teams notice to try the plan.',
            'أعرض المهمة التالية هنا. أضف مهمة أو جرّب إشعار تيمز.',
          )
        : admin
          ? l(
              'Link a class to its teacher. In the demo, create aliases for your team here.',
              'اربط الصف بمعلمه. في التجربة أنشئ أسماء تجريبية هنا.',
            )
          : l(
              'See the earliest date a majority can manage. Your supervisor links your classes.',
              'شاهد أول موعد يناسب الأغلبية. يربط المشرف صفوفك.',
            ),
    ],
    [
      student ? 'ask' : 'plan',
      student
        ? l(
            'Tell me “Dinner tomorrow from 4 to 6 pm”. Review the new times before applying them.',
            'أخبرني «عشاء غدا من 4 إلى 6 مساء» وراجع الأوقات قبل اعتمادها.',
          )
        : admin
          ? l(
              'Review progress and requests for support. You can’t see personal calendars.',
              'راجع التقدّم وطلبات الدعم دون رؤية التقويم الخاص.',
            )
          : l(
              'Compare a room, a student or the whole class. Choose another day to check the impact.',
              'قارن مجموعة أو طالبًا أو الصف كله وجرّب يومًا آخر.',
            ),
    ],
    [
      'privacy',
      student
        ? l(
            'Set your focus length, choose whether to share capacity and join the XP race in My rhythm.',
            'اختر مدة التركيز ومشاركة التقديرات وسباق النقاط من إعداداتي.',
          )
        : admin
          ? l(
              'You control teacher access. Reassigning a class moves access to the new teacher.',
              'أنت تحدد صلاحيات المعلم. إسناد الصف لمعلم جديد ينقل الوصول إليه.',
            )
          : l(
              'Make rooms here. Prepare a brief for each team and publish it in Microsoft Teams.',
              'أنشئ مجموعات وجهّز تكليفًا لكل فريق وانشر في تيمز.',
            ),
    ],
    [
      'explore',
      student
        ? l(
            'Open Explore for school events and competitions that fit your goals. I’ll flag clashes and remind you about saved deadlines.',
            'استكشف فعاليات المدرسة والمسابقات المناسبة لأهدافك. أنبّهك للتعارض وأذكّرك بمواعيد الفرص المحفوظة.',
          )
        : l(
            'Share a competition in Explore. Collect school signups here or send students to the organizer.',
            'شارك مسابقة في استكشف. استقبل التسجيلات هنا أو وجّه الطلاب إلى المنظّم.',
          ),
    ],
    [
      'switch',
      demo
        ? l(
            'Switch roles here. All three share this browser. Use sample information only.',
            'بدّل الدور هنا. التجربة مشتركة في هذا المتصفح. استخدم معلومات تجريبية فقط.',
          )
        : l(
            'Your school sets access for this account. Sign out on a shared device.',
            'المدرسة تحدّد صلاحيات الحساب. سجّل الخروج عند استخدام جهاز مشترك.',
          ),
    ],
  ];
  useEffect(() => {
    if (tour < 0 || !v) return;
    const el =
      Array.from(document.querySelectorAll<HTMLElement>('[data-point="' + steps[tour][0] + '"]')).find(
        (x) => x.getClientRects().length,
      ) ?? document.querySelector<HTMLElement>('[data-point="main"]');
    if (!el) return;
    el.classList.add('spotlight');
    el.scrollIntoView({ block: 'center' });
    return () => el.classList.remove('spotlight');
  }, [tour, !!v]);
  if (!v)
    return (
      <div className="mp mw" dir={ar ? 'rtl' : 'ltr'}>
        <div className="entry">
          <a href="/" className="mp-brand">
            <PanelMark /> Murshid
          </a>
          <h1>{error || l('Checking your day…', 'أراجع يومك…')}</h1>
          {error && (
            <div className="row">
              {!demo && (
                <a href="/sign-in?next=/workspace" className="action">
                  {l('Sign in', 'تسجيل الدخول')}
                </a>
              )}
              <a href="/demo" className="action">
                {l('Open demo', 'افتح التجربة')}
              </a>
            </div>
          )}
        </div>
      </div>
    );
  const ask = () => {
    const active = document.activeElement;
    if (!chat) {
      chatTrigger.current =
        active instanceof HTMLElement && active.closest('.mw-content') && !active.closest('dialog')
          ? active
          : document.querySelector<HTMLElement>('.mw .toolbar .ask');
    }
    notice('');
    talk(true);
    step(-1);
  };
  async function applyEdit(p: Proposal, label: string) {
    const result = await send(p);
    if (result?.role !== 'student') return;
    const undo = inverse(p, result, v?.role === 'student' ? v : undefined);
    const receipt = undo
      ? {
          owner: result.actor.id,
          key: crypto.randomUUID(),
          label,
          undo,
          restoreId: p.kind === 'revise' && !p.value ? p.before.id : undefined,
        }
      : undefined;
    if (receipt) setReceipts((old) => [receipt, ...old].slice(0, 6));
    return { view: result, receipt };
  }
  async function undoEdit(item: Receipt) {
    const view = data?.view;
    if (view?.role !== 'student' || view.actor.id !== item.owner || !canUndo(view, item.undo)) return false;
    const result = await send(item.undo, l('Change undone.', 'أُلغي التغيير.'));
    if (result?.role !== 'student') return false;
    setReceipts((old) => afterUndo(old, item, result));
    return true;
  }
  const props = {
    focus,
    applyEdit,
    undoEdit,
    recent: receipts.filter((r) => r.owner === v.actor.id),
    latestChange:
      latest?.actor === v.actor.id &&
      latest.day === v.now.day &&
      latest.ar === ar &&
      v.now.minute - latest.minute < 30
        ? latest.text
        : '',
    l,
    ar,
    view: v,
    feed,
    send,
    demo,
    connection: data?.connection,
    tab,
    go,
    open,
    routineDraft,
    prepareRoutine: (seed: RoutineDraft) => {
      talk(false);
      open('own');
      setRoutineDraft(seed);
    },
    close,
    ask,
    dock,
    selectedDay,
    showDay: (date: string) => {
      go('home');
      pickDay({ date });
    },
    scope,
    effort,
    size,
    notice,
    dialog,
    draft,
    busy,
    note,
  };
  const alerts = note && !dialog && (
    <div role="status" className="notice" onClick={() => notice('')}>
      {note}
    </div>
  );
  return (
    <Context.Provider value={props}>
      <div
        data-desk={v.role}
        className={'mp mw ' + v.role + (chat ? ' chatting' : '')}
        dir={ar ? 'rtl' : 'ltr'}
        onKeyDown={moveInList}
      >
        <div className="mw-content" inert={chat && narrow}>
          <WorkspaceNav
            key={v.actor.id}
            chat={chat}
            toggleChat={() => (chat ? dismissChat() : ask())}
            guide={() => {
              go('home');
              dismissChat();
              step(0);
            }}
            endTour={() => step(-1)}
            course={scope.course}
            choose={(course) => setScope({ ...defaultScope, course })}
          >
            <main id="main" tabIndex={-1}>
              {v.role === 'student' ? (
                <>
                  <StudentBoard key={v.actor.id} v={v} />
                  <StudentSheets v={v} />
                </>
              ) : tab === 'explore' ? (
                <SchoolEvents v={v} />
              ) : (
                <StaffBoard v={v} scope={scope} setScope={setScope} />
              )}
            </main>
          </WorkspaceNav>
        </div>
        {(chat || student) && (
          <ManagerChat
            key={JSON.stringify([v.role, v.actor.id, v.now.day, session])}
            expanded={chat}
            dock={dockNode}
            hide={dismissChat}
            minimize={() => talk(false)}
          />
        )}
        {demo && ['course', 'sandbox', 'source'].includes(dialog) && <Sandbox key={dialog} />}
        {tour >= 0 && (
          <aside className="guide" aria-live="polite">
            <Clay size={54} />
            <div>
              <small>
                {tour + 1} / {steps.length}
              </small>
              <p>{steps[tour][1]}</p>
              <button className="primary" onClick={() => step(tour === steps.length - 1 ? -1 : tour + 1)}>
                {tour === steps.length - 1 ? l('Got it', 'فهمت') : l('Next', 'التالي')}
                <ArrowRight />
              </button>
            </div>
            <button className="icon" aria-label={l('Skip guide', 'تخطي الدليل')} onClick={() => step(-1)}>
              <X />
            </button>
          </aside>
        )}
        {alerts}
      </div>
    </Context.Provider>
  );
}
