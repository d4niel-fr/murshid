'use client';

import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  BookOpenCheck,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  CirclePlus,
  Columns2,
  Compass,
  GraduationCap,
  House,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Sun,
  Users,
  UsersRound,
} from 'lucide-react';
import { Initials, PanelMark, PanelSearch, usePanelSearch, type PanelCommand } from '@murshid/design/panels';
import { useApp } from '@/components/providers/app-provider';
import { signOut } from '@/lib/auth';
import { useDesk } from './workspace-kit';

export type Scope = { course: string; target: string; picked: string };
export const defaultScope = { course: '', target: '', picked: '' };

export function WorkspaceNav({
  children,
  chat,
  toggleChat,
  guide,
  endTour,
  course,
  choose,
}: {
  children: ReactNode;
  chat: boolean;
  toggleChat: () => void;
  guide: () => void;
  endTour: () => void;
  course: string;
  choose: (id: string) => void;
}) {
  const { l, ar, view: v, tab, demo, go, open, ask, dialog } = useDesk();
  const { prefs, setPrefs } = useApp();
  const dark = prefs.theme === 'dark';
  const [compact, collapse] = useState(false);
  const { searching, setSearching, modifier } = usePanelSearch(!dialog && !chat);
  const student = v.role === 'student',
    admin = v.role === 'admin';
  const role = student ? l('Student', 'طالب') : admin ? l('Supervisor', 'مشرف') : l('Teacher', 'معلم');
  const area = student ? l('My space', 'مساحتي') : admin ? l('School', 'المدرسة') : l('Teaching', 'التدريس');
  const regularTabs = student
    ? [
        { id: 'home', label: l('Today', 'اليوم'), icon: House },
        { id: 'week', label: l('Week', 'الأسبوع'), icon: CalendarDays },
        { id: 'work', label: l('Work', 'المهام'), icon: ListChecks },
        { id: 'explore', label: l('Explore', 'استكشف'), icon: Compass },
        { id: 'settings', label: l('My rhythm', 'إعداداتي'), icon: Settings2 },
      ]
    : [
        { id: 'home', label: l('Overview', 'نظرة عامة'), icon: LayoutDashboard },
        { id: 'people', label: l('Students', 'الطلاب'), icon: Users },
        {
          id: 'tools',
          label: admin ? l('Classes', 'الصفوف') : l('Rooms', 'الغرف'),
          icon: admin ? BookOpen : Columns2,
        },
        { id: 'explore', label: l('Explore', 'استكشف'), icon: Compass },
      ];
  const tabs=[{id:'agent',label:l('Murshid','مرشد'),icon:Sparkles},...regularTabs];
  const actions: PanelCommand[] = [];
  const jump = (id: string) => {
    go(id);
    endTour();
  };
  const quick = (name: string) => {
    if (tab === 'explore') jump('home');
    open(name);
  };
  const classes = v.role === 'student' ? [] : v.courses;
  if (student) {
    actions.push(
      { id: 'own', label: l('Add task', 'إضافة مهمة'), icon: <CirclePlus />, run: () => quick('own') },
      { id: 'hold', label: l('Block time', 'حجز وقت'), icon: <CalendarPlus />, run: () => quick('hold') },
    );
  } else if (admin && demo) {
    actions.push({
      id: 'course',
      label: l('New class', 'صف جديد'),
      icon: <Plus />,
      run: () => open('course'),
    });
  } else if (!admin && classes.length) {
    actions.push({
      id: 'room',
      label: l('Create room', 'إنشاء غرفة'),
      icon: <UsersRound />,
      run: () => quick('room'),
    });
  }
  if (!student && (admin || classes.length))
    actions.push({
      id: 'publish',
      label: l('Share opportunity', 'مشاركة فرصة'),
      icon: <BookOpenCheck />,
      run: () => {
        jump('explore');
        open('publish');
      },
    });
  const school: PanelCommand[] = classes.map((c) => ({
    id: 'class-' + c.id,
    label: c.name,
    detail: l('Class', 'الصف'),
    icon: <BookOpen />,
    run: () => {
      choose(c.id);
      jump('home');
    },
  }));
  const account = () => (demo ? open('sandbox') : signOut().then(() => location.replace('/')));
  const accountTitle = demo ? l('Switch role', 'تبديل الدور') : l('Sign out', 'تسجيل الخروج');
  const homeLabel = l('Murshid home', 'صفحة مرشد الرئيسية');
  const help = l('Guide', 'الدليل');
  const askText = l('Ask Murshid', 'اسأل مرشد');
  const searchLabel = l('Search', 'بحث');
  const commands: PanelCommand[] = [
    ...tabs.map(({ id, label, icon: Icon }) => ({
      id,
      label,
      detail: area,
      icon: <Icon />,
      run: () => jump(id),
    })),
    ...actions,
    ...school,
    { id: 'ask', label: askText, icon: <Sparkles />, run: ask },
    { id: 'guide', label: help, icon: <CircleHelp />, run: guide },
    { id: 'site', label: homeLabel, icon: <House />, run: () => location.assign('/') },
    ...(demo ? [{ id: 'switch', label: accountTitle, icon: <ChevronsUpDown />, run: account }] : []),
  ];
  const search = () => {
    endTour();
    setSearching(true);
  };
  const flip = dark ? l('Light appearance', 'المظهر الفاتح') : l('Dark appearance', 'المظهر الداكن');
  const toggle = compact
    ? l('Show sidebar', 'عرض الشريط الجانبي')
    : l('Collapse sidebar', 'طي الشريط الجانبي');
  const current = tabs.find((t) => t.id === tab) ?? tabs[0];
  const avatar = v.actor.name && v.actor.name !== 'Me' ? v.actor.name : role;
  const demoText = demo
    ? l('Demo · This browser only', 'تجربة · هذا المتصفح فقط')
    : l('School account', 'حساب المدرسة');
  const accountLabel = [accountTitle, role, v.actor.name].filter(Boolean).join(' · ');
  const section = (label: string, items: PanelCommand[], selected?: string) =>
    items.length > 0 && (
      <div className="mp-nav-group" data-rows="">
        <div className="mp-nav-label">{label}</div>
        {items.map((c) => (
          <button
            className="mp-nav-item"
            key={c.id}
            data-row=""
            onClick={c.run}
            aria-label={c.label}
            title={c.label}
            data-selected={selected === c.id || undefined}
          >
            {c.icon}
            <span>{c.label}</span>
          </button>
        ))}
      </div>
    );
  return (
    <div className="mw-shell" data-compact={compact}>
      <aside className="mp-sidebar" aria-label={l('Workspace', 'مساحة العمل')}>
        <a href="/" className="mp-brand" aria-label="Murshid">
          <PanelMark />
          <span>Murshid</span>
          {demo && <small>{l('Demo', 'تجربة')}</small>}
        </a>
        <div className="mp-side-scroll">
          <button
            className="mp-nav-item mw-search-button"
            aria-label={searchLabel}
            title={searchLabel}
            aria-keyshortcuts="Meta+k Control+k"
            onClick={search}
          >
            <Search />
            <span>{searchLabel}</span>
            <kbd dir="ltr">{modifier} K</kbd>
          </button>
          <nav className="mp-nav-group mw-nav" data-rows="navigation" aria-label={area}>
            <div className="mp-nav-label">{area}</div>
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                className="mp-nav-item"
                data-row=""
                key={id}
                data-point={id === 'explore' ? 'explore' : undefined}
                aria-label={label}
                title={label}
                aria-current={tab === id ? 'page' : undefined}
                aria-pressed={tab === id}
                onClick={() => jump(id)}
              >
                <Icon />
                <span>{label}</span>
                {!student && id === 'people' && v.students.length > 0 && <small>{v.students.length}</small>}
              </button>
            ))}
          </nav>
          {section(l('Quick actions', 'إجراءات سريعة'), actions)}
          {section(
            l('Linked classes', 'الصفوف المرتبطة'),
            school,
            tab === 'home' ? 'class-' + (course || classes[0]?.id) : undefined,
          )}
        </div>
        <div className="mw-account">
          <button
            className="mp-user"
            data-point="switch"
            title={accountLabel}
            aria-label={accountLabel}
            onClick={account}
          >
            <Initials name={avatar} />
            <span>
              <strong>{avatar}</strong>
              <small>
                {avatar === role
                  ? demoText
                  : role + ' · ' + (demo ? l('Local demo', 'تجربة محلية') : demoText)}
              </small>
            </span>
            {demo ? <ChevronsUpDown /> : <LogOut />}
          </button>
        </div>
      </aside>
      <div className="mp-frame">
        <header className="toolbar mp-bar">
          <button
            className="mp-icon mw-desktop"
            title={toggle}
            aria-label={toggle}
            aria-expanded={!compact}
            onClick={() => collapse(!compact)}
          >
            <PanelLeft />
          </button>
          <i className="mp-divider mw-desktop" />
          <span className="mw-desktop">{area}</span>
          <ChevronRight className="mw-desktop" />
          <button
            className="mp-icon mw-mobile mw-switch"
            data-point="switch"
            onClick={account}
            aria-label={accountLabel}
            title={accountLabel}
          >
            <PanelMark size={25} />
            {demo ? <ChevronsUpDown /> : <LogOut />}
          </button>
          <strong>{current.label}</strong>
          <div className="mp-utils">
            <button className="mp-icon mw-mobile" aria-label={searchLabel} onClick={search}>
              <Search />
            </button>
            <button
              className="mp-icon mw-language"
              title={ar ? 'English' : 'العربية'}
              onClick={() => setPrefs({ locale: ar ? 'en' : 'ar' })}
            >
              {ar ? 'EN' : 'ع'}
            </button>
            <button
              className="mp-icon"
              aria-label={flip}
              title={flip}
              onClick={() => setPrefs({ theme: dark ? 'light' : 'dark' })}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button className="mp-icon mw-tour-open" aria-label={help} title={help} aria-haspopup="dialog" onClick={guide}>
              <BookOpen /> <span>{help}</span>
            </button>
            <i className="mp-divider" />
            <button
              className="ask"
              aria-label={askText}
              title={askText}
              aria-expanded={chat}
              onClick={toggleChat}
            >
              <span className="mp-bot" aria-hidden="true" />
              <span>{askText}</span>
            </button>
          </div>
        </header>
        {demo && (
          <div className="mw-mobile mw-demo">
            <GraduationCap />
            {role} · {demoText}
          </div>
        )}
        {children}
      </div>
      {searching && (
        <PanelSearch commands={commands} close={() => setSearching(false)} icon={<Search />} ar={ar} />
      )}
    </div>
  );
}
