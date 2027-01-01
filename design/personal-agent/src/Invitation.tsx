import { useState } from 'react';
import { dayLabel } from '@/components/judges/week';
import type { Localise } from './Presence';
import { ClayButton } from './clay/controls';
import { CalendarPlus, Check, ChevronRight, Pause, Pencil, Undo2 } from './clay/glyphs';
import { ClayIcon } from './clay/icons';
import { intervals, durationLabels, type Interval } from './clay/proposal/intervals';
import {
  type Offer,
  type EventRun,
  when,
  calendarDay,
  dates,
  formatDay,
  time,
  range,
  titleFor,
} from './plan';
import './clay/proposal/proposal.css';

type Piece = { ar: boolean; l: Localise };

export function DateMark({ day, ar }: { day: string; ar: boolean }) {
  return (
    <span className="proposal-date" aria-hidden="true">
      <span>{ar ? dayLabel(day, true) : dayLabel(day, false).slice(0, 3).toUpperCase()}</span>
      <strong>{calendarDay(day)}</strong>
    </span>
  );
}

function Schedule({ group, ar, zone }: { group: EventRun; ar: boolean; zone?: string }) {
  return (
    <span className="proposal-schedule">
      <span>
        {when(group.date, ar, group.start)}
        {ar ? '، ' : ', '}
        <time dateTime={group.date}>{formatDay(group.date, ar)}</time>
      </span>
      <bdi dir="ltr">{range(group.start, group.end, ar)}</bdi>
      {zone && <span>{zone}</span>}
    </span>
  );
}

function Band({ parts }: { parts: Interval[] }) {
  return (
    <span className="proposal-band" aria-hidden="true">
      {parts.map((p) => (
        <span key={p.start} data-kind={p.kind} style={{ flexGrow: p.end - p.start }} />
      ))}
    </span>
  );
}

