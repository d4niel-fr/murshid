'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Plus } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { PageHeader, MicrosoftMark, useSession } from '@/components/shell';
import { DeadlineCompare } from '@/components/deadline-compare';
import { AssignmentsTable, PostAssignmentForm } from '@/components/assignments';
import { ClassStreamPanel } from '@/components/stream';
import { Delegation, HomeworkTiming, ProgressTable, SummaryStats, TodayStrip, WeeklyReports } from '@/components/teacher';
import { Button, cn, Empty, ErrorBox, Modal, Tabs } from '@/components/ui';
import { getSession } from '@/lib/api';
import { useData } from '@/lib/use-data';

/* eslint-disable @typescript-eslint/no-explicit-any */

const TABS = [
  { id: 'progress', label: 'Class progress' },
  { id: 'delegate', label: 'Who needs what' },
  { id: 'timing', label: 'Best day for homework' },
  { id: 'weekly', label: 'Weekly reports' },
  { id: 'assignments', label: 'Assignments' },
  { id: 'stream', label: 'Class stream' },
];

function TeacherPortal() {
  const router = useRouter();
  const session = useSession();
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState('progress');
  const [classId, setClassId] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number>(45);
  const [week, setWeek] = useState<'current' | 'last'>('current');
  const [posting, setPosting] = useState<null | { setDate: string; dueDate: string }>(null);
  const [suggested, setSuggested] = useState<string | null>(null);
  const [posted, setPosted] = useState<any>(null);

  useEffect(() => {
    if (!getSession()) { router.replace('/login'); return; }
    const p = new URLSearchParams(window.location.search);
    if (p.get('tab')) setTab(p.get('tab')!);
    if (p.get('class')) setClassId(p.get('class'));
    setReady(true);
  }, [router]);
  const switchTab = (id: string) => { setTab(id); const u = new URL(window.location.href); u.searchParams.set('tab', id); window.history.replaceState(null, '', u); };
  const pickClass = (id: string) => { setClassId(id); setSuggested(null); setPosted(null); setMinutes(45); const u = new URL(window.location.href); u.searchParams.set('class', id); window.history.replaceState(null, '', u); };

  const me = useData<any>(ready ? '/teacher/me' : null, 'staff');
  const cls = classId ?? me.data?.classes?.[0]?.id ?? null;
  const report = useData<any>(cls ? `/teacher/classes/${cls}/report` : null, 'staff');
  const rec = useData<any>(cls && tab === 'delegate' ? `/teacher/classes/${cls}/recommendations` : null, 'staff');
  const timing = useData<any>(cls ? `/teacher/classes/${cls}/homework-timing${minutes ? `?minutes=${minutes}` : ''}` : null, 'staff');
  const weekly = useData<any>(cls && tab === 'weekly' ? `/teacher/classes/${cls}/weekly-reports?week=${week}` : null, 'staff');
  const inbox = useData<any>(ready ? '/teacher/inbox' : null, 'staff');
  const assignments = useData<any>(cls && tab === 'assignments' ? `/teacher/classes/${cls}/assignments` : null, 'staff');

  if (!ready || !session) return <Empty>Loading…</Empty>;
  const c = me.data?.classes?.find((x: any) => x.id === cls);
  const t = me.data?.teacher;
  const today: string = me.data?.today ?? '';
  const openPost = (setDate?: string, dueDate?: string) => setPosting({ setDate: setDate ?? today, dueDate: dueDate ?? suggested ?? timing.data?.best?.due ?? '' });
  const goTab = (id: string) => { switchTab(id); requestAnimationFrame(() => document.getElementById('class-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };

  return (
    <>
      <PageHeader
        title={t ? <span>{t.name} <span className="font-normal text-[var(--text-muted)]">&middot; {c?.name ?? ''}</span></span> : 'My classes'}
        sub={me.data ? <span className="inline-flex flex-wrap items-center gap-x-2">{me.data.org.name} &middot; {c?.students ?? 0} students{me.data.org.microsoft?.connected && <> &middot; <span className="inline-flex items-center gap-1"><MicrosoftMark className="size-3" />Teams classes sync</span></>}</span> : null}
        action={<Button data-guide="post" onClick={() => openPost()} disabled={!cls || !c || !today}><Plus className="size-4" />Post assignment</Button>} />
      {(me.data?.classes?.length ?? 0) > 1 && (
        <div data-guide="classes" data-rows="horizontal" role="tablist" aria-label="Your classes" className="tabs-scroll -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {me.data.classes.map((x: any) => (
            <button data-class={x.id} key={x.id} data-row="" role="tab" aria-selected={x.id === cls} onClick={() => pickClass(x.id)}
              className={cn('flex shrink-0 flex-col items-start rounded-[18px] border px-4 py-2.5 text-start transition-colors duration-150 active:scale-[0.98]',
                x.id === cls ? 'border-[var(--deep)] bg-[var(--deep)] text-white' : 'border-[var(--border)] hover:border-[var(--text)]')}>
              <span className="text-[13.5px] font-medium">{x.name}</span>
              <span className={cn('text-xs', x.id === cls ? 'text-white/65' : 'text-[var(--text-muted)]')}>{x.students} students</span>
            </button>
          ))}
        </div>
      )}
      <ErrorBox error={me.error ?? report.error} />
      {posted && (
        <div className="mb-4 flex items-start gap-3 rounded-[var(--radius)] border border-[color-mix(in_oklab,var(--success)_35%,var(--border))] bg-[color-mix(in_oklab,var(--success)_8%,var(--surface))] p-3.5 text-sm" role="status">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--success)]" />
          <div className="min-w-0 flex-1">
            <div><span className="font-medium">&ldquo;{posted.assignment.title}&rdquo; assigned to {posted.students} students</span>{posted.assignment.format === 'form' ? ' as a Murshid form' : posted.assignment.format === 'google_form' ? ' with its Google Form' : posted.assignment.format === 'microsoft_form' ? ' with its Microsoft Form' : ''}, due {posted.assignment.dueLabel}.</div>
            {posted.automation && (
              <div className="mt-1 text-[var(--text-muted)]">
                Murshid scheduled {posted.automation.replanned} study sessions and {posted.automation.reminders} reminders. Added to {posted.automation.inApp} linked {posted.automation.inApp === 1 ? 'planner' : 'planners'}.
                {posted.automation.overloaded.length>0 && <button type="button" className="ms-2 font-medium underline" onClick={()=>goTab('delegate')}>{posted.automation.overloaded.length} may need extra support</button>}
              </div>
            )}
          </div>
        </div>
      )}
      {cls&&c&&today&&<DeadlineCompare key={cls+':'+(posted?.assignment.id??'')} classId={cls} start={today} minutes={minutes} onMinutes={setMinutes} onBest={setSuggested} onDue={(due) => openPost(today, due)}/>}
      {/* hold the space of the two blocks below while the report loads, so the tabs do not jump down */}
      {!report.data && !report.error && <div aria-hidden><div className="skeleton mb-5 h-[314px] rounded-[var(--radius)] lg:h-[147px]" /><div className="skeleton mb-6 h-[463px] rounded-[var(--radius-band)] lg:h-[235px]" /></div>}
      {report.data && <TodayStrip s={report.data.summary} best={timing.data?.best} inbox={inbox.data ? inbox.data.total : null} onHelp={() => goTab('delegate')} onPost={(s, d) => openPost(s, d)} onWeekly={() => goTab('weekly')} />}
      {report.data && <details className="mb-5"><summary className="mb-2 cursor-pointer text-sm font-medium">Weekly class statistics</summary><SummaryStats s={report.data.summary} /></details>}
      <div data-guide="class-tools" id="class-tabs" className="mb-4 scroll-mt-24"><Tabs tabs={TABS} active={tab} onChange={switchTab} /></div>
      <div key={`${tab}-${cls}`} className="enter">

      {tab === 'progress' && (report.data ? <ProgressTable report={report.data} subjectName={c?.subjectName ?? ''} classId={cls ?? undefined} /> : <Empty>Loading the class picture…</Empty>)}
      {tab === 'delegate' && (rec.data ? <Delegation rec={rec.data} /> : <Empty>Working out groups…</Empty>)}
      {tab === 'timing' && (timing.data ? <HomeworkTiming t={timing.data} minutes={minutes} onMinutes={setMinutes} onUse={(s, d) => openPost(s, d)} /> : <Empty>Checking everyone&rsquo;s week…</Empty>)}
      {tab === 'weekly' && (weekly.data ? <WeeklyReports w={weekly.data} week={week} onWeek={setWeek} /> : <Empty>Loading reports…</Empty>)}
      {tab === 'stream' && cls && <ClassStreamPanel key={cls} classId={cls} />}
      {tab === 'assignments' && (assignments.error ? <ErrorBox error={assignments.error} /> : <AssignmentsTable items={assignments.data?.items ?? null} loading={assignments.loading} classId={cls!} onPost={() => openPost()} />)}
      </div>

      <Modal open={posting !== null} title={`Post an assignment \u00b7 ${c?.name ?? ''}`} onClose={() => setPosting(null)} wide>
        {posting && <PostAssignmentForm classId={cls!} initial={posting} minutes={minutes} best={timing.data?.minutes === minutes ? timing.data.best : undefined} students={report.data?.students}
          onDone={(r) => { setPosting(null); setPosted(r); void report.reload(); void timing.reload(); void assignments.reload(); switchTab('assignments'); }} />}
      </Modal>
      {session.demo && <p className="mt-6 text-[11px] text-[var(--text-muted)]">Synthetic students. Every number is worked out from the class&rsquo;s seeded work, tests and activities with fixed rules (see &ldquo;How this is worked out&rdquo;). <Link href="/school" className="underline">School overview</Link></p>}
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<Empty>Loading…</Empty>}><TeacherPortal /></Suspense>;
}
