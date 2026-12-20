'use client';


import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { useData } from '@/lib/use-data';
import { Card, Empty, ErrorBox } from './ui';

interface Day {
  date: string;
  capacity: number;
  mean: number;
  percent: number;
  heavy: number;
  tests: number;
  deadlines: { id: string; name: string; count: number }[];
}
interface Grade {
  grade: number;
  students: number;
  days: Day[];
}
interface Overview {
  dates: string[];
  students: number;
  teachers: number;
  classes: number;
  reminders: number;
  sessions: number;
  demo: boolean;
  rows: Grade[];
}
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { ...options, timeZone: 'Asia/Dubai' });
const label = (date: string) => format(date, { weekday: 'short', day: 'numeric', month: 'short' });
const tint = (n: number) => n >= 100
  ? 'color-mix(in srgb,var(--danger) 16%, var(--surface))'
  : n >= 85 ? 'color-mix(in srgb,var(--warning) 12%, var(--surface))'
  : n >= 60 ? 'var(--accent-soft)' : 'var(--surface-2)';
const year = (n: number) => (n ? 'Grade ' + n : 'Ungraded');

export function WorkloadBoard({ org }: { org: string }) {
  const { data, error, loading, reload } = useData<Overview>(
    '/orgs/' + encodeURIComponent(org) + '/workload',
    'staff',
  );
  const leave = useData<{ pending: unknown[] }>('/school/leave', 'staff');
  const [cell, select] = useState<{ grade: number; date: string }>();
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Empty>Checking the next seven days…</Empty>;
  const ranked = data.rows
    .flatMap((row) => row.days.map((day) => ({ row, day })))
    .sort((a, b) => b.day.percent - a.day.percent);
  const peak = ranked[0];
  const current = ranked.find((x) => x.row.grade === cell?.grade && x.day.date === cell?.date) ?? peak;
  if (!current || !peak)
    return (
      <Card title="School workload">
        <Link href="/school/setup" className="underline">
          Add your roster to start comparing grades
        </Link>
      </Card>
    );
  const { row, day } = current;
  const alternative = row.days
    .filter(
      (d) =>
        d.date > day.date && ![0, 6].includes(new Date(d.date + 'T12:00Z').getUTCDay()) && d.percent < day.percent,
    )
    .sort((a, b) => a.percent - b.percent)[0];
  return (
    <div className="mb-6 space-y-5">
      <section className="school-summary">

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-widest text-current">
            {data.demo ? 'Demo school · ' : ''}
            {data.students} students · {data.teachers} teachers · {data.classes} classes
          </p>
          <button
            type="button"
            onClick={() => {
              void reload();
              void leave.reload();
            }}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full bg-white/85 px-3 py-2 text-sm hover:bg-white"
          >
            <RefreshCw className={'size-4 ' + (loading ? 'animate-spin' : '')} />
            Refresh
          </button>
        </div>
        <h2
          data-guide="peak"
          className="mt-7 max-w-3xl text-2xl font-medium leading-tight tracking-tight sm:text-4xl"
        >
          {peak.day.percent ? (
            <>
              {year(peak.row.grade)} has the busiest day on{' '}
              <span className="text-[var(--accent)]">{label(peak.day.date)}.</span>
            </>
          ) : (
            'No workload recorded this week.'
          )}
        </h2>
        <p className="mt-3 text-sm text-current">
          {peak.day.heavy} of {peak.row.students} students in this grade have at least 85% of their estimated time
          booked that day.
        </p>
        <div data-guide="counts" data-rows="horizontal" className="school-counts mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            [data.sessions, 'Study sessions planned', '/teacher?tab=assignments'],
            [data.reminders, 'Reminders scheduled', '/teacher?tab=assignments'],
            [
              leave.data?.pending.length ?? (leave.error ? 'Unavailable' : '…'),
              'Leave requests waiting',
              '/school/leave',
            ],
            [ranked.filter((x) => x.day.heavy > 0).length, 'Grade days with someone 85%+ booked', '#load-map'],
          ].filter(([n]) => n !== 0).map(([n, title, url]) => (
            <Link data-row="" key={title} href={String(url)} className="rounded-2xl bg-white p-4">
              <span className="flex items-center justify-between text-xl tabular-nums">
                {n}
                <ArrowUpRight className="size-4" />
              </span>
              <span className="mt-2 block text-xs text-current">{title}</span>
            </Link>
          ))}
        </div>
      </section>
      <div id="load-map" className="scroll-mt-20">
        <Card
          title="Workload by grade"
          action={
            <Link className="text-sm underline underline-offset-4" data-guide="events" href="/school/events">
              School dates
            </Link>
          }
        >
          <p className="text-sm text-[var(--text-muted)]">
            Select a day to see what is due. Each percentage is the average share of available after-school time
            already committed.
          </p>
          <div data-guide="map" className="my-5 overflow-x-auto pb-2">
            <table className="w-full min-w-[560px] table-fixed border-separate border-spacing-1 text-center text-sm">
              <thead>
                <tr>
                  <th scope="col" className="text-start">
                    Grade
                  </th>
                  {data.dates.map((date) => (
                    <th scope="col" key={date} className="pb-2 font-medium">
                      {format(date, { weekday: 'short' })}
                      <span className="block text-xs text-[var(--text-muted)]">
                        {format(date, { day: 'numeric', month: 'short' })}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody data-rows="grid">
                {data.rows.map((r) => (
                  <tr key={r.grade}>
                    <th scope="row" className="text-start font-medium">
                      {year(r.grade)}
                    </th>
                    {r.days.map((d) => {
                      const active = r.grade === row.grade && d.date === day.date;
                      return (
                        <td key={d.date}>
                          <button data-row=""
                            type="button"
                            aria-label={year(r.grade) + ', ' + label(d.date) + ', ' + d.percent + ' percent'}
                            aria-pressed={active}
                            onClick={() => select({ grade: r.grade, date: d.date })}
                            className={
                              'w-full rounded-xl py-4 text-sm font-medium tabular-nums text-[var(--text)] hover:brightness-95 ' +
                              (active ? 'outline-2 outline-offset-[-3px] outline-[var(--accent)]' : '')
                            }
                            style={{ background: tint(d.percent) }}
                          >
                            {d.percent}%
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            {[
              [0, 'Under 60%'],
              [60, '60–84%'],
              [85, '85–99%'],
              [100, '100% or more'],
            ].map(([n, title]) => (
              <span key={n} className="flex items-center gap-1.5">
                <i className="size-3 rounded" style={{ background: tint(Number(n)) }} />
                {title}
              </span>
            ))}
          </div>
          <div data-guide="detail" className="mt-6 rounded-2xl bg-[var(--surface-2)] p-5" aria-live="polite">
            <h3 className="font-medium">
              {year(row.grade)} · {label(day.date)}
            </h3>
            <p className="my-2 text-sm">
              {day.mean} of {day.capacity} minutes booked on average. {day.tests} students have a test. {day.heavy}{' '}
              have a heavy day.
            </p>
            {alternative && (
              <p className="mb-3 text-sm font-medium">
                For new work, consider {label(alternative.date)}. Its estimated load is {alternative.percent}%.
              </p>
            )}
            {day.deadlines.map((d) => (
              <Link
                key={d.id}
                href={'/teacher?tab=assignments&class=' + encodeURIComponent(d.id)}
                className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface)] p-3 text-sm hover:underline"
              >
                {d.name}
                <span className="inline-flex items-center gap-2">
                  {d.count} due <ArrowUpRight className="size-4" />
                </span>
              </Link>
            ))}
            {!day.deadlines.length && (
              <p className="mt-3 text-xs text-[var(--text-muted)]">
                No outstanding whole-class deadlines on this date.
              </p>
            )}
          </div>
          <details className="mt-4 text-xs leading-relaxed text-[var(--text-muted)]">
            <summary className="cursor-pointer font-medium">How the forecast works</summary>
            <p className="mt-2">
              The next seven days include homework spread over its working days, test preparation and known
              commitments. Capacity is four hours on school days and five and a half at weekends. These are
              planning limits, not study targets. Counts of sessions and reminders reflect scheduling records for
              the week, not deliveries or time saved. Individual calendars stay private.
            </p>
          </details>
        </Card>
      </div>
    </div>
  );
}
