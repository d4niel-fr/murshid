'use client';

import { FlaskConical } from 'lucide-react';
import { useApp } from '@/components/providers/app-provider';
import { authEnabled } from '@/lib/auth';
import { exitDemo } from '@/lib/demo';

/** With sign-in on: says this is the judge demo (fictional data) and offers a way out to a real account. */
export function DemoBar() {
  const { prefs, tx } = useApp();
  if (!authEnabled || !prefs.persona) return null;
  return (
    <div className="no-print border-b border-border bg-[color-mix(in_oklab,var(--brand)_7%,var(--bg))] px-4 py-2 text-sm md:px-8">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-x-3 gap-y-1.5">
        <FlaskConical className="size-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">{tx('Demo with example data: Ahamed is a fictional student. Nothing here is a real account.', 'عرض ببيانات تجريبية: أحمد طالب وهمي. لا شيء هنا حساب حقيقي.')}</span>
        <a href="/judges" className="inline-flex h-9 items-center rounded-full bg-[var(--bg)] px-3 text-xs font-medium">{tx('What to try', 'ماذا تجرّب')}</a>
        <button type="button" onClick={() => exitDemo()} className="inline-flex h-9 items-center rounded-full bg-[var(--bg)] px-3 text-xs font-medium">{tx('Leave the demo', 'اخرج من العرض')}</button>
      </div>
    </div>
  );
}
