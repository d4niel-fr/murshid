/**
 * The marks book: each class keeps its own columns, shaped to the school's curriculum. Start from a preset (CBSE,
 * ICSE, IB MYP, British, American, UAE MoE) or from nothing, then rename, add, remove and reorder columns, set each
 * one's maximum mark and weight, and pick the grading scale. Marks are typed straight into the grid; "AB" (absent)
 * and "EX" (exempt) are allowed and leave the column out of that student's result.
 *
 *   teacher  GET  /teacher/classes/:id/marks?format=json|csv
 *            PUT  /teacher/classes/:id/marks/scheme      the columns, weights and scale
 *            PUT  /teacher/classes/:id/marks              save typed marks (any number of cells)
 *   student  GET  /student/marks                          my marks in every class, once the teacher shares them
 *
 * Results are weighted: each column counts by its weight, scaled to its maximum. A student's result uses only the
 * columns that have a mark, so a half-finished term still reads sensibly. Assignment grades from the classroom can
 * count as one more column ("Assignments average").
 */
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import type { Ctx } from '../lib/context';
import type { Api } from '../lib/router';
import { rng } from '../v1/data';
import type { RosterStudent, Stream } from './catalog';
import { toCsv } from './classroom';
import type { Staff } from './routes';
import type { SchoolStore } from './store';

export const CURRICULA = ['cbse', 'icse', 'ib', 'british', 'american', 'moe', 'custom'] as const;
export type Curriculum = (typeof CURRICULA)[number];
export const SCALES = ['percent', 'cbse', 'ib', 'gcse', 'letter'] as const;
export type Scale = (typeof SCALES)[number];
export const KINDS = ['test', 'exam', 'project', 'homework', 'practical', 'other'] as const;

const colId = z.string().regex(/^[a-z0-9-]{1,40}$/, 'column ids are lowercase letters, digits and -');
export const Column = z.object({
  id: colId,
  label: z.string().trim().min(1).max(40),
  max: z.number().positive().max(1000),
  weight: z.number().min(0).max(100),
  kind: z.enum(KINDS).default('test'),
  /** the term or period it belongs to, e.g. "Term 1" (groups the header) */
  group: z.string().trim().max(30).default(''),
});
export type MarkColumn = z.output<typeof Column>;
export const Scheme = z.object({
  curriculum: z.enum(CURRICULA),
  scale: z.enum(SCALES),
  columns: z.array(Column).max(40).refine((cs) => new Set(cs.map((c) => c.id)).size === cs.length, 'two columns share an id'),
  /** count the classroom's assignment grades as one more column */
  assignments: z.object({ include: z.boolean(), weight: z.number().min(0).max(100) }).default({ include: false, weight: 0 }),
  /** students (and parents) can see their marks and result */
  shared: z.boolean().default(false),
});
export type MarkScheme = z.output<typeof Scheme> & { updatedAt?: string; updatedBy?: string };
export type MarkValue = number | 'AB' | 'EX' | null;
const Value = z.union([z.number().min(0).max(1000), z.literal('AB'), z.literal('EX'), z.null()]);
export const Cells = z.object({
  cells: z.array(z.object({ studentId: z.string().min(1).max(80), columnId: colId, value: Value })).min(1).max(2000),
});

const col = (id: string, label: string, max: number, weight: number, kind: MarkColumn['kind'], group = ''): MarkColumn => ({ id, label, max, weight, kind, group });

