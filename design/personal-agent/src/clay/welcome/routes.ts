import type { Role } from '../../Presence';
import type { MascotVariant } from '../Mascot';

export type Screen = 'home' | 'tour' | 'chat';
export type Look = { ar: boolean; light: boolean; variant: MascotVariant };
export function readRoute(url: URL) {
  const p = url.searchParams;
  const role: Role =
    p.get('role') === 'teacher' ? 'teacher' : p.get('role') === 'admin' ? 'admin' : 'student';
  const path = url.pathname.replace(/\/$/, '');
  const screen: Screen =
    url.hash === '#tour' || p.get('guide') === '1' || path === '/tour'
      ? 'tour'
      : url.hash === '#insights' ||
          url.hash === '#chat' ||
          p.get('chat') === '1' ||
          p.has('role') ||
          path === '/judges'
        ? 'chat'
        : 'home';
  return { screen, role };
}

// Build navigation only from known preferences, never from chat text or redirect parameters.
export function screenUrl(url: URL, screen: Screen, look: Look, role: Role) {
  const next = new URL(url);
  next.search = '';
  next.hash = '';
  if (url.protocol === 'file:') {
    // Local copies may only change the fragment.
    return screen === 'home' ? '#home' : '#' + screen;
  }
  const offline = /^\/offline(?:\.html)?\/?$/.test(url.pathname);
  if (!offline) next.pathname = screen === 'chat' ? '/judges' : '/';
  if (screen === 'tour') next.searchParams.set('guide', '1');
  if (offline && screen === 'chat') next.searchParams.set('chat', '1');
  if (screen === 'chat' && role !== 'student') next.searchParams.set('role', role);
  if (look.ar) next.searchParams.set('lang', 'ar');
  if (!look.light) next.searchParams.set('theme', 'dark');
  if (look.variant !== 'peach') next.searchParams.set('headphones', look.variant);
  return next.pathname + next.search;
}
