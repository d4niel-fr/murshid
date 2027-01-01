import { useEffect, useId, useRef, type ReactNode } from 'react';
import { dayLabel, type Week } from '@/components/judges/week';
import { awaiting, dates, formatDay, range, time, titleFor, type EventRun } from '../../plan';
import { ClayButton, ClayIconButton } from '../controls';
import { ChevronDown, ChevronRight, Clock3, X } from '../glyphs';
import { ClayIcon, type ClayIconName } from '../icons';
import type { Locale } from '../places';
import type { PersonalProps } from '../ports';
import { affectedSessions, studyMinutes } from './model';

export function Heading({
  icon,
  title,
  children,
  action,
}: {
  icon: ClayIconName;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="personal-heading">
      <ClayIcon name={icon} size={84} />
      <div>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
      {action && <div className="personal-actions">{action}</div>}
    </div>
  );
}

export function LinkRow({
  icon,
  title,
  go,
  hint,
}: {
  icon: ClayIconName;
  title: string;
  go: () => void;
  hint?: string;
}) {
  return (
    <button type="button" className="personal-link" onClick={go}>
      <ClayIcon name={icon} size={36} />
      <span>
        <b>{title}</b>
        {hint && <small>{hint}</small>}
      </span>
      <ChevronRight size={17} className="next" />
    </button>
  );
}

export function TimeRange({ start, end, ar }: { start: number; end: number; ar: boolean }) {
  return <bdi dir="ltr">{end === 1440 ? time(start, ar) + ' – ' + time(0, ar) : range(start, end, ar)}</bdi>;
}

export function Due({ date, by, l, ar }: Locale & { date: string; by: number }) {
  return (
    <span>
      {l('Due ', 'التسليم ')}
      {dayLabel(date, ar)} · <bdi dir="ltr">{time(by, ar)}</bdi>
    </span>
  );
}

export function Times({ runs, ar, names = true }: { runs: EventRun[]; ar: boolean; names?: boolean }) {
  return (
    <div className="personal-times">
      {runs.map((run, index) => (
        <div key={index}>
          {names && <strong dir="auto">{titleFor(run.title, ar)}</strong>}
          <span>
            {run.removed && (ar ? 'إزالة · ' : 'Remove · ')}
            {dayLabel(run.date, ar)} · <TimeRange {...run} ar={ar} />
          </span>
        </div>
      ))}
    </div>
  );
}

export function Proposal({ offer, week, ar, l, pending, navigate }: PersonalProps) {
  const incoming = awaiting(week);
  if (!offer && !incoming) return null;
  const report = incoming && !offer ? week.campus.work[0] : undefined;
  const main = offer?.primary;
  const title = main?.title ?? report?.title ?? '';
  const due = main?.due ?? report?.due;
  const by = main?.by ?? report?.by;
  const amount = main?.task
    ? offer!.changes.filter((c) => c.task === main.task).reduce((sum, run) => sum + studyMinutes(run), 0)
    : report?.minutes;
  const icon =
    main?.task === 'lab' || report
      ? 'physics'
      : offer?.invite
        ? 'robotics'
        : main?.task
          ? 'tasks'
          : 'calendar';
  return (
    <section className="personal-paper" data-state="proposed">
      <div className="personal-paper-top">
        <span>
          {offer
            ? l('Proposed · Not saved', 'اقتراح · غير محفوظ')
            : l('Teams · Unscheduled', 'تيمز · بانتظار الجدولة')}
        </span>
        <ClayIcon name={icon} size={69} />
      </div>
      <h2 dir="auto">{titleFor(title, ar)}</h2>
      {due && by !== undefined && (
        <p>
          <Due date={due} by={by} ar={ar} l={l} />
        </p>
      )}
      {amount ? (
        <p>
          {amount}
          {l(' min of study', ' دقيقة دراسة')}
        </p>
      ) : null}
      {offer && (
        <div className="personal-proposal-times">
          <Times ar={ar} runs={[offer.primary]} names={false} />
          {offer.changes.length > 1 && (
            <small>{l('See all changes in the review.', 'كل التغييرات في المراجعة.')}</small>
          )}
        </div>
      )}
      <div className="personal-actions">
        {offer && (
          <ClayButton onClick={() => navigate('details')}>{l('Review plan', 'راجع الخطة')}</ClayButton>
        )}
        {incoming && (!offer || offer.physicsOnly) && (
          <ClayButton
            disabled={pending}
            tone={offer ? 'quiet' : 'primary'}
            onClick={() => navigate('estimate')}
          >
            {offer ? l('Adjust', 'تعديل') : l('Plan report', 'جدولة التقرير')}
          </ClayButton>
        )}
      </div>
    </section>
  );
}

export function Editor({
  title,
  close,
  children,
  l,
}: Pick<Locale, 'l'> & {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={modal}
      aria-labelledby={id}
      className="personal-dialog"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="personal-section">
        <h2 id={id}>{title}</h2>
        <ClayIconButton compact tone="quiet" onClick={close} aria-label={l('Close', 'إغلاق')}>
          <X size={20} />
        </ClayIconButton>
      </div>
      {children}
    </dialog>
  );
}

export function Select({
  title,
  value,
  set,
  children,
}: {
  title: string;
  value: string;
  set: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label>
      {title}
      <span className="personal-select">
        <select required value={value} onChange={(event) => set(event.currentTarget.value)}>
          {children}
        </select>
        <ChevronDown size={17} />
      </span>
    </label>
  );
}

export function DaySelect({
  title,
  value,
  set,
  ar,
}: {
  title: string;
  value: string;
  set: (value: string) => void;
  ar: boolean;
}) {
  return (
    <Select {...{ title, value, set }}>
      {dates.map((day) => (
        <option key={day} value={day}>
          {dayLabel(day, ar)} · {formatDay(day, ar)}
        </option>
      ))}
    </Select>
  );
}

export function TimeInput({ title, value, set }: { title: string; value: string; set: (s: string) => void }) {
  return (
    <label>
      {title}
      <span className="personal-time-input">
        <input required type="time" dir="ltr" value={value} onChange={(e) => set(e.currentTarget.value)} />
        <Clock3 size={17} />
      </span>
    </label>
  );
}

export function Impact({
  changes,
  l,
  ar,
}: Locale & {
  changes: ReturnType<typeof affectedSessions> | undefined;
}) {
  if (!changes) return null;
  if (changes.blocked)
    return (
      <p role="alert">
        {l(
          'That leaves too little time before a deadline. Try another time.',
          'لا يكفي الوقت قبل التسليم. جرّب وقتًا آخر.',
        )}
      </p>
    );
  if (!changes.before.length && !changes.after.length) return null;
  return (
    <div className="personal-impact">
      {!!changes.before.length && (
        <>
          <b>{l('Saved times', 'الأوقات المحفوظة')}</b>
          <Times runs={changes.before} ar={ar} />
        </>
      )}
      <b>{l('After saving', 'بعد الحفظ')}</b>
      <Times runs={changes.after} ar={ar} />
    </div>
  );
}

export function changed(week: Week, candidate?: Week) {
  return candidate && affectedSessions(week, candidate);
}
