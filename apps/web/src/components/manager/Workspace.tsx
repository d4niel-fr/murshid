'use client';
import MurshidGuide from '../guide/MurshidGuide';
import { useState, useEffect, useRef, useCallback } from 'react';
import { PanelMark, moveInList } from '@murshid/design/panels';
import { WorkspaceNav, defaultScope } from './WorkspaceNav';
import { describeChange } from './day';
import type { RoutineDraft } from './routine-request';
import { inverse, canUndo, afterUndo, type Receipt, type Proposal } from './proposals';
import type { Seat, View } from '@murshid/core/compass';
import { useApp } from '@/components/providers/app-provider';
import { onAuthChange } from '@/lib/auth';
import {
  Context,
  request,
  workspaceCheck,
  key,
  type ResponseView,
  type Request,
  type Draft,
} from './workspace-kit';
import { Sandbox } from './Sandbox';
import { useFocusSession } from './FocusSession';
import { StudentBoard } from './StudentBoard';
import { StaffBoard } from './StaffBoard';
import ManagerChat from './ManagerChat';
import type { AgentFile } from '../agent/documents';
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
    [tab, select] = useState('agent'),
    [dialog, show] = useState(''),
    [draft, fill] = useState<Draft>(),
    [chat, talk] = useState(false);
  const [drafts, saveDrafts] = useState<{ owner: string; files: AgentFile[] }>();
  const [firstGuide, guideAgent] = useState(false);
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
    [tour, setTour] = useState(false);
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
    if (tab === 'agent' && !['sandbox', 'course', 'source'].includes(name)) select('home');
    show(name);
    setTour(false);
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
    url.searchParams.delete('tour');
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
              notice(
                l('Schoolwork changed. I checked your plan again.', 'تغيّرت المهام. راجعت الخطة مجددًا.'),
              );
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
    if (params.has('tour') && !params.has('setup')) guideAgent(true);
    else if (params.get('tab') === 'explore') select('explore');
    if (role === 'admin' && params.has('setup')) {
      select('home');
      show('course');
    }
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
        setTour(false);
      }
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [dialog, chat]);
  const v = data?.view,
    student = v?.role === 'student';
  useEffect(() => {
    setScope(defaultScope);
  }, [v?.actor.id]);
  const focus = useFocusSession(student ? v : undefined, demo);
  const feed = useDiscovery(v?.role === 'student' ? v : undefined);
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
    setTour(false);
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
        className={tab === 'agent' ? 'mw-agent-host' : 'mp mw ' + v.role + (chat ? ' chatting' : '')}
        dir={ar ? 'rtl' : 'ltr'}
        onKeyDown={moveInList}
      >
        {tab === 'agent' ? (
          <ManagerChat
            key={JSON.stringify([v.role, v.actor.id, v.now.day, session])}
            expanded
            dock={null}
            hide={dismissChat}
            minimize={() => talk(false)}
            agent={{
              demo,
              scope,
              effort,
              chooseEffort: size,
              matches: feed.ranked,
              askClass: workspaceCheck(v, demo),
              write: async (cmd) => !!(await send(cmd)),
              chooseCourse: (course) => setScope({ ...defaultScope, course }),
              inspect: (target = 'home', name) => {
                go(target);
                if (name) {
                  show(name);
                  fill(undefined);
                  setRoutineDraft(undefined);
                }
              },
              files: drafts?.owner === v.role + ':' + v.actor.id ? drafts.files : [],
              saveFiles: (files) => saveDrafts({ owner: v.role + ':' + v.actor.id, files }),
              switchRole: demo ? () => open('sandbox') : undefined,
              changeLanguage: () => setPrefs({ locale: ar ? 'en' : 'ar' }),
              openGuide: firstGuide,
              onGuided: () => {
                guideAgent(false);
                const url = new URL(location.href);
                url.searchParams.delete('tour');
                history.replaceState(history.state, '', url.pathname + url.search + url.hash);
              },
            }}
          />
        ) : (
          <div className="mw-content" inert={chat && narrow}>
            <WorkspaceNav
              key={v.actor.id}
              chat={chat}
              toggleChat={() => (chat ? dismissChat() : ask())}
              guide={() => {
                if (chat) dismissChat();
                setTour(true);
              }}
              endTour={() => setTour(false)}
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
        )}
        {tab !== 'agent' && (chat || student) && (
          <ManagerChat
            key={JSON.stringify([v.role, v.actor.id, v.now.day, session])}
            expanded={chat}
            dock={dockNode}
            hide={dismissChat}
            minimize={() => talk(false)}
          />
        )}
        {demo && ['course', 'sandbox', 'source'].includes(dialog) && (
          <div className={tab === 'agent' ? 'mp mw ' + v.role : undefined}>
            <Sandbox key={dialog} />
          </div>
        )}
        {tour && (
          <MurshidGuide
            role={v.role}
            ar={ar}
            demo={demo}
            onClose={() => setTour(false)}
            onOpen={(target) => {
              setTour(false);
              if (target === 'own' || target === 'ask') {
                go('home');
                if (target === 'own') open('own');
                else requestAnimationFrame(ask);
              } else if (['home', 'people', 'tools', 'explore', 'week', 'settings'].includes(target)) {
                go(target);
                requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }));
              }
            }}
          />
        )}
        {tab === 'agent' && alerts ? (
          <div className="mp mw" style={{ minHeight: 0 }}>
            {alerts}
          </div>
        ) : (
          alerts
        )}
      </div>
    </Context.Provider>
  );
}
