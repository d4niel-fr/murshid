import { authEnabled, JUDGE_DEMO_KEY } from '@/lib/auth';
import { DEFAULT_PREFS, PREFS_COOKIE, serializePrefs } from '@/lib/prefs';

/** Where the teacher and school portal lives (the admin app). */
export const ADMIN_URL = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_MURSHID_ADMIN_URL) || '/admin';
export const TEACHER_DEMO_URL = `${ADMIN_URL}/login?demo=teacher`;
export const ADMIN_DEMO_URL = `${ADMIN_URL}/login?demo=admin`;

/** Sign in as the flagship student persona: band Grade 11-12, persona demo-ideal, workings shown. */
export function openStudent(to = '/app') {
  const prefs = { ...DEFAULT_PREFS, locale: document.documentElement.lang === 'ar' ? 'ar' as const : 'en' as const, band: 'g11-12' as const, sidebar: 'expanded' as const, persona: 'demo-ideal', showWorkings: true };
  document.cookie = `${PREFS_COOKIE}=${serializePrefs(prefs)}; path=/; max-age=31536000; samesite=lax`;
  // with sign-in on, this opens the judge demo (no account) instead of asking to sign in
  if (authEnabled) try { localStorage.setItem(JUDGE_DEMO_KEY, '1'); } catch { /* private mode: the cookie still picks the student */ }
  window.location.href = to;
}

/** Leave the judge demo: back to sign-in, with the demo student forgotten. */
export function exitDemo(to = '/sign-in') {
  try { localStorage.removeItem(JUDGE_DEMO_KEY); } catch { /* ignore */ }
  document.cookie = `${PREFS_COOKIE}=${serializePrefs({ ...DEFAULT_PREFS })}; path=/; max-age=31536000; samesite=lax`;
  window.location.href = to;
}
