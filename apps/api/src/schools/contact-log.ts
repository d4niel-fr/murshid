/**
 * Contact log: a teacher writes down each call, email or meeting with a student's family, what happened and
 * whether they need to follow up by a date. Teachers who share the student see each other's entries, so the
 * form tutor knows the maths teacher already rang home on Monday. Every change is audit-logged.
 *
 *   teacher  GET    /teacher/students/:studentId/contact-log
 *            POST   /teacher/students/:studentId/contact-log
 *            PATCH  /teacher/students/:studentId/contact-log/:entryId    follow-up done or not done
 *            DELETE /teacher/students/:studentId/contact-log/:entryId    the author or a school admin
 *            GET    /teacher/follow-ups                                   my open follow-ups, oldest date first
 *
 * Nothing is invented: a student's log starts empty, in the demo too.
 */
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Ctx } from '../lib/context';
import type { Api } from '../lib/router';
import type { DemoStore } from '../v1/store';
import type { RosterStudent } from './catalog';
import type { Staff } from './routes';
import type { SchoolStore } from './store';

export const CONTACT_METHODS = ['call', 'email', 'meeting', 'message'] as const;
export const CONTACT_OUTCOMES = ['spoke', 'no_answer', 'left_message', 'sent'] as const;
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD');

export const ContactLogBody = z.object({
  date: day,
  method: z.enum(CONTACT_METHODS),
  /** who the teacher spoke to, e.g. "Mother (Fatima)" */
  with: z.string().trim().min(1).max(100),
  outcome: z.enum(CONTACT_OUTCOMES),
  note: z.string().trim().max(600).default(''),
  followUp: day.nullable().default(null),
}).refine((b) => !b.followUp || b.followUp >= b.date, { message: 'the follow-up date is before the contact date', path: ['followUp'] });

export type ContactLogEntry = z.output<typeof ContactLogBody> & { id: string; followUpDone: boolean; by: string; byName: string; at: string };

interface Helpers {
  staff: (c: Ctx) => Promise<Staff>;
  studentFor: (s: Staff, id: string) => RosterStudent;
  today: (c: Ctx) => string;
}

export function registerContactLog(api: Api, schools: SchoolStore, store: DemoStore, h: Helpers) {
  const newest = (a: ContactLogEntry, b: ContactLogEntry) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at);
  const nameOf = (s: Staff) => (s.role === 'teacher' ? s.teacher.name : 'School office');
  const entryOf = (st: RosterStudent, entryId: string) => {
    const list = schools.contactLog[st.id] ?? [];
    const e = list.find((x) => x.id === entryId);
    if (!e) throw new HTTPException(404, { message: 'log entry not found' });
    return { e, list };
  };
  const mayDelete = (s: Staff, e: ContactLogEntry) => s.role === 'school_admin' || e.by === s.actor;
  /** what a teacher's browser sees: who wrote it by name, and whether this caller may delete it */
  const shown = (s: Staff, e: ContactLogEntry) => { const { by: _by, ...rest } = e; return { ...rest, canDelete: mayDelete(s, e) }; };
  const audit = (c: Ctx, s: Staff, st: RosterStudent, action: 'create' | 'update' | 'delete', summary: string, id: string) =>
    store.audit({ actor: s.actor, actorRole: 'admin', studentId: st.appId ?? null, action, resource: 'contact_log', resourceId: id, summary, at: c.get('deps').now().toISOString() });

  api.route({ method: 'get', path: '/teacher/students/:studentId/contact-log', tag: 'schools', auth: 'custom', summary: 'Calls, emails and meetings with a student’s family' },
    async (c) => {
      const s = await h.staff(c); const st = h.studentFor(s, c.req.param('studentId')!);
      return c.json({ studentId: st.id, entries: [...(schools.contactLog[st.id] ?? [])].sort(newest).map((e) => shown(s, e)) });
    });

  api.route({ method: 'post', path: '/teacher/students/:studentId/contact-log', tag: 'schools', auth: 'custom', body: ContactLogBody, summary: 'Log a call, email or meeting with home (audit-logged)' },
    async (c, { body }) => {
      const s = await h.staff(c); const st = h.studentFor(s, c.req.param('studentId')!);
      const list = (schools.contactLog[st.id] ??= []);
      if (list.length >= 500) throw new HTTPException(409, { message: 'this log has 500 entries; delete old ones first' });
      const e: ContactLogEntry = { ...(body as z.output<typeof ContactLogBody>), id: `cl-${crypto.randomUUID().slice(0, 12)}`, followUpDone: false, by: s.actor, byName: nameOf(s), at: c.get('deps').now().toISOString() };
      list.push(e);
      audit(c, s, st, 'create', `${e.byName} logged a ${e.method} with ${e.with} about ${st.name}`, e.id);
      return c.json(shown(s, e), 201);
    });

  api.route({ method: 'patch', path: '/teacher/students/:studentId/contact-log/:entryId', tag: 'schools', auth: 'custom', body: z.object({ followUpDone: z.boolean() }), summary: 'Mark a follow-up done (or not done)' },
    async (c, { body }) => {
      const s = await h.staff(c); const st = h.studentFor(s, c.req.param('studentId')!);
      const { e } = entryOf(st, c.req.param('entryId')!);
      if (!e.followUp) throw new HTTPException(409, { message: 'this entry has no follow-up' });
      e.followUpDone = (body as { followUpDone: boolean }).followUpDone;
      audit(c, s, st, 'update', `${nameOf(s)} marked the follow-up for ${st.name} ${e.followUpDone ? 'done' : 'not done'}`, e.id);
      return c.json(shown(s, e));
    });

  api.route({ method: 'delete', path: '/teacher/students/:studentId/contact-log/:entryId', tag: 'schools', auth: 'custom', summary: 'Delete a log entry (its author or a school admin)' },
    async (c) => {
      const s = await h.staff(c); const st = h.studentFor(s, c.req.param('studentId')!);
      const { e, list } = entryOf(st, c.req.param('entryId')!);
      if (!mayDelete(s, e)) throw new HTTPException(403, { message: `only ${e.byName} or a school admin can delete this entry` });
      list.splice(list.indexOf(e), 1);
      audit(c, s, st, 'delete', `${nameOf(s)} deleted a ${e.method} log entry for ${st.name}`, e.id);
      return c.json({ deleted: true });
    });

  api.route({ method: 'get', path: '/teacher/follow-ups', tag: 'schools', auth: 'custom', summary: 'Open follow-ups with families, oldest date first' },
    async (c) => {
      const s = await h.staff(c); const today = h.today(c);
      const visible = (id: string) => { try { return h.studentFor(s, id); } catch { return null; } };
      const items = Object.entries(schools.contactLog).flatMap(([id, list]) => {
        const st = visible(id); if (!st) return [];
        return list.filter((e) => e.followUp && !e.followUpDone && (s.role === 'school_admin' || e.by === s.actor))
          .map((e) => ({ ...shown(s, e), studentId: st.id, studentName: st.name, section: st.section, overdue: e.followUp! < today }));
      }).sort((a, b) => a.followUp!.localeCompare(b.followUp!));
      return c.json({ today, followUps: items });
    });
}
