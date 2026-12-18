'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowRight,
  ArrowLeftRight,
  CalendarDays,
  Home,
  ListChecks,
  PlayCircle,
  Settings2,
  Users,
  LayoutGrid,
  LogOut,
  Telescope,
  X,
} from 'lucide-react';
import type { Seat, View } from '@murshid/core/compass';
import { useApp } from '@/components/providers/app-provider';
import { signOut, onAuthChange } from '@/lib/auth';
import { CompassLogo } from '../classroom/ui';
import { Context, Art, request, key, type ResponseView, type Request, type Draft } from './workspace-kit';
import { Sandbox } from './Sandbox';
import { StudentBoard } from './StudentBoard';
import { StaffBoard } from './StaffBoard';
import ManagerChat from './ManagerChat';
import { useDiscovery } from './discovery';
import { StudentSheets } from './ExploreDetails';
import { SchoolEvents } from './SchoolEvents';
import './workspace.css';
import './explore.css';

export default function Workspace({ role }: { role?: Seat }) {
  const { tx: l, locale, setPrefs } = useApp();
  const ar = locale === 'ar',
    demo = !!role;
  const [data, set] = useState<ResponseView>(),
    [tab, select] = useState('home'),
    [dialog, show] = useState(''),
    [draft, fill] = useState<Draft>(),
    [chat, talk] = useState(false);
  const [error, fail] = useState(''),
    [note, notice] = useState(''),
    [busy, wait] = useState(false),
    [tour, step] = useState(-1);
  const previous = useRef('');
  const lock = useRef(false),
    sequence = useRef(0);
  const open = (name: string, d?: Draft) => {
    fill(d);
    show(name);
    step(-1);
    notice('');
  };
  const close = () => {
    show('');
    fill(undefined);
  };
  const go = (name: string) => {
    select(name);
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
      if (e.key === 'Escape' && !dialog) {
        talk(false);
        step(-1);
      }
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [dialog]);
  const v = data?.view,
    student = v?.role === 'student',
    admin = v?.role === 'admin';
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
            'Tell me “Dinner tomorrow from 4 to 6 pm”. I’ll move the work and show you what changed.',
            'أخبرني «عشاء غدا من 4 إلى 6 مساء» وسأعدّل الخطة.',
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
      document.querySelector<HTMLElement>('[data-point="' + steps[tour][0] + '"]') ??
      document.querySelector<HTMLElement>('[data-point="main"]');
    if (!el) return;
    el.classList.add('spotlight');
    el.scrollIntoView({ block: 'center' });
    return () => el.classList.remove('spotlight');
  }, [tour, !!v]);
  if (!v)
    return (
      <div className="mw">
        <div className="entry">
          <a href="/">
            <CompassLogo />
          </a>
          <Art />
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
    notice('');
    talk(true);
    step(-1);
  };
  const nav = student
    ? ['home', 'week', 'work', 'explore', 'settings']
    : ['home', 'people', 'tools', 'explore'];
  const icons = student
    ? [Home, CalendarDays, ListChecks, Telescope, Settings2]
    : [LayoutGrid, Users, Settings2, Telescope];
  const labels = student
    ? [
        l('Today', 'اليوم'),
        l('Week', 'الأسبوع'),
        l('Work', 'المهام'),
        l('Explore', 'استكشف'),
        l('My rhythm', 'إعداداتي'),
      ]
    : [
        l('Overview', 'نظرة عامة'),
        l('Students', 'الطلاب'),
        admin ? l('Classes', 'الصفوف') : l('Rooms', 'الغرف'),
        l('Explore', 'استكشف'),
      ];
  const text = student ? l('Student', 'طالب') : admin ? l('Supervisor', 'مشرف') : l('Teacher', 'معلم');
  const props = {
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
    close,
    ask,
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
      <div className={'mw ' + v.role + (chat ? ' chatting' : '')} dir={ar ? 'rtl' : 'ltr'}>
        <div className="mw-shell" inert={chat && typeof window !== 'undefined' && window.innerWidth < 860}>
          <header className="toolbar">
            <a href="/" aria-label="Murshid">
              <CompassLogo />
            </a>
            <nav>
              {nav.map((t, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={t}
                    data-point={t === 'explore' ? 'explore' : undefined}
                    aria-pressed={tab === t}
                    onClick={() => {
                      go(t);
                      step(-1);
                    }}
                  >
                    <Icon />
                    {labels[i]}
                  </button>
                );
              })}
              <button className="mobileBot" onClick={ask}>
                <Art />
                {l('Ask', 'اسأل')}
              </button>
            </nav>
            <div className="row">
              <button className="icon" onClick={() => setPrefs({ locale: ar ? 'en' : 'ar' })}>
                {ar ? 'EN' : 'ع'}
              </button>
              <button
                className="icon"
                aria-label={l('Guide', 'الدليل')}
                onClick={() => {
                  go('home');
                  talk(false);
                  step(0);
                }}
              >
                <PlayCircle />
              </button>
              <button
                className="ask"
                aria-label={l('Ask Murshid', 'اسأل مرشد')}
                onClick={() => (chat ? talk(false) : ask())}
              >
                <Art />
                <span>{l('Ask Murshid', 'اسأل مرشد')}</span>
              </button>
            </div>
          </header>
          <main key={v.actor.id}>
            <div className="meta">
              <button
                data-point="switch"
                onClick={() => (demo ? open('sandbox') : signOut().then(() => location.replace('/')))}
              >
                {demo ? <ArrowLeftRight /> : <LogOut />}
                {text}
                {v.actor.name ? ' · ' + v.actor.name : ''}
              </button>
              <small>
                {demo
                  ? l('DEMO · THIS BROWSER ONLY', 'تجربة · هذا المتصفح فقط')
                  : l('SCHOOL ACCOUNT', 'حساب المدرسة')}
              </small>
            </div>
            {v.role === 'student' ? (
              <>
                <StudentBoard v={v} />
                <StudentSheets v={v} />
              </>
            ) : tab === 'explore' ? (
              <SchoolEvents v={v} />
            ) : (
              <StaffBoard v={v} />
            )}
          </main>
        </div>
        {chat && <ManagerChat key={v.actor.id} hide={() => talk(false)} />}
        {demo && ['course', 'sandbox', 'source'].includes(dialog) && <Sandbox key={dialog} />}
        {tour >= 0 && (
          <aside className="guide">
            <Art />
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