/** Starting points per curriculum: every column can be renamed, removed or reweighted afterwards. */
export const PRESETS: Record<Curriculum, { name: string; scale: Scale; columns: MarkColumn[] }> = {
  cbse: {
    name: 'CBSE', scale: 'cbse', columns: [
      col('mt1', 'Monthly Test 1', 25, 5, 'test', 'Term 1'), col('mt2', 'Monthly Test 2', 25, 5, 'test', 'Term 1'), col('pt1', 'PT 1', 40, 10, 'test', 'Term 1'),
      col('half-yearly', 'Half Yearly', 80, 25, 'exam', 'Term 1'), col('mt3', 'Monthly Test 3', 25, 5, 'test', 'Term 2'), col('pt2', 'PT 2', 40, 10, 'test', 'Term 2'),
      col('final', 'Annual Exam', 80, 40, 'exam', 'Term 2'),
    ],
  },
  icse: {
    name: 'ICSE', scale: 'percent', columns: [
      col('ut1', 'Unit Test 1', 25, 10, 'test', 'Term 1'), col('half-yearly', 'Half Yearly', 80, 30, 'exam', 'Term 1'), col('ut2', 'Unit Test 2', 25, 10, 'test', 'Term 2'),
      col('project', 'Project', 20, 10, 'project', 'Term 2'), col('final', 'Final Exam', 80, 40, 'exam', 'Term 2'),
    ],
  },
  ib: {
    name: 'IB MYP', scale: 'ib', columns: [
      col('crit-a', 'Criterion A', 8, 25, 'other'), col('crit-b', 'Criterion B', 8, 25, 'other'), col('crit-c', 'Criterion C', 8, 25, 'other'), col('crit-d', 'Criterion D', 8, 25, 'other'),
    ],
  },
  british: {
    name: 'British (GCSE / IGCSE)', scale: 'gcse', columns: [
      col('autumn', 'Autumn Assessment', 100, 15, 'test', 'Autumn'), col('spring', 'Spring Assessment', 100, 15, 'test', 'Spring'), col('coursework', 'Coursework', 50, 20, 'project', 'Spring'),
      col('mock', 'Mock Exam', 100, 20, 'exam', 'Spring'), col('final', 'Summer Exam', 100, 30, 'exam', 'Summer'),
    ],
  },
  american: {
    name: 'American', scale: 'letter', columns: [
      col('homework', 'Homework', 100, 15, 'homework'), col('quizzes', 'Quizzes', 100, 15, 'test'), col('tests', 'Unit Tests', 100, 30, 'test'),
      col('projects', 'Projects', 100, 15, 'project'), col('final', 'Final Exam', 100, 25, 'exam'),
    ],
  },
  moe: {
    name: 'UAE Ministry of Education', scale: 'percent', columns: [
      col('t1', 'Term 1 Assessment', 100, 20, 'test', 'Term 1'), col('t2', 'Term 2 Assessment', 100, 20, 'test', 'Term 2'), col('project', 'Projects', 100, 20, 'project'),
      col('t3', 'Term 3 Assessment', 100, 10, 'test', 'Term 3'), col('final', 'Final Exam', 100, 30, 'exam', 'Term 3'),
    ],
  },
  custom: { name: 'Custom', scale: 'percent', columns: [] },
};

/** Lowest whole percentage for each grade, best grade first. Students see these too, to pick a target. */
export const BANDS: Record<Exclude<Scale, 'percent'>, [number, string][]> = {
  cbse: [[91, 'A1'], [81, 'A2'], [71, 'B1'], [61, 'B2'], [51, 'C1'], [41, 'C2'], [33, 'D'], [0, 'E']],
  ib: [[80, '7'], [70, '6'], [60, '5'], [50, '4'], [40, '3'], [25, '2'], [0, '1']],
  gcse: [[90, '9'], [80, '8'], [70, '7'], [60, '6'], [50, '5'], [40, '4'], [30, '3'], [20, '2'], [0, '1']],
  letter: [[93, 'A'], [90, 'A-'], [87, 'B+'], [83, 'B'], [80, 'B-'], [77, 'C+'], [73, 'C'], [70, 'C-'], [60, 'D'], [0, 'F']],
};

/** The grade for a percentage on each scale. */
export function gradeFor(pct: number, scale: Scale): string {
  const p = Math.round(pct);
  if (scale === 'percent') return `${p}%`;
  return BANDS[scale].find(([min]) => p >= min)![1];
}

/** Weighted result over the columns that have a number; null when nothing is marked yet. */
export function resultOf(scheme: Pick<MarkScheme, 'columns' | 'assignments'>, value: (c: MarkColumn) => MarkValue, assignmentsPct: number | null): number | null {
  let got = 0; let weight = 0;
  for (const c of scheme.columns) {
    const v = value(c);
    if (typeof v !== 'number' || c.weight <= 0) continue;
    got += (Math.min(v, c.max) / c.max) * c.weight; weight += c.weight;
  }
  if (scheme.assignments.include && scheme.assignments.weight > 0 && assignmentsPct !== null) { got += (assignmentsPct / 100) * scheme.assignments.weight; weight += scheme.assignments.weight; }
  return weight ? Math.round((got / weight) * 1000) / 10 : null;
}

