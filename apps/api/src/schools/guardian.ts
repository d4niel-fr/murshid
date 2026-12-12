/**
 * Parent agreement for younger students (UAE PDPL: a parent or guardian agrees for children under 13).
 *
 * Murshid knows a student's grade, not their birthday, so the rule is by grade:
 *   - Grade 7 and below (about 12 and under): the student account is paused until a parent approves it. While paused,
 *     only the account routes work (GET /account, the parent code, delete, export).
 *   - Grade 8 and below: Health & fitness (watch and phone data) stays off until a parent turns it on.
 * Grade 9 and up: nothing changes.
 *
 * A parent approves by linking with the child's one-use code (POST /account/link-child) and then tapping Approve
 * (POST /account/consent). A school counts instead only when its admin has confirmed that the school already holds
 * the parents' agreement (POST /school/parental-consent). A parent's withdrawal always wins over the school.
 *
 * The fictional demo students never pass through here: demo requests do not use real accounts.
 */
import { HTTPException } from 'hono/http-exception';
import type { DemoStore } from '../v1/store';
import type { Account } from './catalog';
import type { SchoolStore } from './store';

/** Grade 7 and below needs a parent's yes before the app opens. */
export const CONSENT_MAX_GRADE = 7;
/** Grade 8 and below needs a parent's yes for Health & fitness. */
export const HEALTH_MAX_GRADE = 8;

export type ConsentStatus = 'not_needed' | 'pending' | 'granted' | 'withdrawn';
export interface Consent {
  /** this student needs a parent's agreement to use Murshid */
  required: boolean;
  status: ConsentStatus;
  /** who agreed: a linked parent, or the school (consent on file) */
  via: 'parent' | 'school' | null;
  /** when it was given or withdrawn (ISO) */
  at: string | null;
  /** Health & fitness needs a parent to turn it on for this student */
  healthRequired: boolean;
  /** Health & fitness is open to this student */
  health: boolean;
}

/** What Murshid keeps about a child, shown to the parent before they approve. */
export const WHAT_WE_KEEP = [
  'Their name, grade and school (if they join one)',
  'Subjects, marks, tasks, goals and activities they add',
  'Chats with the Murshid helper (checked for safety first)',
  'Check-ins about how they feel, if their school uses them',
  'Nothing from a watch or phone unless you turn on Health & fitness',
] as const;

export const studentAccountOf = (schools: SchoolStore, studentId: string): Account | undefined =>
  schools.accounts.find((a) => a.role === 'student' && a.studentIds.includes(studentId));

/** Where a student stands, worked out each time (so a school confirming later, or an old account, is covered). */
export function consentOf(schools: SchoolStore, studentId: string, grade: number): Consent {
  const healthRequired = grade <= HEALTH_MAX_GRADE;
  const acc = studentAccountOf(schools, studentId);
  const g = acc?.guardian;
  const healthOn = !healthRequired || Boolean(g?.health);
  if (grade > CONSENT_MAX_GRADE) return { required: false, status: 'not_needed', via: null, at: null, healthRequired, health: healthOn };
  if (g?.status === 'withdrawn') return { required: true, status: 'withdrawn', via: 'parent', at: g.at ?? null, healthRequired, health: false };
  if (g?.status === 'granted') return { required: true, status: 'granted', via: 'parent', at: g.at ?? null, healthRequired, health: healthOn };
  const org = schools.org(schools.tenant[studentId] ?? acc?.orgId ?? '');
  if (org?.kind === 'school' && org.parentalConsent) return { required: true, status: 'granted', via: 'school', at: org.parentalConsent.confirmedAt, healthRequired, health: healthOn };
  return { required: true, status: 'pending', via: null, at: null, healthRequired, health: false };
}

const gradeOf = (store: DemoStore, studentId: string, now: Date) => (store.has(studentId) ? store.view(studentId, now).profile.grade : null);

/** A real student's own grade and consent (null for students the demo made up). */
export function consentFor(schools: SchoolStore, store: DemoStore, studentId: string, now: Date): Consent | null {
  const grade = gradeOf(store, studentId, now);
  return grade === null ? null : consentOf(schools, studentId, grade);
}

/** Stops a signed-in student whose parent has not agreed yet (403 needs_guardian). */
export function requireConsent(schools: SchoolStore, store: DemoStore, me: { role: string | null; studentId: string | null }, now: Date) {
  if (me.role !== 'student' || !me.studentId) return;
  const c = consentFor(schools, store, me.studentId, now);
  if (!c || !c.required || c.status === 'granted') return;
  throw new HTTPException(403, {
    message: c.status === 'withdrawn'
      ? 'your parent has paused your Murshid account: ask them to turn it back on'
      : 'a parent needs to say yes before you can use Murshid: give them your parent code from your account page',
    cause: { code: 'needs_guardian', status: c.status },
  });
}

/** Health & fitness for a real student (fictional demo students always have it). */
export function healthAllowed(schools: SchoolStore, store: DemoStore, studentId: string, now: Date): boolean {
  if (!store.has(studentId) || !store.view(studentId, now).record.real) return true;
  const c = consentFor(schools, store, studentId, now);
  return !c || (c.health && (!c.required || c.status === 'granted'));
}
