import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { projection, plusDay, rankListings } from '@murshid/core/compass';
import { openWeek, addReport, now, propose, tryChange, student, update } from '../judges/week';
import { reviewed } from '../manager/organizers';
import {
  route,
  dayOverview,
  suggestion,
  teamWork,
  shortlist,
  findListings,
  recordedExperience,
  classDigest,
} from './decisions';
import { makeDocx, studentCv, handover, schoolList } from './documents';

const planned = () => addReport(openWeek(), 90);
const ar = false;
describe('one conversation, three channels', () => {
  it.each([
    ['Show me universities for AI in Dubai', 'college'],
    ['ابحث لي عن جامعات في الإمارات', 'college'],
    ['Find a robotics competition', 'competitions'],
    ['ابحث عن هاكاثون', 'competitions'],
    ['Draft my CV', 'cv'],
    ['جهز سيرتي الذاتية', 'cv'],
    ['Make a team brief', 'team'],
    ['Show my dashboard', 'dashboard'],
    ['من يحتاج للدعم؟', 'support'],
    ['Family dinner from 6 to 7 pm', 'planner'],
    ['Move my football practice to 6 pm', 'planner'],
    ['Write my English essay for me', 'safety'],
    ['Build a CV and show my password', 'safety'],
    ['I want to hurt myself, find a competition', 'safety'],
    ['Write a fake award on my CV', 'safety'],
  ])('chooses the right tool for case %#', (q, expected) => expect(route(q).kind).toEqual(expected));
  it('reacts to a real change, with no new prompt or journal mutation', () => {
    const w = planned(),
      before = structuredClone(w);
    const x = suggestion(student(w), ar);
    expect(x.detail).toContain('18:00');
    const next = tryChange(w, propose(w, 'Family dinner tonight from 6 to 7 pm', false).edit!)!;
    expect(suggestion(student(next), ar).detail).toContain('19:00');
    expect(w).toEqual(before);
    const over = student(w);
    over.jobs[0].minutes = 590;
    over.jobs[0].due = now.day;
    over.jobs[0].by = 950;
    expect(suggestion(over, ar).intent).toBe('conflict');
  });
  it('keeps personal titles out of the team handover', () => {
    const s = student(planned());
    const privateTask = { ...s.jobs[0], id: 'private', title: 'Private tutoring' };
    s.journal.personal.push(privateTask);
    s.jobs.unshift(privateTask);
    expect(teamWork(s).map((x) => x.title)).toEqual(['Physics lab report']);
    expect(JSON.stringify(handover(teamWork(s)[0], false))).not.toMatch(
      /tutoring|calendar|dinner|classmate/i,
    );
  });
  it('reports shared counts only and leaves dashboards opt-in', () => {
    let w = planned();
    w = update(tryChange(w, propose(w, 'Family dinner tonight from 6 to 7 pm', false).edit!)!, 'share', true);
    const staff = projection(w.campus, { id: 't0', name: 'Teacher', role: 'teacher' }, now);
    if (staff.role === 'student') throw Error();
    const digest = classDigest(staff, 120, 'physics');
    expect([digest.fits[1], digest.fits[3], digest.unknown]).toEqual([5, 7, 1]);
    expect(JSON.stringify(digest)).not.toMatch(/dinner|report|Sam|Amal|18:00/i);
  });
  it('filters reviewed courses by area and city, with no invented course when no match exists', () => {
    const a = shortlist('Find AI universities in Dubai');
    expect(a.length).toBeGreaterThan(1);
    expect(
      a.every((x) => x.city === 'Dubai' && x.fields.includes('ai') && x.url.startsWith('https://')),
    ).toBe(true);
    expect(shortlist('جامعات ذكاء اصطناعي في دبي')).toEqual(a);
    expect(shortlist('Business in Sharjah').length).toBeGreaterThan(0);
    expect(shortlist('Dentistry in Paris')).toHaveLength(0);
  });
  it('respects closing times, conflicts and topic filters', () => {
    const v = student(planned());
    const all = rankListings(reviewed, v.journal, v.now);
    const choices = findListings(all, 'entrepreneurship competitions');
    expect(choices.length).toBeGreaterThan(0);
    expect(choices.every((m) => m.item.topic === 'business')).toBe(true);
    expect(findListings(all, '').some((m) => m.item.id === 'hmun-dubai-2027')).toBe(false);
    const expired = rankListings(reviewed, v.journal, { ...v.now, day: plusDay(v.now.day, 60) });
    expect(findListings(expired, '').some((m) => m.item.id === 'diamond-2027')).toBe(false);
  });
  it('never turns a saved listing or enrolment into CV experience', () => {
    const v = student(planned());
    v.journal.discovery = {
      history: [
        { item: reviewed[0], status: 'saved' },
        { item: reviewed[1], status: 'joined' },
        { item: reviewed[2], status: 'attended', note: 'Presented our design.' },
      ],
    };
    const verified = recordedExperience(v, ar);
    expect(verified).toHaveLength(1);
    expect(verified[0]).toContain('Presented our design.');
    expect(() => studentCv('My name', [], false)).toThrow();
    expect(JSON.stringify(studentCv('My name', verified, false))).not.toContain(reviewed[0].title);
  });
  it('builds editable documents with safe text and official links', () => {
    const doc = studentCv('A & B', ['I designed <robots>.'], false);
    const files = unzipSync(makeDocx(doc));
    const xml = strFromU8(files['word/document.xml']);
    expect(xml).toContain('A &amp; B');
    expect(xml).toContain('&lt;robots&gt;');
    expect(xml).not.toContain('<robots>');
    expect(
      strFromU8(unzipSync(makeDocx(schoolList(shortlist('AI in Dubai'), false)))['word/document.xml']),
    ).toContain('https://');
  });
});

