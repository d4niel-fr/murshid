/**
 * Contact details a teacher needs for their students: the student's school email and phone, and each parent or
 * guardian's name, email and phone, with the language home prefers. A teacher sees only students in classes they
 * teach; a school admin sees the whole school. Teachers and the school office can correct details; every change is
 * audit-logged.
 *
 *   teacher  GET  /teacher/classes/:id/contacts?format=json|csv     everyone in the class
 *            GET  /teacher/students/:studentId/contact               one student
 *            PUT  /teacher/students/:studentId/contact               correct the details
 *
 * Demo schools get invented details on reserved example domains and a fictional number range, so nothing in the
 * demo reaches a real person.
 */
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Ctx } from '../lib/context';
import type { Api } from '../lib/router';
import { rng } from '../v1/data';
import type { DemoStore } from '../v1/store';
import type { RosterStudent, Stream } from './catalog';
import type { Staff } from './routes';
import { toCsv } from './classroom';
import type { SchoolStore } from './store';

export const RELATIONS = ['mother', 'father', 'guardian', 'grandparent', 'other'] as const;
export const HOME_LANGUAGES = ['en', 'ar', 'hi', 'ur', 'ml', 'fr', 'other'] as const;
const phone = z.string().trim().max(30).regex(/^[+\d][\d\s()-]*$|^$/, 'use digits, spaces, + ( ) or -');
const email = z.union([z.literal(''), z.string().trim().max(160).email()]);

export const Guardian = z.object({
  name: z.string().trim().min(1).max(100),
  relation: z.enum(RELATIONS),
  email, phone,
  /** the first one to call */
  primary: z.boolean().default(false),
});
export const ContactBody = z.object({
  email, phone,
  guardians: z.array(Guardian).max(4).default([]),
  language: z.enum(HOME_LANGUAGES).default('en'),
  /** anything a teacher should know before calling home (not medical records) */
  notes: z.string().trim().max(500).default(''),
});
export type StudentContact = z.output<typeof ContactBody> & { updatedAt?: string; updatedBy?: string };

const MOTHERS = ['Fatima', 'Aisha', 'Mariam', 'Priya', 'Sara', 'Noor', 'Huda', 'Leila', 'Anjali', 'Rania'];
const FATHERS = ['Omar', 'Khalid', 'Rahul', 'Yousef', 'Imran', 'Tariq', 'Sameer', 'Hassan', 'Arjun', 'Faisal'];
const slug = (s: string) => s.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '.');
const digits = (r: () => number, n: number) => Array.from({ length: n }, () => Math.floor(r() * 10)).join('');

/** Invented details for a demo student: example.com-style domains and the +971 50 555 range. */
export function demoContact(st: RosterStudent): StudentContact {
  const r = rng(`${st.seed ?? st.id}|contact`);
  const parts = st.name.split(' ');
  const first = parts[0] ?? st.name; const last = parts.slice(1).join(' ') || first;
  const mum = MOTHERS[Math.floor(r() * MOTHERS.length)]!; const dad = FATHERS[Math.floor(r() * FATHERS.length)]!;
  const both = r() > 0.25;
  const motherFirst = r() > 0.4;
  const g = (name: string, relation: 'mother' | 'father', primary: boolean) => ({
    name: `${name} ${last}`, relation, primary,
    email: `${slug(name)}.${slug(last)}@family.example`, phone: `+971 50 555 ${digits(r, 4)}`,
  });
  const guardians = both
    ? [g(mum, 'mother', motherFirst), g(dad, 'father', !motherFirst)]
    : [r() > 0.5 ? g(mum, 'mother', true) : g(dad, 'father', true)];
  return {
    email: st.email ?? `${slug(first)}.${slug(last)}@students.demo-school.example`,
    phone: r() > 0.3 ? `+971 50 555 ${digits(r, 4)}` : '',
    guardians, language: r() > 0.7 ? 'ar' : 'en', notes: '',
  };
}

interface Helpers { staff: (c: Ctx) => Promise<Staff>; classOf: (s: Staff, id: string) => Stream }

