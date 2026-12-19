'use client';

import { useEffect } from 'react';
import { PanelMark, PanelScene } from '@murshid/design/panels';
import { GraduationCap, Building2 } from 'lucide-react';
import { LiveSignIn } from '@/components/live-sign-in';
import { authEnabled } from '@/lib/auth';

export default function Login() {
  useEffect(() => {
    const role = new URLSearchParams(location.search).get('demo');
    if (role === 'teacher' || role === 'admin') location.replace('/demo?view=self&role=' + role);
  }, []);
  return (
    <main className="staff-sign-in grid min-h-dvh place-items-center bg-[var(--bg)] p-4">
      <section className="w-full max-w-[455px] rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-7">
        <a href="/" className="mp-stage staff-school-link flex items-center gap-2 text-[1.4rem] font-bold">
          <PanelScene />
          <PanelMark /> Murshid
        </a>
        {authEnabled ? <LiveSignIn /> : <h1 className="display">School workspace</h1>}
        <h2 className="mt-7 text-lg font-medium">Explore the school demo</h2>
        <p className="my-3 text-sm text-[var(--text-muted)]">
          Use the same class name in each role to connect assignments, hand-ins and school dates in this
          browser.
        </p>
        {(['teacher', 'admin'] as const).map((r) => (
          <a key={r} href={'/demo?view=self&role=' + r} className="mp-nav-item staff-role">
            {r === 'teacher' ? <GraduationCap /> : <Building2 />}
            {r === 'teacher' ? 'Teacher' : 'School admin'}
          </a>
        ))}
      </section>
    </main>
  );
}
