'use client';

import { Clay } from '@murshid/design/learning';
import { useEffect, useState } from 'react';
import { ArrowRight, CalendarCheck2 } from 'lucide-react';
import { api } from '@/lib/api';

type Forecast = { total: number; options: { due: string; label: string; fit: number }[]; best: string | null };
type Props = {
  classId: string;
  start: string;
  minutes: number;
  due?: string;
  onDue: (date: string) => void;
  onBest?: (date: string | null) => void;
  onMinutes?: (n: number) => void;
};
export function DeadlineCompare({ classId, start, minutes, due, onDue, onMinutes, onBest }: Props) {
  const [result, setResult] = useState<{ path: string; data?: Forecast; error?: string }>();
  const path =
    '/teacher/classes/' +
    encodeURIComponent(classId) +
    '/deadlines?' +
    new URLSearchParams({ start, minutes: String(minutes), ...(due ? { due } : {}) });
  const valid = start && (!due || due > start) && Number.isInteger(minutes) && minutes >= 10 && minutes <= 240;
  useEffect(() => {
    if (!valid) return;
    let active = true;
    const timer = setTimeout(() => {
      api<Forecast>(path, { as: 'staff' })
        .then((data) => {
          if (active) setResult({ path, data });
        })
        .catch((err) => {
          if (active) setResult({ path, error: err.message });
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, valid]);
  const forecast = result?.path === path ? result.data : undefined;
  useEffect(() => {
    onBest?.(forecast?.best ?? null);
  }, [forecast, onBest]);
  const dashboard = !!onMinutes;
  const selected = forecast?.options.find((d) => d.due === (due || forecast.best));
  const compact = !dashboard;
  if (!valid) return null;
  return (
    <section
      aria-label="Compare deadlines"
      className={dashboard ? 'teacher-summary mb-5' : 'rounded-2xl bg-[var(--surface-2)] p-4'}
    >
      {dashboard && <Clay name="dates" size={134} />}
      <div className="deadline-title flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-medium">
          <CalendarCheck2 className="size-5" />
          {dashboard ? 'If you assign today' : 'Compare deadlines'}
        </h2>
        {onMinutes && (
          <div data-guide="minutes" className="flex flex-wrap gap-1.5">
            {[15, 30, 45, 60].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={n === minutes}
                onClick={() => onMinutes(n)}
                className={
                  'rounded-full px-3 py-2 text-xs font-medium ' +
                  (n === minutes ? 'bg-[#253451] text-white' : 'bg-white/75 hover:bg-white')
                }
              >
                {n} min
              </button>
            ))}
          </div>
        )}
      </div>
      {!forecast ? (
        <div role="status" className="mt-3 text-sm">
          {(result?.path === path && result.error) || 'Checking class workload…'}
        </div>
      ) : !forecast.total ? (
        <p className="mt-3 text-sm">Add students to this class to compare deadlines.</p>
      ) : (
        <>
          <p
            aria-live="polite"
            className={
              dashboard
                ? 'deadline-copy mt-4 text-xl font-medium leading-tight tracking-tight sm:text-2xl'
                : 'mt-3 text-sm'
            }
          >
            {selected && (
              <>
                For {selected.label},{' '}
                <strong>
                  {selected.fit} of {forecast.total}
                </strong>{' '}
                students could fit in {minutes} minutes of work.
              </>
            )}
            {!selected && 'Choose a deadline to see how many students have room.'}
          </p>
          <div
            data-guide={dashboard ? 'dates' : undefined}
            className={
              'date-row mt-5 grid grid-cols-2 gap-2 ' +
              (forecast.options.length === 6 ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-5')
            }
          >
            {forecast.options.map((option) => {
              const active = option.due === (due || forecast.best);
              return (
                <button
                  type="button"
                  key={option.due}
                  onClick={() => onDue(option.due)}
                  aria-label={
                    (dashboard ? 'Draft for ' : 'Choose ') +
                    option.label +
                    ', ' +
                    option.fit +
                    ' of ' +
                    forecast.total +
                    ' students'
                  }
                  aria-pressed={compact ? active : undefined}
                  className={
                    'group rounded-xl border px-3 py-3 text-start text-sm transition-colors ' +
                    (active
                      ? 'border-[#293956] bg-[#293956] text-white'
                      : dashboard
                        ? 'border-transparent bg-white hover:border-[#293956]'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--text)]')
                  }
                >
                  <span className="block text-xs">{option.label}</span>
                  <span className="my-1.5 flex items-center justify-between gap-1 font-medium tabular-nums">
                    {option.fit}/{forecast.total}
                    <ArrowRight className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="block h-1 overflow-hidden rounded-full bg-current/10">
                    <span
                      className={
                        'block h-full rounded-full transition-all ' +
                        (dashboard && !active ? 'bg-[#7c83d8]' : 'bg-current')
                      }
                      style={{ width: (100 * option.fit) / forecast.total + '%' }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
          <p
            className={'mt-3 text-xs leading-relaxed ' + (dashboard ? 'text-current' : 'text-[var(--text-muted)]')}
          >
            {dashboard ? 'Pick a date to open a draft. ' : 'Select a date to update the draft. '}
            We count students who have time on at least one day before the deadline and fewer than two tests across
            the due date and the two preceding days.
          </p>
        </>
      )}
    </section>
  );
}