export class MarkBook {
  /** class -> its columns and scale */
  schemes: Record<string, MarkScheme> = {};
  /** class -> column -> roster student -> mark (an explicit null means "cleared", over a demo mark) */
  marks: Record<string, Record<string, Record<string, MarkValue>>> = {};
}

/** Demo classes start on the CBSE preset with the first three tests marked, so the grid is never empty. */
const DEMO_DONE = new Set(['mt1', 'mt2', 'pt1']);
function demoMark(st: RosterStudent, streamId: string, c: MarkColumn): MarkValue {
  const r = rng(`${st.seed ?? st.id}|mark|${streamId}|${c.id}`);
  if (r() < 0.03) return 'AB';
  const pct = Math.max(0.2, Math.min(1, 0.42 + st.ability * 0.5 + (r() - 0.5) * 0.22));
  return Math.round(pct * c.max * 2) / 2;
}

interface Helpers {
  staff: (c: Ctx) => Promise<Staff>;
  classOf: (s: Staff, id: string) => Stream;
  today: (c: Ctx) => string;
  /** each student's assignment average in this class (from the classroom gradebook) */
  averages: (st: Stream, day: string) => Map<string, { average: number | null; missing: number }>;
  /** the signed-in student (or the demo student) */
  pupil: (c: Ctx) => Promise<{ r: RosterStudent; now: Date }>;
}

