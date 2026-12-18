import { describe, expect, it } from 'vitest';
import { setup } from './helpers';

const teacher = { role: 'teacher', as: 't-thomas' };
const admin = { role: 'admin', school: 'demo-school' };
const school = '/orgs/demo-school/workload';
const classroom = '/teacher/classes/cls-eng-11ab';
const path = classroom + '/deadlines?minutes=';

describe('workload forecasts', () => {
  it('limits class and school access and validates the comparison window', async () => {
    const { call } = await setup();
    expect((await call('GET', path + 45)).status).toBe(401);
    expect((await call('GET', path + 45, { ...teacher, as: 't-desai' })).status).toBe(403);
    expect((await call('GET', school, teacher)).status).toBe(403);
    expect((await call('GET', '/orgs/demo-british/workload', admin)).status).toBe(403);
    for (const q of ['9', '241', '40&due=2026-10-12', '40&start=2026-10-11', '10&due=2026-12-01'])
      expect((await call('GET', path + q, teacher)).status).toBe(400);
  });
  it('gives only class totals and includes a requested weekend deadline', async () => {
    const { call } = await setup();
    const short = (await call('GET', path + '10&due=2026-10-17', teacher)).body;
    const long = (await call('GET', path + '240&due=2026-10-17', teacher)).body;
    expect(short.total).toBe(30);
    expect(short.options).toHaveLength(6);
    expect(short.options[4].due).toBe('2026-10-17');
    for (const [i, d] of short.options.entries()) {
      expect(Object.keys(d).sort()).toEqual(['due', 'fit', 'label']);
      expect(d.fit).toBeGreaterThanOrEqual(long.options[i].fit);
    }
    expect(short.best).toBe(
      short.options.find(
        (d: { fit: number }) => d.fit === Math.max(...short.options.map((x: { fit: number }) => x.fit)),
      ).due,
    );
  });
  it('includes exams created for this grade without disclosing exam details', async () => {
    const { call } = await setup();
    const before = (await call('GET', school, admin)).body;
    for (const title of ['Exam one', 'Exam two']) {
      expect(
        (
          await call('POST', '/school/events', {
            ...admin,
            body: { title, date: '2026-10-14', kind: 'exam', grades: [11] },
          })
        ).status,
      ).toBe(201);
    }
    const after = (await call('GET', school, admin)).body;
    const grade = (result: typeof after, n: number) => result.rows.find((r: { grade: number }) => r.grade === n);
    expect(grade(after, 11).days[2].tests).toBe(grade(after, 11).students);
    expect(grade(after, 10)).toEqual(grade(before, 10));
    const forecast = (await call('GET', path + 15, teacher)).body;
    expect(forecast.options[1].fit).toBe(0);
    expect(JSON.stringify([after, forecast])).not.toContain('Exam one');
  });
  it('matches posting, aggregates real automation runs, and exposes no calendar or student details', async () => {
    const { call } = await setup();
    const before = (await call('GET', school, admin)).body;
    const forecast = (await call('GET', path + 45, teacher)).body;
    const res = await call('POST', classroom + '/assignments', {
      ...teacher,
      body: { title: 'Private title', dueDate: '2026-10-15', minutes: 45 },
    });
    const { automation } = res.body;
    expect(automation.students - automation.overloaded.length).toBe(forecast.options[2].fit);
    const after = (await call('GET', school, admin)).body;
    expect(after.sessions - before.sessions).toBe(30);
    expect(after.reminders - before.reminders).toBe(30);
    expect(after.dates).toHaveLength(7);
    expect(after.rows.find((r: { grade: number }) => r.grade === 11).days[3].deadlines).toContainEqual(
      expect.objectContaining({ id: 'cls-eng-11ab' }),
    );
    expect(JSON.stringify(after)).not.toMatch(/studentId|Private title|calendar|appId/);
  });
});

describe('staff assistant', () => {
  it('uses authorised aggregates, honours duration, and falls back without a model', async () => {
    const { call } = await setup();
    const body = { message: 'Compare deadlines for 30 minutes' };
    const answer = await call('POST', classroom + '/assistant', { ...teacher, body });
    expect(answer.body.source).toBe('rules');
    expect(answer.body.text).toMatch(/30 minutes/);
    expect(answer.body.text).not.toMatch(/Ahamed|studentId/);
    expect((await call('POST', classroom + '/assistant', { ...teacher, as: 't-desai', body })).status).toBe(403);
    expect((await call('POST', '/orgs/demo-school/assistant', { ...teacher, body })).status).toBe(403);
    expect((await call('POST', '/orgs/demo-british/assistant', { ...admin, body })).status).toBe(403);
    expect(
      (await call('POST', '/orgs/demo-school/assistant', { ...admin, body: { message: 'Busiest grade?' } })).body
        .text,
    ).toMatch(/Grade/);
    expect((await call('POST', classroom + '/assistant', { ...teacher, body: { message: '   ' } })).status).toBe(
      400,
    );
  });
});
