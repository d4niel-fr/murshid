'use client';

import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import { ChevronDown, ChevronsUpDown, Layers, PanelLeft, RotateCcw, Search, X } from '../glyphs';
import { ClayIcon, type ClayIconName } from '../icons';
import { destinations, placeLabel, type Place, type SidebarProps } from '../places';
import './sidebar.css';

const objects = {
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
  support: 'checkins',
  access: 'connectors',
} satisfies Partial<Record<Place, ClayIconName>>;

type Item = keyof typeof objects;
const workspace = new Set<Place>(['create', 'files', 'school', 'team']);
const personal = new Set<Place>(['college', 'opportunities', 'routine', 'sharing', 'connectors']);

const profiles = {
  student: [
    ['Sam', 'Student'],
    ['سام', 'طالب'],
  ],
  teacher: [
    ['Ms Ali', 'Teacher'],
    ['أستاذة علي', 'معلمة'],
  ],
  admin: [
    ['Ms Khan', 'Admin'],
    ['أستاذة خان', 'مشرفة'],
  ],
};

export function Sidebar({
  ar,
  role,
  active,
  compact,
  onCompact,
  navigate,
  openCount,
  mobile = false,
  onClose,
}: SidebarProps) {
  const rail = compact && !mobile;
  const items = destinations(role).filter((place): place is Item => place in objects);
  const [name, position] = profiles[role][ar ? 1 : 0];
  const profileLabel = [name, position, placeLabel('settings', ar)].join(ar ? '، ' : ', ');
  const toggleLabel = mobile
    ? ar
      ? 'إغلاق القائمة'
      : 'Close menu'
    : rail
      ? ar
        ? 'توسيع القائمة'
        : 'Expand sidebar'
      : ar
        ? 'طي القائمة'
        : 'Collapse sidebar';
  const personalId = useId();
  const group = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(personal.has(active));
  const [tip, setTip] = useState<{ text: string; top: number }>();

  useEffect(() => {
    if (personal.has(active)) setExpanded(true);
  }, [active]);

  // Reveal the new links without scrolling the chat behind a drawer.
  useEffect(() => {
    const element = group.current;
    const list = element?.parentElement;
    if (!expanded || !element || !list) return;
    const box = element.getBoundingClientRect();
    const viewport = list.getBoundingClientRect();
    const delta = Math.min(box.bottom - viewport.bottom, box.top - viewport.top);
    if (delta > 0) list.scrollTop += delta;
  }, [expanded]);

  function hint(event: FocusEvent<HTMLElement> | PointerEvent<HTMLElement>) {
    if ('pointerType' in event && event.pointerType === 'touch') return;
    const button = (event.target as Element).closest('button');
    const text = button?.getAttribute('aria-label');
    if (!button || !text) return;
    const box = button.getBoundingClientRect();
    setTip({ text, top: box.top + box.height / 2 - event.currentTarget.getBoundingClientRect().top });
  }
  const hideHint = () => setTip(undefined);

  function link(place: Place) {
    return {
      type: 'button' as const,
      'data-place': place,
      'aria-current': active === place ? ('page' as const) : undefined,
      'aria-label': placeLabel(place, ar),
      onClick: () => navigate(place),
    };
  }

  function item(place: Item) {
    const label = place === 'chat' ? (ar ? 'المحادثة' : 'Chat') : placeLabel(place, ar);
    const count =
      place === 'assignments' && openCount > 0 ? openCount.toLocaleString(ar ? 'ar-EG' : 'en') : null;
    return (
      <button
        key={place}
        {...link(place)}
        className="clay-nav__row"
        aria-label={label}
        aria-description={count ? (ar ? 'عدد المهام المفتوحة ' + count : count + ' open') : undefined}
      >
        <ClayIcon name={objects[place]} size={28} />
        {!rail && <span>{label}</span>}
        {count && (
          <span aria-hidden="true" className="clay-nav__count">
            {count}
          </span>
        )}
      </button>
    );
  }

  const toggle = (
    <button
      key="panel"
      type="button"
      className="clay-nav__tool"
      aria-label={toggleLabel}
      title={rail ? undefined : toggleLabel}
      aria-expanded={mobile ? undefined : !rail}
      onClick={mobile ? onClose : onCompact}
    >
      {mobile ? <X size={22} /> : <PanelLeft size={22} />}
    </button>
  );
  const search = (
    <button
      key="search"
      {...link('search')}
      className="clay-nav__tool"
      title={rail ? undefined : placeLabel('search', ar)}
    >
      <Search size={22} />
    </button>
  );

  return (
    <nav
      className="clay-nav"
      dir={ar ? 'rtl' : 'ltr'}
      lang={ar ? 'ar' : 'en'}
      data-mode={mobile ? 'drawer' : rail ? 'rail' : 'full'}
      aria-label={ar ? 'القائمة الرئيسية' : 'Main menu'}
      onPointerOver={rail ? hint : undefined}
      onPointerOut={hideHint}
      onFocus={rail ? hint : undefined}
      onBlur={hideHint}
      onClick={hideHint}
      onKeyDown={(event) => {
        if (event.key === 'Escape') hideHint();
      }}
    >
      <div className="clay-nav__top">
        {!rail && <span className="clay-nav__wordmark">{placeLabel('chat', ar)}</span>}
        {rail ? [toggle, search] : [search, toggle]}
      </div>
      <div className="clay-nav__list" onScroll={hideHint}>
        {items.filter((place) => !workspace.has(place) && !personal.has(place)).map(item)}
        {role === 'student' && (
          <>
            <div className="clay-nav__heading">{!rail && (ar ? 'مساحة العمل' : 'Workspace')}</div>
            {items.filter((place) => workspace.has(place)).map(item)}
            <div className="clay-nav__group" ref={group}>
              <button
                className="clay-nav__row"
                type="button"
                aria-controls={personalId}
                aria-label={ar ? 'شخصي' : 'Personal'}
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                <span className="clay-nav__layers">
                  <Layers size={24} />
                </span>
                {!rail && <span>{ar ? 'شخصي' : 'Personal'}</span>}
                <span className="clay-nav__chevron">
                  <ChevronDown size={rail ? 12 : 16} />
                </span>
              </button>
              <div id={personalId} className="clay-nav__nested" hidden={!expanded}>
                {items.filter((place) => personal.has(place)).map(item)}
              </div>
            </div>
          </>
        )}
        <div className="clay-nav__utilities">
          <button {...link('guide')}>
            <ClayIcon name="help" size={24} />
            {!rail && placeLabel('guide', ar)}
          </button>
          <button {...link('reset')}>
            <RotateCcw size={rail ? 22 : 18} />
            {!rail && placeLabel('reset', ar)}
          </button>
        </div>
      </div>
      <div className="clay-nav__foot">
        <button
          {...link('settings')}
          className="clay-nav__profile"
          aria-label={profileLabel}
          aria-description={ar ? 'تغيير الدور واللغة والمظهر' : 'Change role, language and appearance'}
          title={rail ? undefined : placeLabel('profile', ar)}
        >
          <ClayIcon name="profile" size={34} />
          {!rail && (
            <>
              <span className="clay-nav__identity">
                {name}
                <small>{position}</small>
              </span>
              <ChevronsUpDown size={18} />
            </>
          )}
        </button>
      </div>
      {rail && tip && (
        <span aria-hidden="true" className="clay-nav__hint" style={{ top: tip.top }}>
          {tip.text}
        </span>
      )}
    </nav>
  );
}