export function registerMarks(api: Api, schools: SchoolStore, h: Helpers) {
  // read through the store each time: loading saved state replaces the whole object
  const book = () => schools.markbook;
  const isDemo = (st: Stream) => !schools.org(st.orgId)?.real;
  const schemeOf = (st: Stream): MarkScheme | null => book().schemes[st.id]
    ?? (isDemo(st) ? { curriculum: 'cbse', scale: 'cbse', columns: PRESETS.cbse.columns, assignments: { include: false, weight: 0 }, shared: true } : null);
  const membersOf = (st: Stream) => (schools.members[st.id] ?? []).map((id) => schools.roster.find((x) => x.id === id)).filter((x): x is RosterStudent => Boolean(x)).sort((a, b) => a.name.localeCompare(b.name));
  const valueOf = (st: Stream, m: RosterStudent, c: MarkColumn): MarkValue => {
    const saved = book().marks[st.id]?.[c.id];
    if (saved) return m.id in saved ? saved[m.id] ?? null : null;
    return isDemo(st) && DEMO_DONE.has(c.id) ? demoMark(m, st.id, c) : null;
  };
  const sheet = (st: Stream, day: string) => {
    const scheme = schemeOf(st);
    const avg = h.averages(st, day);
    const students = membersOf(st).map((m) => {
      const values = Object.fromEntries((scheme?.columns ?? []).map((c) => [c.id, valueOf(st, m, c)]));
      const assignments = avg.get(m.id)?.average ?? null;
      const result = scheme ? resultOf(scheme, (c) => values[c.id] ?? null, assignments) : null;
      return { id: m.id, name: m.name, section: m.section, values, assignments, result, grade: result === null || !scheme ? null : gradeFor(result, scheme.scale) };
    });
    const stats = (scheme?.columns ?? []).map((c) => {
      const nums = students.map((s) => s.values[c.id]).filter((v): v is number => typeof v === 'number');
      return { id: c.id, marked: nums.length, average: nums.length ? Math.round((nums.reduce((t, v) => t + v, 0) / nums.length) * 10) / 10 : null, high: nums.length ? Math.max(...nums) : null, low: nums.length ? Math.min(...nums) : null };
    });
    return { scheme, students, stats };
  };

  api.route({ method: 'get', path: '/teacher/classes/:id/marks', tag: 'classroom', auth: 'custom', query: z.object({ format: z.enum(['json', 'csv']).default('json') }), summary: 'The class marks book: columns, every student’s marks, weighted result and grade' },
    async (c, { query }) => {
      const s = await h.staff(c); const st = h.classOf(s, c.req.param('id')!);
      const { scheme, students, stats } = sheet(st, h.today(c));
      if ((query as { format: string }).format === 'csv') {
        const cols = scheme?.columns ?? [];
        const head = ['Student', 'Section', ...cols.map((x) => `${x.label} (/${x.max})`), ...(scheme?.assignments.include ? ['Assignments %'] : []), 'Result %', 'Grade'];
        const rows = students.map((r) => [r.name, r.section, ...cols.map((x) => r.values[x.id] ?? ''), ...(scheme?.assignments.include ? [r.assignments ?? ''] : []), r.result ?? '', r.grade ?? '']);
        return new Response(toCsv([head, ...rows]), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${st.id}-marks.csv"` } });
      }
      return c.json({
        class: { id: st.id, name: st.name }, scheme, students, stats,
        presets: CURRICULA.map((id) => ({ id, name: PRESETS[id].name, scale: PRESETS[id].scale, columns: PRESETS[id].columns })),
      });
    });

  api.route({ method: 'put', path: '/teacher/classes/:id/marks/scheme', tag: 'classroom', auth: 'custom', body: Scheme, summary: 'Set the columns (labels, maximum marks, weights), the grading scale and whether students see their marks' },
    async (c, { body }) => {
      const s = await h.staff(c); const st = h.classOf(s, c.req.param('id')!);
      const b = body as z.output<typeof Scheme>;
      const kept = new Set(b.columns.map((x) => x.id));
      for (const id of Object.keys(book().marks[st.id] ?? {})) if (!kept.has(id)) delete book().marks[st.id]![id];
      book().schemes[st.id] = { ...b, updatedAt: c.get('deps').now().toISOString(), updatedBy: s.role === 'teacher' ? s.teacher.name : 'School office' };
      return c.json(sheet(st, h.today(c)));
    });

  api.route({ method: 'put', path: '/teacher/classes/:id/marks', tag: 'classroom', auth: 'custom', body: Cells, summary: 'Save marks: any number of cells (a number, AB for absent, EX for exempt, or null to clear)' },
    async (c, { body }) => {
      const s = await h.staff(c); const st = h.classOf(s, c.req.param('id')!);
      const scheme = schemeOf(st);
      if (!scheme) throw new HTTPException(409, { message: 'set up the columns first', cause: { code: 'no_scheme' } });
      const members = new Set(schools.members[st.id] ?? []);
      const cols = new Map(scheme.columns.map((x) => [x.id, x]));
      const b = body as z.output<typeof Cells>;
      const bad = b.cells.flatMap((x, i) => {
        const cc = cols.get(x.columnId);
        if (!cc) return [{ path: `cells.${i}.columnId`, message: 'no such column' }];
        if (!members.has(x.studentId)) return [{ path: `cells.${i}.studentId`, message: 'not in this class' }];
        if (typeof x.value === 'number' && x.value > cc.max) return [{ path: `cells.${i}.value`, message: `${cc.label} is out of ${cc.max}` }];
        return [];
      });
      if (bad.length) throw new HTTPException(400, { message: bad[0]!.message, cause: bad });
      // a demo class saved for the first time keeps its columns
      if (!book().schemes[st.id]) book().schemes[st.id] = { ...scheme };
      for (const x of b.cells) {
        const per = ((book().marks[st.id] ??= {})[x.columnId] ??= {});
        // first edit to a demo column: keep the other demo marks in it
        if (isDemo(st) && DEMO_DONE.has(x.columnId) && Object.keys(per).length === 0) for (const m of membersOf(st)) per[m.id] = demoMark(m, st.id, cols.get(x.columnId)!);
        per[x.studentId] = x.value;
      }
      return c.json(sheet(st, h.today(c)));
    });

  api.route({ method: 'get', path: '/student/marks', tag: 'classroom', auth: 'custom', summary: 'My marks in every class whose teacher shares them' },
    async (c) => {
      const { r, now } = await h.pupil(c);
      const day = now.toISOString().slice(0, 10);
      const classes = schools.streams.filter((st) => (schools.members[st.id] ?? []).includes(r.id)).flatMap((st) => {
        const scheme = schemeOf(st);
        if (!scheme?.shared) return [];
        const me = sheet(st, day).students.find((x) => x.id === r.id);
        if (!me) return [];
        return [{
          id: st.id, name: st.name, scale: scheme.scale,
          // weights and bands let the student work out what they need in the marks still to come
          columns: scheme.columns.map((x) => ({ id: x.id, label: x.label, max: x.max, group: x.group, weight: x.weight })),
          assignments: { include: scheme.assignments.include, weight: scheme.assignments.weight, pct: me.assignments },
          bands: scheme.scale === 'percent' ? [] : BANDS[scheme.scale],
          values: me.values, result: me.result, grade: me.grade,
        }];
      });
      return c.json({ classes });
    });
}
