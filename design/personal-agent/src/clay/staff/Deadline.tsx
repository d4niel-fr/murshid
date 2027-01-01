import type { ReactNode } from 'react';
import { arabicDays, days } from '@/components/judges/week';
import { ChevronDown } from '../glyphs';
import type { Locale } from '../places';
import type { BriefProps } from '../ports';

export function Choice({
  label,
  value,
  disabled,
  choose,
  children,
}: {
  label: string;
  value: number | string;
  disabled: boolean;
  choose: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="staff-choice">
      <span>{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => choose(event.currentTarget.value)}>
        {children}
      </select>
      <ChevronDown size={16} />
    </label>
  );
}

type DeadlineProps = Omit<BriefProps, 'navigate' | 'week'>;
export function Deadline({ day, minutes, ar, l, pending, onChange }: DeadlineProps) {
  return (
    <div className="staff-fields">
      <Choice
        label={l('Due day', 'يوم التسليم')}
        value={day}
        disabled={pending}
        choose={(value) => onChange(Number(value), minutes)}
      >
        {(ar ? arabicDays : days).map((name, index) => (
          <option value={index} key={name}>
            {name}
          </option>
        ))}
      </Choice>
      <Choice
        label={l('Duration', 'المدة')}
        value={minutes}
        disabled={pending}
        choose={(value) => onChange(day, Number(value))}
      >
        {[30, 60, 90, 120, 150, 180].map((m) => (
          <option value={m} key={m}>
            {m}
            {l(' min', ' دقيقة')}
          </option>
        ))}
      </Choice>
    </div>
  );
}

type Totals = { fits: number[]; total: number; shared: number };

// Each row is an anonymous count, with no ordering or mapping to a roster.
export function Comparison({
  ar,
  l,
  counts,
  day,
  other,
}: Locale & {
  counts: Totals;
  day: number;
  other?: number;
}) {
  const { shared, fits, total } = counts;
  const labels = ar ? arabicDays : days;
  const rows = other !== undefined && other > day ? [day, other] : [day];
  return (
    <figure className="staff-comparison" aria-live="polite" aria-atomic="true">
      <figcaption>
        <strong>{l('Enough time by', 'وقت كافٍ بحلول')}</strong>
        <span>
          {shared
            ? l(
                shared + ' of ' + total + ' shared an estimate',
                'شارك ' + shared + ' من أصل ' + total + ' تقديراتهم',
              )
            : l('No estimates shared', 'لم يشارك أحد تقديرًا')}
        </span>
      </figcaption>
      {shared > 0 &&
        rows.map((index) => {
          const count = fits[index];
          return (
            <div className="staff-result" data-full={count === shared} key={index}>
              <span>{labels[index]}</span>
              <span className="staff-meter" aria-hidden="true">
                {Array.from({ length: shared }, (_, i) => (
                  <span data-filled={i < count} key={i} />
                ))}
              </span>
              <bdi dir="ltr">
                {count}/{shared}
              </bdi>
            </div>
          );
        })}
    </figure>
  );
}
