'use client';

import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/providers/app-provider';

const KEY = 'murshid:cookie-consent';

/** A simple, honest banner: Murshid only uses essential storage (your settings and demo data). No ads, no trackers. */
export function CookieBanner() {
  const { tx } = useApp();
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { if (!localStorage.getItem(KEY)) { const t = setTimeout(() => setShow(true), 900); return () => clearTimeout(t); } } catch { /* storage blocked: say nothing */ }
  }, []);
  const accept = () => { try { localStorage.setItem(KEY, JSON.stringify({ essential: true, at: Date.now() })); } catch { /* ignore */ } setShow(false); };
  return (
    <AnimatePresence>
      {show && (
        <motion.div role="region" aria-label={tx('Cookies', 'ملفات تعريف الارتباط')} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
          className="cookie-banner no-print fixed bottom-[calc(0.75rem+var(--tabbar-h))] start-3 z-[70] flex w-[min(calc(100vw-1.5rem),25rem)] items-center gap-3 rounded-[20px] bg-popover p-3 ps-4 shadow-lift sm:start-4 sm:block sm:rounded-[24px] sm:p-5">
          <p className="hidden text-[0.9375rem] font-medium sm:block">{tx('Just the essentials', 'الضروري فقط')}</p>
          <p className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-muted-foreground sm:hidden">{tx('Only essential storage. No ads, no trackers.', 'تخزين ضروري فقط. لا إعلانات ولا تتبّع.')} <Link href="/privacy#cookies" className="underline underline-offset-2">{tx('Details', 'التفاصيل')}</Link></p>
          <p className="mt-1.5 hidden text-[0.8125rem] leading-relaxed text-muted-foreground sm:block">
            {tx('Murshid stores your settings and demo progress on this device so the app remembers you. No ads and no tracking cookies.', 'يحفظ مرشد إعداداتك وتقدّمك التجريبي على هذا الجهاز ليتذكّرك التطبيق. لا إعلانات ولا ملفات تتبّع.')}
          </p>
          <div className="flex shrink-0 items-center gap-2 sm:mt-4">
            <button type="button" onClick={accept} className="h-9 rounded-full bg-[var(--deep)] px-4 text-[0.8125rem] font-medium text-white hover:bg-black">{tx('Got it', 'حسناً')}</button>
            <Link href="/privacy#cookies" className="hidden h-9 rounded-full sm:inline-block px-3 py-2 text-[0.8125rem] text-muted-foreground underline-offset-4 hover:underline">{tx('How we use storage', 'كيف نستخدم التخزين')}</Link>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