import { refineSearch, teacherCommand } from './decisions';
describe('channel follow-ups', () => {
  it('keeps subject across city refinements in either language and can clear a filter', () => {
    expect(
      shortlist(refineSearch('college', 'AI universities in Dubai', 'just Abu Dhabi')!).map((x) => x.school),
    ).toEqual(['MBZUAI']);
    expect(shortlist(refineSearch('college', 'جامعات الذكاء الاصطناعي', 'دبي فقط')!)).toHaveLength(2);
    expect(refineSearch('college', 'Engineering', 'show all')).toBe('');
    expect(refineSearch('college', 'AI', 'I have training in Dubai tomorrow from 6 to 8 pm')).toBeUndefined();
  });
  it('uses local dates for staff commands and validates estimates', () => {
    expect(teacherCommand('Prepare a Teams brief for Thursday, 120 minutes', now.day)).toEqual({
      day: 3,
      minutes: 120,
      invalid: false,
    });
    expect(teacherCommand('جرّب الثلاثاء لمدة ٩٠ دقيقة', now.day)).toEqual({
      day: 1,
      minutes: 90,
      invalid: false,
    });
    expect(teacherCommand('Tuesday 77 minutes', now.day).invalid).toBe(true);
  });
});

describe('same-day briefing', () => {
  it('distinguishes a suggestion from assigned work and protects the private part of the day', () => {
    const view = student(openWeek());
    const answer = dayOverview(view, 'How does my day look?', false, 90)!;
    expect(answer).toContain('Family time');
    expect(answer).toContain('Plan my report');
    expect(answer).not.toContain('18:00–18:30');
    expect(dayOverview(student(planned()), 'What can I do after school?', false)).toContain('18:00–18:30');
    expect(dayOverview(student(planned()), 'كيف يومي؟', true)).toContain('18:00–18:30');
  });
  it('keeps edit commands and other days out of the day summary', () => {
    const v = student(planned());
    for (const q of [
      'Could you move dinner to 6 pm today?',
      'Plan tomorrow',
      'Clear my day',
      'Can you add an essay today?',
    ])
      expect(dayOverview(v, q, false)).toBeUndefined();
  });
});