export function SessionStrip({
  group,
  ar,
  l,
  onDetails,
}: { group: EventRun; onDetails: () => void } & Piece) {
  const [point, set] = useState<number>();
  if (!group.slots.length) return null;
  const parts = intervals(group, l);
  const { focus, rest } = durationLabels(parts, l);
  const selected = point === undefined ? undefined : parts[point];
  const dense = group.slots.length > 3;
  return (
    <div className="proposal-strip">
      {dense ? (
        <button type="button" className="proposal-dense" onClick={onDetails}>
          {l(group.slots.length + ' sessions', group.slots.length + ' جلسات')}
          <Band parts={parts} />
        </button>
      ) : (
        <div
          className="proposal-blocks"
          role="group"
          aria-label={l('Session start times', 'مواعيد بدء الجلسات')}
        >
          {parts.map((part, i) => {
            const isBreak = part.kind === 'break';
            const span = range(part.start, part.end, ar);
            const step = part.name !== part.label ? l(', ', '، ') + part.name : '';
            return (
              <button
                key={part.start}
                type="button"
                className="proposal-block"
                data-kind={part.kind}
                style={{ flexGrow: part.end - part.start }}
                onFocus={() => set(i)}
                onBlur={() => set(undefined)}
                onPointerEnter={() => set(i)}
                onPointerLeave={() => set(undefined)}
                aria-label={part.label + l(', ', '، ') + span + step}
                onClick={onDetails}
              >
                {isBreak ? (
                  <Pause size={17} />
                ) : (
                  <>
                    <strong>{part.name}</strong>
                    <bdi dir="ltr">
                      {time(part.start, ar, false)}
                      <span className="proposal-end">
                        {' – '}
                        {time(part.end, ar, false)}
                      </span>
                    </bdi>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
      <div className="proposal-key">
        <div>
          {selected ? (
            <>
              <span data-kind={selected.kind}>{selected.label}</span>
              <bdi dir="ltr">{range(selected.start, selected.end, ar)}</bdi>
            </>
          ) : (
            <>
              <span data-kind="study">{focus}</span>
              {rest && <span data-kind="break">{rest}</span>}
            </>
          )}
        </div>
        <button type="button" onClick={onDetails}>
          {l('Details', 'التفاصيل')} <ChevronRight size={15} className="next" />
        </button>
      </div>
    </div>
  );
}

export function TimeSummary({
  group,
  ar,
  l,
  onClick,
  compact = false,
  split = false,
  zone,
}: Piece & { group: EventRun; onClick: () => void; compact?: boolean; split?: boolean; zone?: string }) {
  const subject =
    group.task === 'lab'
      ? 'physics'
      : group.title === 'Robotics club'
        ? 'robotics'
        : group.task
          ? 'tasks'
          : 'calendar';
  return (
    <button type="button" className="proposal-summary" data-compact={compact} onClick={onClick}>
      <ClayIcon name={subject} size={compact ? 47 : 64} />
      <span className="proposal-description">
        <strong>
          {group.removed && l('Remove ', 'إلغاء ')}
          <bdi dir="auto">{titleFor(group.title, ar)}</bdi>
        </strong>
        {!split && <Schedule group={group} ar={ar} zone={zone} />}
        {group.due && (split || group.task !== 'lab') && (
          <small>
            {l('Due ', 'التسليم ')}
            {dayLabel(group.due, ar)}
            {group.by !== undefined && (
              <>
                {' '}
                <bdi dir="ltr">{time(group.by, ar)}</bdi>
              </>
            )}
          </small>
        )}
        {group.previous && (
          <small>
            {l('Previous time ', 'الموعد السابق ')}
            <bdi dir="ltr">{group.previous}</bdi>
          </small>
        )}
        {compact && group.slots.length > 0 && <Band parts={intervals(group, l)} />}
      </span>
      {(compact || split || !group.slots.length) && <ChevronRight size={17} className="next" />}
    </button>
  );
}

type InvitationProps = Piece & {
  offer: Offer;
  saved: boolean;
  onMore: () => void;
  onEdit?: () => void;
  onSave: () => void;
  onOther?: () => void;
  onCancel?: () => void;
  onUndo: () => void;
  showUndo: boolean;
};

export function Invitation({
  offer,
  ar,
  l,
  saved,
  onMore,
  onEdit,
  onSave,
  onOther,
  onCancel,
  onUndo,
  showUndo,
}: InvitationProps) {
  const first = offer.primary;
  const n = offer.changes.length;
  const split = n > 1 && n <= 3 && !!first.task && offer.changes.every((part) => part.task === first.task);
  const canTry = offer.physicsOnly && onOther && n === 1;
  const alternative =
    first.date === dates[1] ? l('Try tonight', 'جرّب الليلة') : l('Try tomorrow', 'جرّب الغد');
  const addLabel =
    offer.physicsOnly && onOther ? l('Add to calendar', 'أضف إلى التقويم') : l('Apply plan', 'طبّق الخطة');
  return (
    <section
      className="invitation proposal"
      data-saved={saved}
      aria-label={
        saved
          ? l('Saved calendar change', 'التغيير المحفوظ')
          : l('Proposed calendar change', 'تعديل مقترح على التقويم')
      }
    >
      <div className="proposal-slip">
        <div className="proposal-heading">
          <TimeSummary
            group={first}
            ar={ar}
            l={l}
            onClick={onMore}
            split={split}
            zone={offer.invite ? l('Dubai time', 'توقيت دبي') : undefined}
          />
          {!saved && onEdit && (
            <ClayButton
              compact
              tone="secondary"
              className="proposal-edit"
              aria-label={l('Edit', 'تعديل')}
              icon={<Pencil size={16} />}
              onClick={onEdit}
            >
              <span className="proposal-edit-label">{l('Edit', 'تعديل')}</span>
            </ClayButton>
          )}
        </div>
        {n === 1 ? (
          <SessionStrip group={first} ar={ar} l={l} onDetails={onMore} />
        ) : split ? (
          <div className="proposal-days">
            {offer.changes.map((part) => (
              <button type="button" key={part.date + part.start} onClick={onMore}>
                <Schedule group={part} ar={ar} />
                <Band parts={intervals(part, l)} />
              </button>
            ))}
          </div>
        ) : (
          <div className="proposal-other">
            {offer.changes.slice(1, 3).map((group, i) => (
              <TimeSummary key={i} group={group} ar={ar} l={l} onClick={onMore} compact />
            ))}
            {n > 3 && (
              <button type="button" className="proposal-all" onClick={onMore}>
                {l('Review all ' + n + ' changes', 'راجع كل التغييرات (' + n + ')')}
                <ChevronRight size={15} className="next" />
              </button>
            )}
          </div>
        )}
        {saved ? (
          <div className="proposal-confirmed">
            <span role="status">
              <Check size={20} />
              {first.removed ? l('Event removed', 'أُلغي الموعد') : l('Saved to your week', 'حُفظ في أسبوعك')}
            </span>
            {showUndo && (
              <ClayButton compact tone="secondary" icon={<Undo2 size={16} />} onClick={onUndo}>
                {l('Undo', 'تراجع')}
              </ClayButton>
            )}
          </div>
        ) : (
          <div className="proposal-actions">
            <ClayButton icon={<CalendarPlus size={21} />} onClick={n > 3 ? onMore : onSave}>
              {offer.invite
                ? l('Update my week', 'حدّث أسبوعي')
                : n > 3
                  ? l('Review plan', 'مراجعة الخطة')
                  : addLabel}
            </ClayButton>
            {canTry ? (
              <ClayButton tone="secondary" onClick={onOther}>
                {alternative}
              </ClayButton>
            ) : (
              <ClayButton tone="secondary" onClick={onCancel}>
                {offer.invite ? l('Keep my plan', 'احتفظ بخطتي') : l('Cancel', 'إلغاء')}
              </ClayButton>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
