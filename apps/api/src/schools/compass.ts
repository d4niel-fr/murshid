import { randomUUID } from 'node:crypto';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import {
  change,
  checkClass,
  dayKinds,
  connectorIds,
  type CheckRequest,
  projection,
  minute,
  gst,
  priorities,
  type Action,
  type Actor,
  type Campus,
} from '@murshid/core/compass';
import type { Api } from '../lib/router';
import type { Ctx } from '../lib/context';
import { safeEqual } from '../lib/security';
import type { SchoolStore } from './store';
import { graphFromEnv, GraphConnector } from './microsoft-graph';
import type { DemoStore } from '../v1/store';
import type { Org } from './catalog';
import { discoveryAction, registerPublicEvents } from './discovery';

const id = z.string().min(1).max(300);
const name = z.string().trim().min(1).max(100);
const time = z.number().int().min(0).max(1439);
const minutes = z.number().int().min(5).max(600);
const date = z.iso.date();
const studyWindow = z.strictObject({ date, from: time, only: z.boolean(), afterId: id.optional() });
const holdFields = { label: name, date, start: time, end: time, weekly: z.boolean() };
const progress = z.number().int().min(0).max(600);
const priority = z.enum(priorities);
const rowKey = z.string().regex(/^[0-9a-f]{24,64}$/);
const source = z.strictObject({
  id: z.uuid(),
  version: z.uuid(),
  name: name.max(60),
  mode: z.enum(['busy', 'classes', 'tasks']),
  linked: z.boolean(),
  showNames: z.boolean(),
  allDay: z.boolean(),
  through: date,
  events: z
    .array(
      z.strictObject({
        key: rowKey,
        date,
        start: time,
        end: z.number().int().min(1).max(1440),
        label: z.string().trim().max(100),
      }),
    )
    .max(600),
  tasks: z
    .array(
      z.strictObject({
        key: rowKey,
        title: name,
        due: date,
        by: time,
        minutes,
        priority,
        recurring: z.boolean().optional(),
        available: z.strictObject({ day: date, minute: time }).optional(),
      }),
    )
    .max(150),
});
const action = z.discriminatedUnion('kind', [
  discoveryAction,
  z.strictObject({ kind: z.literal('context'), enabled: z.boolean() }),
  z.strictObject({
    kind: z.literal('connector'),
    student: id,
    connector: z.enum(connectorIds),
    enabled: z.boolean(),
    before: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('routine'),
    before: id.nullable(),
    parts: z
      .array(
        z.strictObject({
          id: id.max(64),
          kind: z.enum(dayKinds),
          label: name.max(80),
          days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
          start: time,
          end: z.number().int().min(1).max(1440),
        }),
      )
      .max(32),
  }),
  z.strictObject({
    kind: z.literal('emailTask'),
    value: z.strictObject({
      title: name,
      subject: z.literal('School email'),
      due: date,
      by: time,
      minutes,
      url: z.literal(''),
    }),
  }),
  z.strictObject({ kind: z.literal('priority'), id, before: priority, value: priority }),
  z.strictObject({ kind: z.literal('stopRepeat'), id }),
  z.strictObject({
    kind: z.literal('source'),
    id: z.uuid(),
    before: z.uuid().nullable(),
    value: source.nullable(),
  }),
  z.strictObject({ kind: z.literal('extend'), date, from: time, end: time }),
  z.strictObject({
    kind: z.literal('log'),
    id,
    from: progress,
    to: progress,
    breakAfter: z.boolean().optional(),
  }),
  z.strictObject({
    kind: z.literal('shift'),
    id,
    before: studyWindow.nullable(),
    window: studyWindow.nullable(),
  }),
  z.strictObject({
    kind: z.literal('revise'),
    before: z.strictObject({ id, ...holdFields }),
    value: z.strictObject(holdFields).nullable(),
  }),
  z.strictObject({
    kind: z.literal('plan'),
    batch: z.uuid(),
    tasks: z
      .array(z.strictObject({ title: name, due: date, by: time, minutes, window: studyWindow.optional() }))
      .min(1)
      .max(4),
  }),
  z.strictObject({ kind: z.literal('undoPlan'), batch: z.uuid() }),
  z.strictObject({
    kind: z.literal('settings'),
    prefs: z.strictObject({
      start: time,
      end: time,
      focus: z.number().int().min(10).max(90),
      place: z.string().trim().max(60),
      share: z.boolean(),
      race: z.boolean(),
    }),
  }),
  z.strictObject({ kind: z.literal('status'), signal: z.enum(['okay', 'busy', 'support', 'off']) }),
  z.strictObject({
    kind: z.literal('hold'),
    value: z.strictObject(holdFields),
    restoreFor: z
      .array(z.strictObject({ id, date, only: z.boolean() }))
      .max(500)
      .optional(),
  }),
  z.strictObject({
    kind: z.literal('own'),
    priority: priority.optional(),
    repeat: z
      .strictObject({
        days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
        interval: z.union([z.literal(1), z.literal(2)]),
        until: date,
      })
      .optional(),
    value: z.strictObject({
      title: name,
      due: date,
      by: time,
      minutes,
      subject: z.string().trim().max(60),
      url: z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(1200)]),
    }),
  }),
  z.strictObject({ kind: z.enum(['complete', 'release', 'remove', 'review', 'deleteRoom']), id }),
  z.strictObject({ kind: z.literal('effort'), id, minutes }),
  z.strictObject({ kind: z.literal('focus'), id, minutes: progress.min(1) }),
  z.strictObject({ kind: z.literal('room'), course: id, name, members: z.array(id).min(1).max(300) }),
  z.strictObject({ kind: z.literal('assign'), course: id, teacher: id }),
]);

