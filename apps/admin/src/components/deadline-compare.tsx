'use client';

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
      className={
        dashboard
          ? 'mb-5 rounded-[var(--radius-band)] bg-[var(--deep)] p-5 text-white sm:p-7'
          : 'rounded-2xl bg-[var(--surface-2)] p-4'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-medium">
          <CalendarCheck2 className="size-5" />
          {dashboard ? 'If you assign today' : 'Compare deadlines'}
        </h2>
        {onMinutes && (
          <div className="flex flex-wrap gap-1.5">
            {[15, 30, 45, 60].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={n === minutes}
                onClick={() => onMinutes(n)}
                className={
                  'rounded-full px-3 py-2 text-xs font-medium ' +
                  (n === minutes ? 'bg-[#e3ef55] text-[#15201b]' : 'bg-white/10 hover:bg-white/20')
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
                ? 'mt-4 max-w-3xl text-xl font-medium leading-tight tracking-tight sm:text-2xl'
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
            className={
              'mt-5 grid grid-cols-2 gap-2 ' +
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
                      ? 'border-[#c8d438] bg-[#e3ef55] text-[#172219]'
                      : dashboard
                        ? 'border-white/15 bg-white/[0.07] hover:bg-white/20'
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
                        (dashboard && !active ? 'bg-[#b9dbff]' : 'bg-current')
                      }
                      style={{ width: (100 * option.fit) / forecast.total + '%' }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
          <p
            className={
              'mt-3 text-xs leading-relaxed ' + (dashboard ? 'text-white/75' : 'text-[var(--text-muted)]')
            }
          >
            {dashboard ? 'Pick a date to open a draft. ' : 'Select a date to update the draft. '}
            Estimates use daily workload and test dates. A student needs one day with enough time before the
            deadline and fewer than two tests on the due date and two days before it combined.
          </p>
        </>
      )}
    </section>
  );
}
