'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */

import { LearningTools } from '@murshid/design/learning';
import {
  Initials,
  PanelMark,
  PanelScene,
  PanelSearch,
  usePanelSearch,
  moveInList,
} from '@murshid/design/panels';
import { authEnabled, signOut } from '@/lib/auth';
import { StaffChat } from './staff-chat';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronRight,
  Moon,
  PanelLeft,
  Search,
  Sun,
  ArrowLeft,
  Award,
  BarChart3,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  ClipboardList,
  FileText,
  GraduationCap,
  Heart,
  HeartPulse,
  Inbox,
  KeyRound,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  Plug,
  ScrollText,
  Settings2,
  Sheet,
  Timer,
  Users,
  Vote,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  adminAccess,
  api,
  API_BASE,
  checkAdminPasscode,
  getAdminPasscode,
  getSession,
  setAdminPasscode,
  setSession,
  type StaffSession,
} from '@/lib/api';
import { cn, PasswordInput, useFocusTrap } from './ui';

type NavGroup = { section: string; items: { href: string; label: string; icon: typeof Users }[] };
/** Teachers see their own classes and students; the school sections are for school admins only. */
const CLASS_LIFE: NavGroup = {
  section: 'Class life',
  items: [
    { href: '/teacher/register', label: 'Register', icon: CalendarCheck },
    { href: '/teacher/tools', label: 'Class tools', icon: Timer },
    { href: '/teacher/points', label: 'Points', icon: Award },
    { href: '/teacher/polls', label: 'Polls and exit tickets', icon: Vote },
    { href: '/teacher/wellbeing', label: 'Wellbeing', icon: Heart },
    { href: '/teacher/reports', label: 'Term reports', icon: FileText },
    { href: '/teacher/timetable', label: 'Timetable', icon: CalendarClock },
  ],
};
const TEACHER_NAV: NavGroup[] = [
  {
    section: 'Teaching',
    items: [
      { href: '/teacher/inbox', label: 'Inbox', icon: Inbox },
      { href: '/teacher', label: 'My classes', icon: ClipboardList },
      { href: '/teacher/students', label: 'My students', icon: GraduationCap },
      { href: '/teacher/gradebook', label: 'Gradebook', icon: Sheet },
    ],
  },
  CLASS_LIFE,
];
const ADMIN_NAV: NavGroup[] = [
  { section: 'Overview', items: [{ href: '/school', label: 'School overview', icon: Building2 }] },
  {
    section: 'Teaching',
    items: [
      { href: '/teacher', label: 'All classes', icon: ClipboardList },
      { href: '/teacher/students', label: 'Student progress', icon: GraduationCap },
      { href: '/teacher/gradebook', label: 'Gradebook', icon: Sheet },
    ],
  },
  CLASS_LIFE,
  {
    section: 'School life',
    items: [
      { href: '/school/wellbeing', label: 'Wellbeing and attendance', icon: HeartPulse },
      { href: '/school/leave', label: 'Leave requests', icon: CalendarOff },
      { href: '/school/events', label: 'School dates', icon: CalendarDays },
    ],
  },
  {
    section: 'School',
    items: [
      { href: '/', label: 'Students', icon: Users },
      { href: '/school/setup', label: 'School setup', icon: Settings2 },
      { href: '/opportunities', label: 'Opportunities', icon: Megaphone },
      { href: '/audit', label: 'Audit log', icon: ScrollText },
    ],
  },
  { section: 'Validation', items: [{ href: '/survey', label: 'Survey results', icon: BarChart3 }] },
  {
    section: 'Murshid',
    items: [
      { href: '/schools', label: 'Schools', icon: Building2 },
      { href: '/integrations', label: 'Integrations', icon: Plug },
    ],
  },
];
const isActive = (href: string, path: string) =>
  href === '/'
    ? path === '/' || path.startsWith('/students')
    : href === '/teacher'
      ? path === '/teacher' || path.startsWith('/teacher/assignments')
      : href === '/school'
        ? path === '/school'
        : path === href || path.startsWith(`${href}/`);

