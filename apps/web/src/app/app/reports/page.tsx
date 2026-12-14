'use client';

import { Printer } from 'lucide-react';
import { useState } from 'react';
import { SchoolSection } from '@/components/life/gate';
import { useLoad } from '@/components/life/use-load';
import { useApp } from '@/components/providers/app-provider';
import { Button } from '@/components/ui/button';
import { Card, Muted } from '@/components/ui/card';
import { getMarks, getReports, type SharedMarks } from '@/lib/life-api';
import { firstTarget, need, targets } from '@/lib/target';
import { cn } from '@/lib/utils';

const EFFORT_AR = ['', 'يحتاج إلى بذل جهد أكبر', 'جهد مقبول', 'جهد جيد', 'جهد ممتاز'];

const loadAll = async (u: string) => {
  const [r, m] = await Promise.all([getReports(u), getMarks(u).catch(() => ({ classes: [] }) as SharedMarks)]);
  return { ...r, marks: m.classes };
};

export default function ReportsPage() {
  const { tx, locale } = useApp();
  // marks and comments load together, so the marks section never pushes the report down after it appears
  const load = useLoad(loadAll);
  const [term, setTerm] = useState<string | null>(null);
  return (
    <SchoolSection title={tx('Reports', 'التقارير')} subtitle={tx('Your marks and your teachers’ end-of-term comments. Print or save as PDF to keep a copy.', 'درجاتك وتعليقات معلميك في نهاية الفصل. اطبعها أو احفظها PDF.')}
      actions={load.data?.terms.length ? <Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" />{tx('Print or save PDF', 'طباعة أو حفظ PDF')}</Button> : undefined} load={load}>
      {(d) => {
        if (!d.terms.length) return <><Marks classes={d.marks} /><Muted>{tx('No reports yet. They appear here when your teachers publish them at the end of term.', 'لا تقارير بعد. تظهر هنا عندما ينشرها معلموك في نهاية الفصل.')}</Muted></>;
        const active = d.terms.find((t) => t.term === term) ?? d.terms.at(-1)!;
        return (
          <>
            <Marks classes={d.marks} />
            {d.terms.length > 1 && (
              <div role="tablist" className="no-print mb-4 flex gap-2">
                {d.terms.map((t) => <button key={t.term} role="tab" aria-selected={t.term === active.term} onClick={() => setTerm(t.term)} className={cn('h-10 rounded-full px-4 text-sm font-medium', t.term === active.term ? 'bg-[var(--deep)] text-white' : 'bg-surface')}>{t.term.replace('T', tx('Term ', 'الفصل '))}</button>)}
              </div>
            )}
            <Card className="print:shadow-none">
              <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
                <div>
                  <p className="eyebrow mb-2">{d.student.school}</p>
                  <h2 className="text-2xl font-medium">{d.student.name}</h2>
                  <p className="text-sm text-muted-foreground">{[d.student.grade && tx(`Grade ${d.student.grade}`, `الصف ${d.student.grade}`), d.student.section].filter(Boolean).join(' · ')}</p>
                </div>
                <p className="text-lg font-medium">{active.term.replace('T', tx('Term ', 'الفصل '))}</p>
              </header>
              <ul className="grid gap-6">
                {active.subjects.map((s) => (
                  <li key={s.classId} className="break-inside-avoid">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-medium">{s.subjectName}</h3>
                      <p className="text-xs text-muted-foreground"><bdi>{s.teacher}</bdi></p>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-surface px-3 py-1">{tx('Effort', 'الجهد')}: <b className="font-medium">{locale === 'ar' ? EFFORT_AR[s.effort] : s.effortLabel}</b></span>
                      {s.average !== null && <span className="rounded-full bg-surface px-3 py-1">{tx('Average', 'المعدل')}: <b className="font-medium tabular-nums">{s.average}%</b></span>}
                      {s.attendance !== null && <span className="rounded-full bg-surface px-3 py-1">{tx('Attendance', 'الحضور')}: <b className="font-medium tabular-nums">{s.attendance}%</b></span>}
                    </div>
                    <p dir="auto" className="mt-3 text-[0.9375rem] leading-relaxed">{s.comment}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        );
      }}
    </SchoolSection>
  );
}

/** Test and exam marks from every class whose teacher has shared them. Hidden until at least one has. */
function Marks({ classes }: { classes: SharedMarks['classes'] }) {
  const { tx } = useApp();
  if (!classes.length) return null;
  return (
    <section aria-labelledby="marks-h" className="mb-8 print:mb-6" data-testid="student-marks">
      <h2 id="marks-h" className="mb-1 text-lg font-medium">{tx('Marks', 'الدرجات')}</h2>
      <p className="mb-4 text-sm text-muted-foreground">{tx('Tests and exams your teachers have marked so far. Result is weighted the way your teacher set it up.', 'الاختبارات التي صحّحها معلموك حتى الآن. النتيجة موزونة كما حددها معلمك.')}</p>
      <div className="grid gap-4">
        {classes.map((k) => <ClassMarks key={k.id} k={k} />)}
      </div>
    </section>
  );
}

function ClassMarks({ k }: { k: SharedMarks['classes'][number] }) {
  const { tx } = useApp();
  const show = (v: number | 'AB' | 'EX' | null | undefined) => v === 'AB' ? tx('Absent', 'غائب') : v === 'EX' ? tx('Exempt', 'معفى') : v === null || v === undefined ? '–' : String(v);
  return (
    <Card className="break-inside-avoid">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-medium">{k.name}</h3>
        {k.result !== null && (
          <p className="text-sm">
            {tx('Result', 'النتيجة')}: <b className="font-medium tabular-nums">{k.result}%</b>
            {k.grade && k.scale !== 'percent' && <span className="ms-2 rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium">{tx('Grade', 'التقدير')} {k.grade}</span>}
          </p>
        )}
      </div>
      {k.columns.length ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {k.columns.map((c) => {
            const v = k.values[c.id];
            return (
              <li key={c.id} className="rounded-xl bg-surface px-3 py-2">
                <p className="truncate text-xs text-muted-foreground" title={c.group ? `${c.group} · ${c.label}` : c.label}>{c.label}</p>
                <p className={cn('text-sm font-medium tabular-nums', typeof v !== 'number' && 'text-muted-foreground')}>
                  {show(v)}{typeof v === 'number' && <span className="text-xs font-normal text-muted-foreground"> / {c.max}</span>}
                </p>
              </li>
            );
          })}
        </ul>
      ) : <Muted>{tx('No tests set up yet.', 'لا اختبارات بعد.')}</Muted>}
      <WhatDoINeed k={k} />
    </Card>
  );
}

/** Pick a target grade and see the score needed in the tests still to come (hidden once everything is marked). */
function WhatDoINeed({ k }: { k: SharedMarks['classes'][number] }) {
  const { tx } = useApp();
  const options = targets(k);
  const [target, setTarget] = useState(() => firstTarget(k));
  const r = need(k, target);
  if (r.kind === 'done' || !options.length) return null;
  const label = options.find((o) => o.pct === target)?.label ?? `${target}%`;
  const id = `target-${k.id}`;
  return (
    <div className="mt-4 rounded-xl border border-border p-3 print:hidden" data-testid="what-do-i-need">
      <div className="flex flex-wrap items-center gap-2">
        <p className="me-auto text-sm font-medium">{tx('What do I need?', 'ماذا أحتاج؟')}</p>
        <label htmlFor={id} className="text-sm text-muted-foreground">{tx('Aim for', 'هدفي')}</label>
        <select id={id} value={target} onChange={(e) => setTarget(Number(e.target.value))} className="h-11 rounded-full border border-border bg-background px-3 text-sm">
          {options.map((o) => <option key={o.pct} value={o.pct}>{k.bands.length ? `${o.label} (${o.pct}%+)` : o.label}</option>)}
        </select>
      </div>
      <p className="mt-2 text-sm" role="status">
        {r.kind === 'secured' && tx(`You have ${label} already, whatever happens in the tests still to come.`, `حصلت على ${label} مهما كانت نتائج الاختبارات القادمة.`)}
        {r.kind === 'out_of_reach' && tx(`${label} is out of reach this term: full marks in everything left would give you ${r.best}%. Pick a lower target to plan for.`, `${label} غير ممكن هذا الفصل: الدرجة الكاملة في كل ما تبقى تعطيك ${r.best}%.`)}
        {r.kind === 'need' && tx(`Score about ${r.pct}% in each test still to come:`, `احصل على نحو ${r.pct}% في كل اختبار متبقٍ:`)}
      </p>
      {r.kind === 'need' && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {r.columns.map((c) => <li key={c.id} className="rounded-full bg-surface px-3 py-1 text-xs"><span className="text-muted-foreground">{c.label}</span> <b className="font-medium tabular-nums">{c.marks} / {c.max}</b></li>)}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{tx('Worked out from your marks so far and how your teacher weights each test. Absent and exempt tests are left out.', 'محسوبة من درجاتك حتى الآن ومن أوزان معلمك لكل اختبار. الاختبارات التي غبت عنها أو أُعفيت منها لا تُحسب.')}</p>
    </div>
  );
}
