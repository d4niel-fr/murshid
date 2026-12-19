'use client';

import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Dialog as D } from 'radix-ui';
import { ParentBar } from '@/components/account/parent-bar';
import { DemoBar } from '@/components/account/demo-bar';
import { BackToTop } from '@/components/shared/page-aids';
import { useApp } from '@/components/providers/app-provider';
import { DialogContent } from '@/components/ui/dialog';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PanelMark,moveInList } from '@murshid/design/panels';
import { ShortcutsDialog, useShortcuts } from './shortcuts';
import { NavList, Sidebar } from './sidebar';
import { SmartSearch } from './smart-search';
import { TabBar } from './tab-bar';
import { TopBar } from './topbar';

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { prefs, setPrefs, t } = useApp();
  const [overlay, setOverlay] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);

  const [help, setHelp] = useState(false);
  const toggleSidebar = useCallback(() => {
    if (window.matchMedia('(min-width: 1280px)').matches) setPrefs({ sidebar: prefs.sidebar === 'collapsed' ? 'expanded' : 'collapsed' });
    else setOverlay((v) => !v);
  }, [prefs.sidebar, setPrefs]);
  // resizing past a breakpoint closes what no longer belongs: the phone drawer from 1024px, the rail overlay from 1280px
  useEffect(() => {
    const lg = window.matchMedia('(min-width: 1024px)'); const xl = window.matchMedia('(min-width: 1280px)');
    const sync = () => { if (lg.matches) setDrawer(false); if (xl.matches || !lg.matches) setOverlay(false); };
    lg.addEventListener('change', sync); xl.addEventListener('change', sync);
    return () => { lg.removeEventListener('change', sync); xl.removeEventListener('change', sync); };
  }, []);
  useEffect(() => {
    if (!overlay) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOverlay(false); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [overlay]);
  useShortcuts({ onSearch: useCallback(() => setPalette((v) => !v), []), onHelp: useCallback(() => setHelp(true), []), onSidebar: toggleSidebar });

  return (
    <TooltipProvider>
      <div data-collapsed={prefs.sidebar === 'collapsed' ? 'true' : 'false'} data-overlay={overlay ? 'true' : 'false'} className="mp mp-tools mp-student min-h-dvh" data-desk="student" onKeyDown={moveInList}>
        <Suspense fallback={null}>
          <Sidebar onSearch={()=>setPalette(true)} overlayOpen={overlay} setOverlayOpen={setOverlay} />
        </Suspense>
        {overlay && <button aria-label="Close menu" onClick={() => setOverlay(false)} className="fixed inset-0 z-[35] hidden bg-[rgb(18_17_14/0.25)] backdrop-blur-[2px] lg:block xl:hidden" />}
        <div className="shell-main flex min-h-dvh flex-col">

          <TopBar onSidebar={toggleSidebar} onMenu={() => setDrawer(true)} onSearch={() => setPalette(true)} onShortcuts={() => setHelp(true)} />
          <DemoBar />
          <ParentBar />
          <main id="main" tabIndex={-1} className="flex-1 pb-[var(--tabbar-h)] outline-none"><div key={path} className="page-enter">{children}</div></main>
        </div>
      </div>
      <D.Root open={drawer} onOpenChange={setDrawer}>
        <DialogContent side="start" title={<span className="mp-brand"><PanelMark/>{t('app.name')}</span>} className="mp mp-tools student-drawer flex flex-col">
          <Suspense fallback={null}>
            <NavList labels="always" onNavigate={() => setDrawer(false)} />
          </Suspense>
        </DialogContent>
      </D.Root>
      <SmartSearch open={palette} onOpenChange={setPalette} />
      <ShortcutsDialog open={help} onOpenChange={setHelp} />
      <TabBar onMore={() => setDrawer(true)} />
      <BackToTop />
    </TooltipProvider>
  );
}