export function registerContacts(api: Api, schools: SchoolStore, store: DemoStore, h: Helpers) {
  const contactOf = (st: RosterStudent): StudentContact =>
    schools.contacts[st.id] ?? (schools.org(st.orgId)?.real ? { email: st.email ?? '', phone: '', guardians: [], language: 'en', notes: '' } : demoContact(st));
  /** The student, when the caller teaches them (or runs their school). */
  const studentFor = (s: Staff, id: string): RosterStudent => {
    const st = schools.roster.find((x) => x.id === id);
    if (!st || st.orgId !== s.orgId) throw new HTTPException(404, { message: 'student not found' });
    if (s.role === 'teacher') {
      const teaches = schools.streams.some((x) => x.teacherId === s.teacher.id && (schools.members[x.id] ?? []).includes(id));
      if (!teaches) throw new HTTPException(403, { message: 'not a student in your classes' });
    }
    return st;
  };
  const card = (st: RosterStudent) => ({ studentId: st.id, name: st.name, section: st.section, grade: st.grade ?? null, ...contactOf(st) });

  api.route({ method: 'get', path: '/teacher/classes/:id/contacts', tag: 'schools', auth: 'custom', query: z.object({ format: z.enum(['json', 'csv']).default('json') }), summary: 'Contact details for everyone in a class (CSV for a spreadsheet)' },
    async (c, { query }) => {
      const s = await h.staff(c); const cls = h.classOf(s, c.req.param('id')!);
      const rows = (schools.members[cls.id] ?? []).map((id) => schools.roster.find((x) => x.id === id)).filter((x): x is RosterStudent => Boolean(x))
        .sort((a, b) => a.name.localeCompare(b.name)).map(card);
      if ((query as { format: string }).format === 'csv') {
        const head = ['Student', 'Section', 'Student email', 'Student phone', 'Parent 1', 'Relation', 'Email', 'Phone', 'Parent 2', 'Relation', 'Email', 'Phone', 'Home language', 'Notes'];
        const lines = rows.map((r) => {
          const gs = [...r.guardians].sort((a, b) => Number(b.primary) - Number(a.primary));
          const g = (i: number) => (gs[i] ? [gs[i]!.name, gs[i]!.relation, gs[i]!.email, gs[i]!.phone] : ['', '', '', '']);
          return [r.name, r.section, r.email, r.phone, ...g(0), ...g(1), r.language, r.notes];
        });
        return new Response(toCsv([head, ...lines]), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${cls.id}-contacts.csv"` } });
      }
      return c.json({ class: { id: cls.id, name: cls.name }, students: rows });
    });

  api.route({ method: 'get', path: '/teacher/students/:studentId/contact', tag: 'schools', auth: 'custom', summary: 'One student’s contact details and their parents’' },
    async (c) => {
      const s = await h.staff(c);
      return c.json(card(studentFor(s, c.req.param('studentId')!)));
    });

  api.route({ method: 'put', path: '/teacher/students/:studentId/contact', tag: 'schools', auth: 'custom', body: ContactBody, summary: 'Correct a student’s contact details (audit-logged)' },
    async (c, { body }) => {
      const s = await h.staff(c); const st = studentFor(s, c.req.param('studentId')!);
      const b = body as z.output<typeof ContactBody>;
      // exactly one primary contact when there are any
      const guardians = b.guardians.map((g, i) => ({ ...g, primary: b.guardians.some((x) => x.primary) ? g.primary && b.guardians.findIndex((x) => x.primary) === i : i === 0 }));
      const at = c.get('deps').now().toISOString();
      const who = s.role === 'teacher' ? s.teacher.name : 'School office';
      schools.contacts[st.id] = { ...b, guardians, updatedAt: at, updatedBy: who };
      store.audit({ actor: s.actor, actorRole: 'admin', studentId: st.appId, action: 'update', resource: 'contact', resourceId: st.id, summary: `${who} updated contact details for ${st.name}`, at });
      return c.json(card(st));
    });

  return { contactOf, studentFor };
}
