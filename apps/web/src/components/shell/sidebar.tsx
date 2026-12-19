'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { Fragment } from 'react';
import { useApp } from '@/components/providers/app-provider';
import { Tip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@/lib/use-media-query';
import { NAV_ICONS } from './icons';
import { PanelMark, moveInList } from '@murshid/design/panels';
import { appNav, isActive, navSection, SECTION_LABEL, type AppNavItem, type NavSection } from './nav';

function useActive() {
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = params.get('tab');
  return (item: AppNavItem) => {
    const [path, query] = item.href.split('?');
    if (!isActive(pathname, path!)) return false;
    const want = query ? new URLSearchParams(query).get('tab') : null;
    return want ? tab === want : tab !== 'applications' || path !== '/app/opportunities';
  };
}

const ORDER: NavSection[] = ['main', 'learn', 'grow'];

/** Nav list shared by the desktop sidebar and the tablet drawer. `labels` = 'always' | 'responsive'. */
export function NavList({ labels, onNavigate, tooltips = false }: { labels: 'always' | 'responsive'; onNavigate?: () => void; tooltips?: boolean }) {
  const { band, locale } = useApp();
  const items = appNav(band, locale);
  const active = useActive();
  const settings = items.filter((i) => i.key === 'settings');
  const main = items.filter((i) => i.key !== 'settings');
  const groups = ORDER.map((sec) => ({ sec, items: main.filter((i) => navSection(i.key) === sec) })).filter((g) => g.items.length);
  const responsive = labels === 'responsive';

  const render = (item: AppNavItem) => {
    const Icon = NAV_ICONS[item.icon] ?? NAV_ICONS.House!;
    const on = active(item);
    const link = (
      <Link
        href={item.href} data-row="" aria-label={item.label} title={item.label}
        onClick={onNavigate}
        aria-current={on ? 'page' : undefined}
        className="mp-nav-item relative"
      >
        <Icon strokeWidth={1.75} />
        <span className={cn('relative z-10 truncate', responsive && 'nav-label')}>{item.label}</span>
      </Link>
    );
    return (
      <li key={item.key}>
        {tooltips ? <Tip label={item.label} side={locale === 'ar' ? 'left' : 'right'}><span className="block">{link}</span></Tip> : link}
      </li>
    );
  };

  return (
    <nav className="mp-side-scroll student-nav" data-rows="" onKeyDown={moveInList} aria-label={locale==='ar'?'الرئيسية':'Main'}>
      {groups.map(({ sec, items: list }, gi) => {
        const label = SECTION_LABEL[sec];
        return (
          <Fragment key={sec}>
            {gi > 0 && (
              <>
                {label && <p className={cn('mp-nav-label', responsive && 'nav-section')}>{label[locale]}</p>}
                {responsive && <div className="nav-divider" aria-hidden />}
              </>
            )}
            <ul>{list.map(render)}</ul>
          </Fragment>
        );
      })}
      <ul className="mt-auto pt-4">{settings.map(render)}</ul>
    </nav>
  );
}

/**
 * Desktop/iPad-landscape sidebar: a navy card inset from the page edge. Pure CSS breakpoints decide the default (no hydration flash):
 *  ≥1280 expanded unless collapsed by the user · 1024–1279 icon rail that can expand as an overlay · <1024 hidden (drawer).
 */
export function Sidebar({ onSearch, overlayOpen, setOverlayOpen }: {onSearch:()=>void; overlayOpen: boolean; setOverlayOpen: (v: boolean) => void }) {
  const { prefs, setPrefs, t, world, locale } = useApp();
  const s = world.dashboard.student;
  const studentName=(!s.firstName || s.firstName==='there') ? (locale==='ar'?'طالب':'Student') :
    locale==='ar'?s.nameAr:[s.firstName,s.lastName].filter(Boolean).join(' ');
  const toggle = () => {
    if (window.matchMedia('(min-width: 1280px)').matches) setPrefs({ sidebar: prefs.sidebar === 'collapsed' ? 'expanded' : 'collapsed' });
    else setOverlayOpen(!overlayOpen);
  };
  const wide = useMediaQuery('(min-width: 1280px)');
  const rail = !overlayOpen && !(wide && prefs.sidebar !== 'collapsed');
  const collapsedLabel = rail ? t('nav.expand') : t('nav.collapse');
  return (
    <aside className="sidebar mp-sidebar fixed inset-y-0 start-0 z-40 hidden flex-col px-3 pb-3 pt-5 transition-[width,box-shadow] duration-200 ease-[cubic-bezier(.22,1,.36,1)] lg:flex">
      <Link className="mp-brand" href="/app" aria-label={t('app.name')}>
        <PanelMark />
        <span className="nav-label">{t('app.name')}</span>
      </Link>
      <button className="mp-nav-item app-search" aria-label={t('top.search')} title={t('top.search')} onClick={onSearch}>
        <Search/><span className="nav-label">{locale==='ar'?'بحث':'Search'}</span><kbd dir="ltr" className="nav-label">⌘ K</kbd>
      </button>
      <NavList labels="responsive" tooltips={rail} onNavigate={() => setOverlayOpen(false)} />
      <div className="student-account flex items-center gap-2.5 border-t border-border px-1 pt-3">
        <span className="nav-avatar size-9 shrink-0 items-center justify-center rounded-full bg-[var(--spark)] text-[0.75rem] font-medium text-[#12110e]">{studentName[0]}{s.lastName?.[0]}</span>
        <div className="nav-label min-w-0 flex-1 leading-tight">
          <p className="truncate text-[0.8125rem] font-medium">{studentName}</p>
          <p className="truncate text-xs text-muted-foreground">{s.classLabel}</p>
        </div>
        <button onClick={toggle} aria-label={collapsedLabel} className="nav-toggle mp-icon mx-auto">
          <PanelLeftClose className="nav-label-icon size-4 rtl:-scale-x-100" />
          <PanelLeftOpen className="nav-rail-icon size-4 rtl:-scale-x-100" />
        </button>
      </div>
    </aside>
  );
}
