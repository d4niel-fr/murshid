'use client';

import { useEffect } from 'react';
import { Clay, Compass } from '@murshid/design/learning';
import { LiveSignIn } from '@/components/live-sign-in';
import { authEnabled } from '@/lib/auth';

export default function Login() {
  useEffect(() => {
    const role = new URLSearchParams(location.search).get('demo');
    if (role === 'teacher' || role === 'admin') location.replace('/demo?view=self&role=' + role);
  }, []);
  return (
    <main className="learning-app grid min-h-dvh place-items-center bg-[var(--bg)] p-4">
      <section className="w-full max-w-[455px] rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-7">
        <a href="/" className="mb-8 flex items-center gap-3 text-xl font-semibold">
          <Compass /> Murshid
        </a>
        {authEnabled ? <LiveSignIn /> : <h1 className="display">School workspace</h1>}
        <h2 className="mt-7 text-lg font-medium">Explore the school demo</h2>
        <p className="my-3 text-sm text-[var(--text-muted)]">
          Use the same class name in each role to connect assignments, hand-ins and school dates in this
          browser.
        </p>
        {(['teacher', 'admin'] as const).map((r) => (
          <a
            key={r}
            href={'/demo?view=self&role=' + r}
            className="mt-2 flex items-center gap-3 rounded-2xl bg-[#e3ddff] p-3 font-medium text-[#192034]"
          >
            <Clay size={46} name={r === 'teacher' ? 'dates' : 'balance'} />
            {r === 'teacher' ? 'Teacher' : 'School admin'}
          </a>
        ))}
      </section>
    </main>
  );
}
