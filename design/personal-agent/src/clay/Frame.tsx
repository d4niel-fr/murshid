import { useEffect, useRef, useState } from 'react';
import { Mascot, type MascotVariant, type MascotMood } from './Mascot';
import { now, dayLabel } from '@/components/judges/week';
import { formatDay } from '../plan';
import type { Role } from '../Presence';
import { ClayButton } from './controls';
import { ClayIcon, type ClayIconName } from './icons';
import {
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  Menu,
  Moon,
  Sun,
  CalendarDays,
  Search,
  MessageCircle,
  ChartColumn,
  Clock3,
  PenLine,
  Play,
} from './glyphs';
import { placeLabel, destinations, type Locale, type SidebarProps, type Place } from './places';
import { Sidebar } from './navigation';
import type { Turn } from './ConversationModel';

export function MobileMenu({ onClose, ...props }: SidebarProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={props.ar ? 'القائمة' : 'Menu'}
      className="drawer-menu"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
    >
      <Sidebar {...props} mobile onClose={onClose} />
    </dialog>
  );
}

type HeaderProps = Locale & {
  role: Role;
  light: boolean;
  active: Place;
  online: boolean;
  busy: boolean;
  fresh: boolean;
  shelf: boolean;
  mood: MascotMood;
  variant: MascotVariant;
  lang: () => void;
  toggle: () => void;
  menu: () => void;
  showDay: boolean;
  toggleDay: () => void;
  tour: () => void;
  open: (place: Place) => void;
  back: () => void;
};
export function Header({
  l,
  ar,
  online,
  busy,
  variant,
  mood,
  fresh,
  shelf,
  role,
  active,
  light,
  toggle,
  lang,
  menu,
  showDay,
  toggleDay,
  tour,
  open,
  back,
}: HeaderProps) {
  const chat = active === 'chat';
  const theme = light ? l('Dark mode', 'الوضع الداكن') : l('Light mode', 'الوضع الفاتح');
  const schedule = showDay ? l('Hide schedule', 'إخفاء الجدول') : l('Show schedule', 'إظهار الجدول');
  const roleName =
    role === 'student'
      ? l('Student', 'طالب')
      : role === 'teacher'
        ? l('Teacher', 'معلمة')
        : l('Admin', 'مشرفة');
  return (
    <header className="desk-bar">
      <button className="bare-icon drawer-trigger" aria-label={l('Open menu', 'افتح القائمة')} onClick={menu}>
        <Menu size={23} />
      </button>
      {!chat ? (
        <button
          className="bare-icon return"
          aria-label={l('Back to Murshid', 'العودة إلى مرشد')}
          onClick={back}
        >
          <ArrowLeft size={21} className="next" />
        </button>
      ) : null}
      {(chat || active === 'insights') && !shelf && (
        <button
          className="bare-icon shelf-opener"
          title={l('Chats and charts', 'المحادثات والرسوم')}
          aria-label={l('Open history', 'فتح السجل')}
          onClick={() => open('history')}
        >
          <Clock3 size={19} />
        </button>
      )}
      <div className="desk-title">
        {chat && !fresh ? (
          <>
            <div className="station">
              <div className="face-stand">
                <Mascot variant={variant} mood={mood} size={48} />
              </div>
            </div>
            <div className="station-text" data-busy={busy}>
              <strong>{l('Murshid', 'مرشد')}</strong>
              <span>{busy ? l('Working', 'يعمل الآن') : online ? '' : l('Offline', 'محلي')}</span>
            </div>
          </>
        ) : (
          <>
            <strong>{chat ? l('New chat', 'محادثة جديدة') : placeLabel(active, ar)}</strong>
            <span className="desk-date">{dayLabel(now.day, ar) + ', ' + formatDay(now.day, ar)}</span>
          </>
        )}
      </div>
      <div className="desk-utilities">
        {chat && !fresh && (
          <button
            className="bare-icon write-quick"
            title={placeLabel('new', ar)}
            aria-label={placeLabel('new', ar)}
            onClick={() => open('new')}
            disabled={busy}
          >
            <PenLine size={19} />
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          className="bare-link desk-tour"
          title={l('Guided tour', 'جولة إرشادية')}
          aria-label={l('Guided tour', 'جولة إرشادية')}
          onClick={tour}
        >
          <Play size={16} />
          <span>{l('Guide', 'الدليل')}</span>
        </button>
        <button
          className="role-pill"
          title={l('Switch role', 'تغيير الدور')}
          onClick={() => open('settings')}
        >
          <span className="role-dot" aria-hidden data-role={role} />
          <span>{roleName}</span>
          <ChevronDown size={15} />
        </button>
        <button
          className="bare-icon language"
          onClick={lang}
          title={ar ? 'English' : 'العربية'}
          aria-label={ar ? 'English' : 'العربية'}
          lang={ar ? 'en' : 'ar'}
        >
          {ar ? 'EN' : 'ع'}
        </button>
        <button className="bare-icon appearance" onClick={toggle} title={theme} aria-label={theme}>
          {light ? <Moon size={20} /> : <Sun size={21} />}
        </button>
        {role === 'student' && chat && (
          <button
            className="bare-icon margin-trigger"
            onClick={toggleDay}
            title={schedule}
            aria-label={schedule}
            aria-pressed={showDay}
          >
            <CalendarDays size={20} />
          </button>
        )}
      </div>
    </header>
  );
}

const icons: Partial<Record<Place, ClayIconName>> = {
  chat: 'chat',
  today: 'today',
  week: 'calendar',
  assignments: 'tasks',
  insights: 'insights',
  create: 'create',
  files: 'files',
  school: 'school',
  team: 'team',
  college: 'college',
  opportunities: 'opportunities',
  routine: 'routine',
  sharing: 'privacy',
  connectors: 'connectors',
  classes: 'school',
  teacher: 'teams',
  access: 'connectors',
  support: 'checkins',
  settings: 'settings',
  guide: 'help',
  cv: 'profile',
  'week-file': 'tasks',
};
const normalize = (str: string) =>
  str
    .toLowerCase()
    .replace(/[\u064b-\u065f]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .trim();
type FindProps = Locale & {
  role: Role;
  go: (place: Place) => void;
  turns: Turn[];
  locate: (n: number) => void;
};
export function Find({ ar, l, role, go, turns, locate }: FindProps) {
  const [input, set] = useState('');
  const term = normalize(input);
  const candidates: Place[] = [
    ...destinations(role).filter((x) => x !== 'reset'),
    ...(role === 'student' ? (['cv', 'week-file'] as const) : []),
  ];
  const items = candidates.filter((k) =>
    normalize(
      placeLabel(k, true) +
        ' ' +
        placeLabel(k, false) +
        (k === 'chat'
          ? ' chat محادثة'
          : k === 'insights'
            ? ' graph charts analytics مخطط رسم بياني'
            : k === 'week'
              ? ' schedule week أسبوع جدول'
              : ''),
    ).includes(term),
  );
  const lines = term
    ? turns
        .map((x, i) => ({
          i,
          hit: [x.question, x.heading, ...x.messages].find((str) => str && normalize(str).includes(term)),
        }))
        .filter((x) => x.hit && !turns[x.i].blocked)
    : [];
  return (
    <div className="finder">
      <label>
        <Search size={20} />
        <input
          type="search"
          autoFocus
          value={input}
          onChange={(e) => set(e.target.value)}
          placeholder={l('Search places and this chat', 'ابحث في الصفحات والمحادثة')}
          aria-label={l('Search places and this chat', 'ابحث في الصفحات والمحادثة')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              if (items[0]) go(items[0]);
              else if (lines[0]) locate(lines[0].i);
            }
          }}
        />
      </label>
      <div className="find-list">
        {items.map((k) => (
          <button key={k} onClick={() => go(k)}>
            {icons[k] && <ClayIcon name={icons[k]} size={27} />}
            <span>{placeLabel(k, ar)}</span>
            <ChevronRight size={15} className="next" />
          </button>
        ))}
        {lines.map(({ i, hit }) => (
          <button key={'t' + i} onClick={() => locate(i)}>
            <MessageCircle size={21} />
            <span dir="auto">{hit}</span>
          </button>
        ))}
        {!items.length && !lines.length && <p>{l('No matches in this view.', 'لا توجد نتائج.')}</p>}
      </div>
    </div>
  );
}
export function ChartShortcut({ ar, l, action }: { action: () => void } & Locale) {
  return (
    <ClayButton tone="quiet" compact onClick={action} icon={<ChartColumn size={17} />}>
      {ar ? 'حلّل أسبوعي' : l('Show my free time', 'وقتي المتاح')}
    </ClayButton>
  );
}
