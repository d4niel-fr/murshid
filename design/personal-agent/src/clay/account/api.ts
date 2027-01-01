import {
  tidyEvents,
  validHandle,
  type CalendarData,
  type Intent,
} from '../../../../../supabase/functions/personal-planner/calendar';
import type { Localise } from '../../Presence';
type Credentials = { action: 'register' | 'login'; handle: string; password: string };
type Version = Pick<CalendarData, 'handle' | 'revision'>;
type Write = CalendarData & { action: 'save' };
type Ask = Version & { action: 'ask'; message: string; previous?: string; ar: boolean };
export type Reply = { source: 'model' | 'safety'; model?: string; text: string; proposal?: Intent };
type Action = Credentials | Write | Ask | { action: 'read' | 'logout' };
export function fault(e: unknown, l: Localise) {
  const key = e instanceof Error ? e.message : '';
  return (
    (
      {
        taken: l(
          'That username is taken. Try another or log in.',
          'اسم المستخدم محجوز. جرّب غيره أو سجّل الدخول.',
        ),
        credentials: l(
          'That username and password don’t match. Try again.',
          'تحقّق من اسم المستخدم وكلمة المرور وحاول مجددًا.',
        ),
        password: l(
          'Choose a stronger password with letters, numbers and a symbol.',
          'اختر كلمة مرور أقوى بأحرف وأرقام ورمز.',
        ),
        limit: l(
          'You’ve reached a usage limit. Try again later. You can still edit your calendar manually.',
          'بلغت حدّ الاستخدام. حاول لاحقًا. لا يزال بإمكانك تعديل التقويم يدويًا.',
        ),
        stale: l(
          'Your calendar changed elsewhere. Reload to see the latest version.',
          'تغيّر تقويمك في مكان آخر. حدّث الصفحة لعرض آخر نسخة.',
        ),
        events: l(
          'Check for overlapping events or missing times.',
          'تحقّق من تداخل المواعيد أو الأوقات الناقصة.',
        ),
        signed_out: l('Please log in again.', 'سجّل الدخول مجددًا.'),
        changed: l(
          'Your account changed in another tab. Log in again.',
          'تغيّر الحساب في نافذة أخرى. سجّل الدخول مجدّدًا.',
        ),
      } as Record<string, string>
    )[key] ??
    l(
      'I couldn’t reach Murshid. Check your connection and try again.',
      'تعذّر الاتصال بمرشد. تحقّق من الاتصال وأعد المحاولة.',
    )
  );
}
export function account(q: Ask, signal?: AbortSignal): Promise<Reply>;
export function account(q: { action: 'logout' }, signal?: AbortSignal): Promise<void>;
export function account(
  q: Write | Credentials | { action: 'read' },
  signal?: AbortSignal,
): Promise<CalendarData>;
export async function account(q: Action, signal?: AbortSignal): Promise<Reply | CalendarData | void> {
  const res = await fetch('/api/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    signal:
      signal && typeof AbortSignal.any === 'function'
        ? AbortSignal.any([signal, AbortSignal.timeout(27000)])
        : (signal ?? AbortSignal.timeout(27000)),
    body: JSON.stringify(q),
  });
  const data = await res.json();
  if (!res.ok) throw Error(typeof data.error === 'string' ? data.error : 'unavailable');
  if (q.action === 'logout') return;
  if (q.action === 'ask') {
    if (!['model', 'safety'].includes(data.source) || typeof data.text !== 'string' || !data.text.trim())
      throw Error('unavailable');
    return data as Reply;
  }
  const events = tidyEvents(data.events);
  if (!events || !validHandle(data.handle) || !Number.isInteger(data.revision)) throw Error('unavailable');
  return { events, handle: data.handle, revision: data.revision } as CalendarData;
}
