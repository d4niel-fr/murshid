import { visibleNav, type BandId, type NavId } from '@/lib/bands';
import type { Locale } from '@/lib/i18n';

/** Where each grade-bands NavId lives in this app (several catalog items share a page). */
export const NAV_ROUTE: Record<NavId, string> = {
  home: '/app', today: '/app/planner', schoolwork: '/app/academics', activities: '/app/extracurriculars', goals: '/app/goals', badges: '/app/goals',
  clubs: '/app/extracurriculars', competitions: '/app/opportunities', planner: '/app/planner', opportunities: '/app/opportunities',
  subjects: '/app/academics', careers: '/app/opportunities', portfolio: '/app/profile', applications: '/app/opportunities?tab=applications',
  university: '/app/opportunities?tab=applications', cv: '/app/profile', links: '/app/profile', chat: '/app/chat', settings: '/app/settings',
};

export interface AppNavItem { key: string; href: string; icon: string; label: string; primary: boolean }

/** Health & fitness needs a parent to turn it on in Grade 8 and below (live accounts; the demo students have it). */
export function healthOpen(band: BandId, live: boolean, account: { guardian?: { health: boolean } | null } | null): boolean {
  if (!live || (band !== 'g5-6' && band !== 'g7-8')) return true;
  return Boolean(account?.guardian?.health);
}

/**
 * Grades 5 to 8 get a short, fixed menu in the sidebar (Home plus 5 or 6 places) instead of the full band list
 * and the six shared extras. Labels still come from the band. Every other page stays reachable from search and
 * from links on the pages themselves; `full: true` returns the long list for that.
 */
export const KIDS_NAV: Partial<Record<BandId, NavId[]>> = {
  'g5-6': ['home', 'today', 'chat', 'activities', 'badges', 'settings'],
  'g7-8': ['home', 'today', 'schoolwork', 'planner', 'activities', 'chat', 'settings'],
};

export const isKidsBand = (band: BandId): boolean => Boolean(KIDS_NAV[band]);

/** Band nav (labels/order from @murshid/grade-bands), deduped by route, plus Insights (charts studio). */
export function appNav(band: BandId, locale: Locale, opts: { health?: boolean; full?: boolean } = {}): AppNavItem[] {
  const kids = opts.full ? undefined : KIDS_NAV[band];
  if (kids) return kidsNav(band, locale, kids, opts.health === true);
  const seen = new Set<string>();
  const out: AppNavItem[] = [];
  for (const n of visibleNav(band)) {
    const href = NAV_ROUTE[n.id] ?? n.href;
    if (seen.has(href)) continue;
    seen.add(href);
    out.push({ key: n.id, href, icon: n.icon, label: n.label[locale], primary: n.primary });
  }
  const insights = { key: 'insights', href: '/app/insights', icon: 'ChartLine', label: locale === 'ar' ? 'الرؤى والرسوم' : 'Insights', primary: true };
  // School (licence, classes, work from teachers) sits right after Home
  const homeIdx = out.findIndex((i) => i.key === 'home');
  out.splice(homeIdx >= 0 ? homeIdx + 1 : 0, 0, { key: 'school', href: '/app/school', icon: 'Building2', label: locale === 'ar' ? 'المدرسة' : 'School', primary: true },
    { key: 'feelings', href: '/app/feelings', icon: 'Heart', label: locale === 'ar' ? 'كيف حالك؟' : 'Check-in', primary: true });
  const chatIdx = out.findIndex((i) => i.key === 'chat');
  out.splice(chatIdx >= 0 ? chatIdx : out.length - 1, 0, insights);
  // Study tools (flashcards, notes, focus timer) sit with the learning pages
  const study = { key: 'study', href: '/app/study', icon: 'Layers', label: locale === 'ar' ? 'أدوات الدراسة' : 'Study', primary: true };
  const learnIdx = out.findIndex((i) => i.key === 'schoolwork' || i.key === 'subjects');
  out.splice(learnIdx >= 0 ? learnIdx + 1 : out.length, 0, study);
  // Health & fitness (watch and phone apps) sits with the activities
  const health = { key: 'health', href: '/app/health', icon: 'HeartPulse', label: locale === 'ar' ? 'الصحة واللياقة' : 'Health & fitness', primary: false };
  const actIdx = out.findIndex((i) => i.key === 'activities' || i.key === 'clubs');
  if (opts.health !== false) out.splice(actIdx >= 0 ? actIdx + 1 : out.length, 0, health);
  out.push({ key: 'saved', href: '/app/saved', icon: 'Bookmark', label: locale === 'ar' ? 'المحفوظات' : 'Saved', primary: false });
  // Profile & links is always reachable from Settings; surface it in nav when the band has no profile item.
  return out;
}

function kidsNav(band: BandId, locale: Locale, ids: NavId[], health: boolean): AppNavItem[] {
  const byId = new Map(visibleNav(band).map((n) => [n.id, n]));
  const out: AppNavItem[] = [];
  for (const id of ids) {
    const n = byId.get(id);
    if (!n) continue;
    out.push({ key: n.id, href: NAV_ROUTE[n.id] ?? n.href, icon: n.icon, label: n.label[locale], primary: true });
  }
  // Health & fitness only appears once a parent has turned it on (see healthOpen).
  if (health) {
    const at = out.findIndex((i) => i.key === 'activities');
    out.splice(at >= 0 ? at + 1 : out.length - 1, 0, { key: 'health', href: '/app/health', icon: 'HeartPulse', label: locale === 'ar' ? 'الصحة واللياقة' : 'Health & fitness', primary: false });
  }
  return out;
}

/** School sections that light up the School item in the nav. */
const SCHOOL_SECTIONS = ['/app/timetable', '/app/attendance', '/app/points', '/app/polls', '/app/events', '/app/reports'];

export function isActive(pathname: string, href: string): boolean {
  const path = href.split('?')[0]!;
  if (path === '/' || path === '/app') return pathname === path;
  if (path === '/app/school' && SCHOOL_SECTIONS.some((s) => pathname === s || pathname.startsWith(`${s}/`))) return true;
  return pathname === path || pathname.startsWith(`${path}/`);
}

/** Sidebar groups: what you do today, what you are learning, where you are going. */
export type NavSection = 'main' | 'learn' | 'grow';
const SECTION: Record<string, NavSection> = {
  home: 'main', school: 'main', feelings: 'main', today: 'main', planner: 'main', chat: 'main',
  schoolwork: 'learn', subjects: 'learn', study: 'learn', insights: 'learn', goals: 'learn', badges: 'learn', saved: 'grow',
  activities: 'grow', health: 'grow', clubs: 'grow', competitions: 'grow', opportunities: 'grow', careers: 'grow',
  applications: 'grow', university: 'grow', portfolio: 'grow', cv: 'grow', links: 'grow',
};
export const navSection = (key: string): NavSection => SECTION[key] ?? 'grow';
export const SECTION_LABEL: Record<NavSection, { en: string; ar: string } | null> = {
  main: null,
  learn: { en: 'Learning', ar: 'التعلّم' },
  grow: { en: 'Growth', ar: 'النمو' },
};