export function useSession(): StaffSession | null {
  const [s, setS] = useState<StaffSession | null>(null);
  useEffect(() => {
    const sync = () => setS(getSession());
    sync();
    window.addEventListener('murshid-session', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('murshid-session', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return s;
}

/** Use a neutral connector symbol next to Microsoft actions. */
export function MicrosoftMark({ className = 'size-4' }: { className?: string }) {
  return <Plug className={className} aria-hidden="true" />;
}

/** 'ok' when admin data is readable (passcode saved, or the API needs none); 'locked' when the passcode is required; 'offline' when the API can't be reached. */
export function useAdminAccess(enabled = true): 'checking' | 'ok' | 'locked' | 'offline' {
  const [state, setState] = useState<'checking' | 'ok' | 'locked' | 'offline'>('checking');
  useEffect(() => {
    if (!enabled) return;
    let on = true;
    const sync = async () => {
      const saved = getAdminPasscode();
      const r = await adminAccess(saved ?? '');
      if (!on) return;
      if (r === 'locked' && saved) setAdminPasscode(null);
      setState(r);
    };
    void sync();
    window.addEventListener('murshid-passcode', sync);
    return () => {
      on = false;
      window.removeEventListener('murshid-passcode', sync);
    };
  }, [enabled]);
  return state;
}

/** The API can't be reached: say so plainly (a passcode would not help). */
/** Shown while the portal checks access, so a cold start never looks like a blank page. */
function PortalLoading() {
  return (
    <div className="mx-auto mt-16 flex w-full max-w-[460px] flex-col items-center gap-3 text-center" role="status" aria-live="polite">
      <span className="size-6 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" aria-hidden="true" />
      <p className="text-sm text-[var(--text-muted)]">Loading the portal…</p>
    </div>
  );
}

export function ApiOffline() {
  return (
    <div className="card mx-auto mt-16 w-full max-w-[460px] p-8" role="alert">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <WifiOff className="size-4 text-[var(--danger)]" />
        Can&rsquo;t reach the Murshid API
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
        The portal could not load data from{' '}
        <code className="rounded bg-[var(--surface)] px-1">{API_BASE}</code>. If the demo was just deployed,
        wait a few seconds and reload. Nothing is wrong with your passcode.
      </p>
      <button
        onClick={() => window.location.reload()}
        className="mt-4 h-10 rounded-full bg-[var(--text)] px-5 text-sm font-medium text-[var(--bg)] hover:bg-[var(--deep)]"
      >
        Try again
      </button>
    </div>
  );
}

/** A teacher opened a school-admin page: explain, and point back to their classes (no passcode prompt). */
function AdminOnly() {
  return (
    <div className="card mx-auto mt-16 w-full max-w-[460px] p-8">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <KeyRound className="size-4 text-[var(--accent)]" />
        This page is for school admins
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
        You are signed in as a teacher. Your classes, students and assignments are all under My classes and My
        students.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href="/teacher"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--text)] px-5 text-sm font-medium text-[var(--bg)] hover:bg-[var(--deep)]"
        >
          <ArrowLeft className="size-4" />
          My classes
        </Link>
        <Link
          href="/login?demo=admin"
          className="inline-flex h-10 items-center rounded-full border border-[var(--border)] px-5 text-sm font-medium hover:border-[var(--text)]"
        >
          Open the school admin demo
        </Link>
      </div>
    </div>
  );
}

/** Shown instead of admin pages on the public demo until the admin passcode is entered. */
export function PasscodeGate({ compact = false }: { compact?: boolean }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const ok = await checkAdminPasscode(code.trim());
    setBusy(false);
    if (ok) setAdminPasscode(code.trim());
    else setErr('That passcode is not right.');
  };
  return (
    <div
      className={cn(compact ? 'w-full' : 'card mx-auto mt-16 w-full max-w-[440px] p-8')}
      data-testid="passcode-gate"
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <KeyRound className="size-4 text-[var(--accent)]" />
        Admin passcode
      </div>
      <p className="mt-1 text-sm text-[var(--text-muted)]">
        School admin data and survey results are protected on this public demo. Enter the admin passcode to
        continue. Teachers can use the teacher demo without it.
      </p>
      <form onSubmit={submit} className="mt-4 flex gap-2">
        <PasswordInput
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Passcode"
          aria-label="Admin passcode"
          className="flex-1"
        />
        <button
          disabled={busy || !code.trim()}
          className="h-11 rounded-full bg-[var(--text)] px-5 text-sm font-medium text-[var(--bg)] hover:bg-[var(--deep)] disabled:opacity-60"
        >
          Unlock
        </button>
      </form>
      {err && <p className="mt-2 text-xs text-[var(--danger,#b42318)]">{err}</p>}
      {!compact && (
        <p className="mt-4 text-xs text-[var(--text-muted)]">
          Teacher?{' '}
          <Link href="/login?demo=teacher" className="font-medium text-[var(--accent)]">
            Open the teacher demo
          </Link>
        </p>
      )}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const session = useSession();
  const [menu, setMenu] = useState(false);
  const [compact, collapse] = useState(false);
  const drawer = useRef<HTMLElement>(null);
  const rail = useRef<HTMLElement>(null);
  const router = useRouter();
  useFocusTrap(drawer, menu);
  const { searching, setSearching, modifier } = usePanelSearch(!menu && !path.startsWith('/login'));
  const [dark, setDark] = useState(false);
  useEffect(() => {
    try {
      const value = localStorage.getItem('murshid:portal-appearance');
      const initial = value === 'dark' || (!value && matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', initial);
      setDark(initial);
    } catch {
      /* The default appearance also works without browser storage. */
    }
  }, []);
  const toggleTheme = () => {
    document.documentElement.classList.toggle('dark', !dark);
    try {
      localStorage.setItem('murshid:portal-appearance', dark ? 'light' : 'dark');
    } catch {}
    setDark(!dark);
  };
  const teacher = session?.role === 'teacher';
  const teacherPage = path.startsWith('/teacher');
  // teachers never need the admin passcode: their pages use their own session
  const access = useAdminAccess(!teacher && !teacherPage && !path.startsWith('/login'));
  useEffect(() => {
    setMenu(false);
    setSearching(false);
  }, [path]);
  useEffect(() => {
    const side = menu ? drawer.current : rail.current;
    const scroller = side?.querySelector<HTMLElement>('.mp-side-scroll');
    const current = scroller?.querySelector<HTMLElement>('[aria-current=page]');
    if (!scroller || !current) return;
    const box = scroller.getBoundingClientRect(),
      item = current.getBoundingClientRect();
    if (item.bottom > box.bottom || item.top < box.top) scroller.scrollTop += item.top - box.top - 48;
  }, [menu, path, teacher, compact]);
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false);
    };
    const desktop = matchMedia('(min-width: 961px)');
    const resize = () => {
      if (desktop.matches) setMenu(false);
    };
    desktop.addEventListener('change', resize);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('keydown', esc);
      desktop.removeEventListener('change', resize);
    };
  }, [menu]);
  if (path.startsWith('/login')) return <div className="mp mp-tools staff-app">{children}</div>;
  // The public demo shows the school's own pages; Murshid's platform pages (validation data, other schools,
  // deployment settings) are for the team, not for visitors.
  // Class pages need a teacher's own session, so a visitor without one is not sent round in circles.
  const nav = teacher
    ? TEACHER_NAV
    : authEnabled
      ? ADMIN_NAV
      : ADMIN_NAV.filter(
          (g) =>
            g.section !== 'Validation' &&
            g.section !== 'Murshid' &&
            (session || (g.section !== 'Teaching' && g.section !== 'Class life')),
        );
  const here =
    nav
      .flatMap((g) => g.items.map((i) => ({ ...i, section: g.section })))
      .find((i) => isActive(i.href, path)) ??
    (path.startsWith('/teacher/students/') ? { section: 'Teaching', label: 'Student' } : undefined);
  const body = teacherPage ? (
    children
  ) : teacher ? (
    <AdminOnly />
  ) : access === 'ok' ? (
    children
  ) : access === 'locked' ? (
    authEnabled && !session?.demo
      ? <Link href="/login" className="mp-nav-item">Sign in with a school administrator account</Link>
      : <PasscodeGate />
  ) : access === 'offline' ? (
    <ApiOffline />
  ) : (
    <PortalLoading />
  );
  const commands = nav.flatMap((group) =>
    group.items.map(({ href, label, icon: Icon }) => ({
      id: href,
      label,
      detail: group.section,
      icon: <Icon />,
      run: () => router.push(href),
    })),
  );
  const showSearch = () => {
    setMenu(false);
    setSearching(true);
  };
  const toggle = compact ? 'Show sidebar' : 'Collapse sidebar';
  const sidebar = (
    <>
      <Link href={teacher ? '/teacher' : '/school'} className="mp-brand" aria-label="Murshid">
        <PanelMark />
        <span>Murshid</span>
        <small>{teacher ? 'Teacher' : 'Admin'}</small>
      </Link>
      <div className="mp-side-scroll">
        <button
          className="mp-nav-item portal-search"
          title="Search"
          aria-label="Search"
          aria-keyshortcuts="Meta+k Control+k"
          onClick={showSearch}
        >
          <Search />
          <span>Search</span>
          <kbd>{modifier} K</kbd>
        </button>
        <nav aria-label="Portal" data-rows="">
          {nav.map((g) => (
            <div className="mp-nav-group" key={g.section}>
              <div className="mp-nav-label">{g.section}</div>
              {g.items.map(({ href, label, icon: Icon }) => (
                <Link
                  data-row=""
                  key={href}
                  href={href}
                  aria-current={isActive(href, path) ? 'page' : undefined}
                  onClick={() => setMenu(false)}
                  className="mp-nav-item"
                  title={label}
                  aria-label={label}
                >
                  <Icon />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </div>
      <div className="portal-account">
        {session ? (
          <div className="mp-user">
            <Initials name={session.name.replace(/^(Ms|Mr|Dr)\.\s*/, '')} />
            <span>
              <strong title={session.name}>{session.name}</strong>
              <small title={session.orgName}>{session.orgName}</small>
            </span>
            <button
              onClick={async () => {
                if (authEnabled && !session.demo) await signOut();
                setSession(null);
                setAdminPasscode(null);
                window.location.href = (process.env.NEXT_PUBLIC_BASE_PATH ?? '') + '/login';
              }}
              aria-label="Sign out"
              title="Sign out"
              className="mp-icon"
            >
              <LogOut />
            </button>
          </div>
        ) : (
          <Link href="/login" className="mp-nav-item" aria-label="Staff sign-in" title="Staff sign-in">
            <LogIn />
            <span>Staff sign-in</span>
          </Link>
        )}
      </div>
    </>
  );
  return (
    <div
      className="mp mp-tools staff-app"
      data-desk={teacherPage ? 'teacher' : 'admin'}
      data-overview={path === '/school' || path === '/teacher'}
      onKeyDown={moveInList}
      data-compact={compact}
    >
      <aside ref={rail} className="mp-sidebar portal-rail" aria-label="School workspace">
        {sidebar}
      </aside>
      {menu && <div className="portal-mask" onClick={() => setMenu(false)} aria-hidden="true" />}
      <aside
        id="portal-menu"
        ref={drawer}
        tabIndex={-1}
        role="dialog"
        aria-modal={menu}
        aria-label="Menu"
        className="mp-sidebar portal-drawer"
        inert={!menu}
        hidden={!menu}
      >
        <button onClick={() => setMenu(false)} aria-label="Close menu" className="mp-icon" data-autofocus="">
          <X size={18} />
        </button>
        {sidebar}
      </aside>
      <div className="mp-frame" inert={menu}>
        <header className="mp-bar staff-bar">
          <button
            onClick={() => setMenu(true)}
            aria-label="Open menu"
            aria-expanded={menu}
            aria-controls="portal-menu"
            className="mp-icon portal-mobile"
          >
            <Menu />
          </button>
          <button
            className="mp-icon portal-desktop"
            aria-label={toggle}
            title={toggle}
            aria-expanded={!compact}
            onClick={() => collapse(!compact)}
          >
            <PanelLeft />
          </button>
          <i className="mp-divider portal-desktop" />
          <nav aria-label="Breadcrumb" className="portal-crumb">
            <span>{here?.section ?? 'Portal'}</span>
            <ChevronRight />
            <strong>{here?.label ?? ''}</strong>
          </nav>
          <div className="mp-utils">
            {!teacher && access === 'ok' && (!authEnabled || session?.demo || !session?.orgId) && <AiStatus />}
            <span className="portal-source">
              <MicrosoftMark className="size-3.5" />
              {authEnabled && !session?.demo ? 'Supabase Auth' : 'Simulated Microsoft 365'}
            </span>
            <button aria-label="Search" className="mp-icon portal-mobile" onClick={showSearch}>
              <Search />
            </button>
            <button
              className="mp-icon"
              aria-label={dark ? 'Light appearance' : 'Dark appearance'}
              title={dark ? 'Light appearance' : 'Dark appearance'}
              onClick={toggleTheme}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            {session && (teacher || access === 'ok' || teacherPage) && (
              <LearningTools
                key={session.email + path}
                role={teacherPage ? 'teacher' : 'admin'}
                home={path === '/teacher' || path === '/school'}
                canTour={!!session.demo}
              >
                <StaffChat teacher={teacherPage} org={session.orgId} />
              </LearningTools>
            )}
          </div>
        </header>
        <main id="main" className="portal-body">
          {body}
        </main>
      </div>
      {searching && <PanelSearch commands={commands} icon={<Search />} close={() => setSearching(false)} />}
    </div>
  );
}

export function PageHeader({
  title,
  sub,
  action,
}: {
  title: ReactNode;
  sub?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="staff-title mp-stage mb-6 flex flex-wrap items-center gap-4">
      <PanelScene />
      <div className="mp-headline min-w-0">
        <h1 className="display text-[2rem] sm:text-[2.75rem]">
          {typeof title === 'string' ? <span className="rise">{title}</span> : title}
        </h1>
        {sub && <p className="mt-3 text-[15px] text-[var(--text-muted)]">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** AI engine indicator: live models, rules (daily model budget used), or rules only. Polls /admin/ai-status. */
export function AiStatus({ detailed = false }: { detailed?: boolean }) {
  const [s, setS] = useState<any>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let on = true;
    const load = () =>
      api('/admin/ai-status')
        .then((x) => {
          if (on) {
            setS(x);
            setErr(false);
          }
        })
        .catch(() => on && setErr(true));
    void load();
    const t = setInterval(load, 30_000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, []);
  const g = s?.guard;
  const tone = err
    ? 'danger'
    : !s
      ? 'neutral'
      : s.mode === 'live'
        ? 'success'
        : s.mode === 'rules_only'
          ? 'neutral'
          : 'warning';
  const label = err
    ? 'API unreachable'
    : !s
      ? 'Checking AI…'
      : s.mode === 'live'
        ? 'AI models live'
        : s.mode === 'rules_budget'
          ? 'Rules (daily AI budget used)'
          : s.mode === 'degraded'
            ? 'AI degraded: rules fallback'
            : 'Cloud AI off · planner rules';
  const dot = {
    success: 'bg-[var(--success)]',
    warning: 'bg-[var(--warning)]',
    danger: 'bg-[var(--danger)]',
    neutral: 'bg-[var(--text-muted)]',
  }[tone];
  if (!detailed) {
    return (
      <span
        className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text-muted)]"
        data-testid="ai-status"
        title={
          g
            ? `${g.used}/${g.dailyLimit} model requests today · ${g.cache.hitsToday} replayed · ${g.fallbacksToday} rule fallbacks`
            : undefined
        }
      >
        <span className={cn('size-2 rounded-full', dot)} />
        {label}
      </span>
    );
  }
  return (
    <div className="card p-5 text-sm" data-testid="ai-status">
      <div className="flex items-center gap-2 font-medium">
        <span className={cn('size-2 rounded-full', dot)} />
        {label}
      </div>
      {g && (
        <div className="mt-1 text-[var(--text-muted)]">
          {g.used}/{g.dailyLimit} model requests today &middot; {g.cache.hitsToday} replayed &middot;{' '}
          {g.fallbacksToday} rule fallbacks
        </div>
      )}
      {s && (
        <div className="mt-2 space-y-1 text-[var(--text-muted)]">
          {s.models?.length > 0 && <div>Models: {s.models.join(' > ')}</div>}
          {g && (
            <div>
              Demo replay cache: {g.cache.entries} saved answers
              {g.lastError
                ? ` · last error ${new Date(g.lastError.at).toLocaleTimeString()}: ${g.lastError.message}`
                : ''}
            </div>
          )}
          <div>{s.note}</div>
        </div>
      )}
    </div>
  );
}
