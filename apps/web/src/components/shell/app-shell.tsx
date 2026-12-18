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
import { MyMascot } from '@/components/mascot/my-mascot';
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
      <div data-collapsed={prefs.sidebar === 'collapsed' ? 'true' : 'false'} data-overlay={overlay ? 'true' : 'false'} className="learning-app min-h-dvh bg-background">
        <Suspense fallback={null}>
          <Sidebar overlayOpen={overlay} setOverlayOpen={setOverlay} />
        </Suspense>
        {overlay && <button aria-label="Close menu" onClick={() => setOverlay(false)} className="fixed inset-0 z-[35] hidden bg-[rgb(18_17_14/0.25)] backdrop-blur-[2px] lg:block xl:hidden" />}
        <div className="shell-main flex min-h-dvh flex-col">
          <TopBar onMenu={() => setDrawer(true)} onSearch={() => setPalette(true)} onShortcuts={() => setHelp(true)} />
          <DemoBar />
          <ParentBar />
          <main id="main" tabIndex={-1} className="flex-1 pb-[var(--tabbar-h)] outline-none"><div key={path} className="page-enter">{children}</div></main>
        </div>
      </div>
      <D.Root open={drawer} onOpenChange={setDrawer}>
        <DialogContent side="start" title={<span className="flex items-center gap-2.5 text-[0.9375rem] font-medium uppercase tracking-[0.2em]"><MyMascot size={32} track={false} grounded={false} />{t('app.name')}</span>} className="learn-side flex flex-col">
          <Suspense fallback={null}>
            <NavList labels="always" layoutId="drawer-active" onNavigate={() => setDrawer(false)} />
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
