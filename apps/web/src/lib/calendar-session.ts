// Subscription addresses may grant private calendar access. They never
// belong in the persistent student journal or the school sync payload.
export const calendarPrefix = (demo: boolean) =>
  'murshid:calendar:session:v1:' + (demo ? 'demo:' : 'school:');

export function clearCalendarLinks(demo: boolean) {
  try {
    const prefix = calendarPrefix(demo);
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
    }
  } catch {
    // Storage may be unavailable. Clearing a demo or signing out must still work.
  }
}
