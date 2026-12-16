import { JUDGE_DEMO_KEY } from '@/lib/auth';
import { DEFAULT_PREFS, PREFS_COOKIE, serializePrefs } from '@/lib/prefs';

/** Where the teacher and school portal lives (the admin app). */
export const ADMIN_URL = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_MURSHID_ADMIN_URL) || '/admin';
export const TEACHER_DEMO_URL = '/demo/teacher';
export const ADMIN_DEMO_URL = '/demo/admin';
export function openStudent(_to?: string) {
  window.location.assign('/demo/student');
}

/** Leave the judge demo: back to sign-in, with the demo student forgotten. */
export function exitDemo(to = '/sign-in') {
  try { localStorage.removeItem(JUDGE_DEMO_KEY); } catch { /* ignore */ }
  document.cookie = `${PREFS_COOKIE}=${serializePrefs({ ...DEFAULT_PREFS })}; path=/; max-age=31536000; samesite=lax`;
  window.location.href = to;
}