const denied = () => new HTTPException(403, { message: 'A linked school account is required.' });
export function registerCompass(
  api: Api,
  schools: SchoolStore,
  store: DemoStore,
  env: Record<string, string | undefined>,
) {
  registerPublicEvents(api);
  const config = graphFromEnv(env);
  const graph = config ? new GraphConnector(config) : null;
  async function pull(org: Org, now: Date) {
    if (!graph || !org.microsoft?.connected || !org.microsoft.tenantId)
      throw new HTTPException(409, { message: 'Microsoft consent is required.' });
    try {
      org.microsoft.synced = await graph.sync(schools, org, gst(now).day);
      org.microsoft.lastSyncAt = now.toISOString();
    } catch {
      throw new HTTPException(502, {
        message: 'Teams sync failed. Check school consent and read permissions.',
      });
    }
  }
  async function handle(c: Ctx, cmd?: Action | 'sync', query?: CheckRequest) {
    c.header('Cache-Control', 'private, no-store');
    const deps = c.get('deps');
    if (!deps.whoami || !c.req.header('authorization') || c.req.header('x-murshid-demo'))
      throw new HTTPException(401, { message: 'Sign in to your school.' });
    if (!api.durable)
      throw new HTTPException(503, { message: 'School storage is offline. No changes were saved.' });
    const me = await deps.whoami(c);
    const org = me.orgId ? schools.org(me.orgId) : null;
    if (!org?.real || !me.accountId) throw denied();
    if (me.role === 'student' && me.studentId) {
      const age = store.has(me.studentId) ? store.view(me.studentId, deps.now()).profile.age : null;
      if (
        age !== null &&
        age < 13 &&
        !schools.accounts.some(
          (a) => a.orgId === org.id && a.role === 'parent' && a.studentIds.includes(me.studentId!),
        )
      )
        throw new HTTPException(403, { message: 'Link a parent account to use this workspace.' });
    }
    const now = deps.now();
    if (cmd === 'sync') {
      if (me.role !== 'school_admin') throw denied();
      await pull(org, now);
    }
    const school = schools.school(org.id);
    const students = school.roster.filter((r) => r.real).map(({ id, name }) => ({ id, name }));
    const teachers = school.teachers.filter((t) => t.portal).map(({ id, name }) => ({ id, name }));
    let actor: Actor;
    if (me.role === 'student' && me.studentId) {
      const person = school.roster.find((r) => r.real && r.appId === me.studentId);
      if (person) actor = { id: person.id, name: person.name, role: 'student' };
      else if (org.kind === 'family' && schools.tenant[me.studentId] === org.id) {
        actor = { id: me.studentId, name: me.name || 'Student', role: 'student' };
        students.push({ id: actor.id, name: actor.name });
      } else throw denied();
    } else if (me.role === 'teacher') {
      const person = teachers.find((t) => t.id === me.teacherId);
      if (!person) throw denied();
      actor = { ...person, role: 'teacher' };
    } else if (me.role === 'school_admin' && org.kind === 'school') {
      actor = { id: me.accountId, name: me.name || org.shortName, role: 'admin' };
    } else throw denied();
    const valid = new Set(students.map((p) => p.id));
    const courses = school.streams
      .filter((k) => !k.graphInactive)
      .map((k) => ({
        id: k.id,
        name: k.name,
        teacher: k.teacherId,
        members: (school.members[k.id] ?? []).filter((id) => valid.has(id)),
      }));
    const allowed = new Set(courses.map((k) => k.id));
    const work = school.posted
      .filter((w) => w.source === 'teams' && w.posted && w.audienceChecked && allowed.has(w.streamId))
      .map((w) => ({
        id: w.id,
        title: w.title,
        course: w.streamId,
        recipients: w.assignees ?? null,
        url: w.teamsUrl ?? 'https://teams.microsoft.com/',
        subject: w.subject,
        due: w.dueDate,
        by: minute(w.dueTime),
        minutes: w.minutes,
      }));
    const state = (schools.compass[org.id] ??= { journals: {}, rooms: [], reviews: [] });
    // Only actual, active class timetables are authoritative. Do not synthesize
    // lessons from a demo template or copy meeting links into the planner.
    const lessons = Object.fromEntries(
      courses.map(({ id }) => [
        id,
        (schools.life.timetable[id] ?? []).map((l) => ({
          day: l.day,
          start: minute(l.start),
          end: minute(l.end),
        })),
      ]),
    );
    const campus: Campus = { ...state, students, teachers, courses, work, lessons };
    if (query) {
      try {
        return c.json(await checkClass(campus, actor, gst(now), query));
      } catch {
        throw denied();
      }
    }
    if (cmd && cmd !== 'sync') {
      if (!change(campus, actor, cmd, gst(now), randomUUID()))
        throw new HTTPException(403, { message: 'Unavailable action or record.' });
      if (cmd.kind === 'assign') {
        const stream = school.streams.find((k) => k.id === cmd.course)!;
        stream.teacherId = cmd.teacher;
        stream.supervisorAssigned = true;
        store.audit({
          actor: actor.id,
          actorRole: 'admin',
          studentId: null,
          action: 'update',
          resource: 'class_allocation',
          resourceId: stream.id,
          summary: 'Assigned class to teacher ' + cmd.teacher,
          at: now.toISOString(),
        });
      }
      if (cmd.kind === 'review') {
        store.audit({
          actor: actor.id,
          actorRole: 'admin',
          studentId: school.roster.find((r) => r.id === cmd.id)?.appId ?? null,
          action: 'update',
          resource: 'progress_review',
          resourceId: cmd.id,
          summary: 'Reviewed school progress',
          at: now.toISOString(),
        });
      }
      if (cmd.kind === 'connector') {
        state.access = campus.access;
        store.audit({
          actor: actor.id,
          actorRole: 'admin',
          studentId: school.roster.find((r) => r.id === cmd.student)?.appId ?? null,
          action: 'update',
          resource: 'student_connector',
          resourceId: cmd.student,
          summary: (cmd.enabled ? 'Enabled ' : 'Disabled ') + cmd.connector,
          at: now.toISOString(),
        });
      }
      state.postings = campus.postings;
      state.rooms = campus.rooms;
      state.reviews = campus.reviews;
    }
    const connection =
      actor.role === 'admin'
        ? {
            enabled: !!graph,
            connected: !!org.microsoft?.connected,
            last: org.microsoft?.lastSyncAt ?? null,
            consent: graph && !org.microsoft?.connected ? graph.consentUrl(org.id) : null,
          }
        : undefined;
    // Existing interests are an optional starting point only for their owner.
    const own =
      actor.role === 'student' && me.studentId && store.has(me.studentId)
        ? store.view(me.studentId, now)
        : null;
    const student = own?.record.real ? own.profile : undefined;
    const profile =
      actor.role === 'student'
        ? {
            age: student?.age,
            grade: school.roster.find((r) => r.id === actor.id)?.grade ?? student?.grade,
            interests: student?.interests ?? [],
            goals: student?.goals.map((g) => g.title) ?? [],
          }
        : undefined;
    return c.json({ view: projection(campus, actor, gst(now), profile), connection });
  }
  const route = { tag: 'manager', auth: 'custom' as const, durable: 'tx' as const };
  api.route(
    {
      ...route,
      method: 'post',
      path: '/workspace/check',
      summary: 'Ask the linked student planners for a private class workload estimate',
      body: z.strictObject({
        course: id,
        date,
        minutes: z.union([
          z.literal(30),
          z.literal(60),
          z.literal(90),
          z.literal(120),
          z.literal(150),
          z.literal(180),
        ]),
      }),
    },
    (c, { body }) => handle(c, undefined, body),
  );
  api.route({ ...route, method: 'get', path: '/workspace', summary: 'My role-scoped workspace' }, (c) =>
    handle(c),
  );
  api.route(
    { ...route, method: 'post', path: '/workspace', summary: 'Update my workspace', body: action },
    (c, { body }) => handle(c, body),
  );
  api.route(
    {
      ...route,
      method: 'post',
      path: '/workspace/sync',
      summary: 'Refresh Teams assignments as school admin',
    },
    (c) => handle(c, 'sync'),
  );
  api.route(
    { ...route, method: 'get', path: '/cron/teams', summary: 'Read assignments for connected schools' },
    async (c) => {
      if (!safeEqual(c.req.header('authorization')?.replace(/^Bearer\s+/i, ''), env.CRON_SECRET?.trim()))
        throw new HTTPException(401, { message: 'Cron authorization required.' });
      if (!api.durable || !graph) throw new HTTPException(503, { message: 'School sync is offline.' });
      let refreshed = 0;
      for (const org of schools.orgs.filter((o) => o.real && o.kind === 'school' && o.microsoft?.connected)) {
        await pull(org, c.get('deps').now());
        refreshed++;
      }
      return c.json({ refreshed });
    },
  );
}
