import type { Role } from '../../Presence';
import type { MascotVariant } from '../Mascot';

export type AccountScreen = 'login' | 'signup' | 'account';
export type Screen = 'home' | 'brief' | 'tour' | 'chat' | AccountScreen;
export const accountPaths = { login: '/login', signup: '/signup', account: '/app' } as const;
export function isAccount(screen: Screen): screen is AccountScreen {
  return Object.hasOwn(accountPaths, screen);
}
export function startingScreen(screen: Screen, introduced: boolean, online: boolean): Screen {
  if (isAccount(screen) && !online) return 'home';
  return !introduced && (screen === 'chat' || screen === 'tour') ? 'brief' : screen;
}
export type Look = { ar: boolean; light: boolean; variant: MascotVariant };
export function readRoute(url: URL) {
  const p = url.searchParams;
  const role: Role =
    p.get('role') === 'teacher' ? 'teacher' : p.get('role') === 'admin' ? 'admin' : 'student';
  const path = url.pathname.replace(/\/$/, '');
  if (url.protocol !== 'file:') {
    for (const [screen, route] of Object.entries(accountPaths))
      if (path === route) return { screen: screen as AccountScreen, role: 'student' as const };
  }
  const screen: Screen =
    path === '/demo' || url.hash === '#brief' || p.get('brief') === '1'
      ? 'brief'
      : url.hash === '#tour' || p.get('guide') === '1' || path === '/tour'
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
  if (isAccount(screen) && (url.protocol === 'file:' || /^\/offline(?:\.html)?\/?$/.test(url.pathname)))
    return '#home';
  if (url.protocol === 'file:') {
    // Local copies may only change the fragment.
    return screen === 'home' ? '#home' : '#' + screen;
  }
  const offline = /^\/offline(?:\.html)?\/?$/.test(url.pathname);
  if (!offline)
    next.pathname = isAccount(screen)
      ? accountPaths[screen]
      : screen === 'chat'
        ? '/judges'
        : screen === 'brief'
          ? '/demo'
          : '/';
  if (offline && screen === 'brief') next.searchParams.set('brief', '1');
  if (screen === 'tour') next.searchParams.set('guide', '1');
  if (offline && screen === 'chat') next.searchParams.set('chat', '1');
  if ((screen === 'chat' || screen === 'brief') && role !== 'student') next.searchParams.set('role', role);
  if (look.ar) next.searchParams.set('lang', 'ar');
  if (!look.light) next.searchParams.set('theme', 'dark');
  if (look.variant !== 'peach') next.searchParams.set('headphones', look.variant);
  return next.pathname + next.search;
}
