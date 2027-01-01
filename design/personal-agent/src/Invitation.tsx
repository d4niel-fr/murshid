import { Check, ChevronRight, Undo2 } from 'lucide-react';
import { Fragment, useState, type CSSProperties } from 'react';
import { dayLabel } from '@/components/judges/week';
import { type Localise } from './Presence';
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

type Piece = { ar: boolean; l: Localise };
export function DateMark({ day, ar }: { day: string; ar: boolean }) {
  return (
    <span className="day-stamp" aria-hidden="true">
      <span>{ar ? dayLabel(day, true) : dayLabel(day, false).slice(0, 3).toUpperCase()}</span>
      <strong>{calendarDay(day)}</strong>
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
  const blocks = group.slots;
  if (blocks.length === 0) return null;
  const gap = blocks.length > 1 ? blocks[1].at - blocks[0].end : 0;
  const uniform = blocks.every((b) => b.end - b.at === blocks[0].end - blocks[0].at);
  const total = blocks.reduce((sum, b) => sum + b.end - b.at, 0);
  const label =
    uniform && blocks.length > 1
      ? l(blocks[0].end - blocks[0].at + ' min each', blocks[0].end - blocks[0].at + ' دقيقة لكل جلسة')
      : l(total + ' min of focus', total + ' دقيقة تركيز');
  const selected = point === undefined ? undefined : blocks[point];
  return (
    <div className="session-strip">
      <div
        className={'segments' + (blocks.length > 3 ? ' dense' : '')}
        role="group"
        aria-label={l('Session start times', 'مواعيد بدء الجلسات')}
      >
        {blocks.map((s, j) => (
          <Fragment key={s.at}>
            {j > 0 && <span className="pause-mark" aria-hidden="true" />}
            <button
              className="segment"
              type="button"
              key={s.at}
              onFocus={() => set(j)}
              onBlur={() => set(undefined)}
              onPointerEnter={() => set(j)}
              onPointerLeave={() => set(undefined)}
              style={{ '--i': j, flexGrow: s.end - s.at } as CSSProperties}
              aria-label={l('Session ' + (j + 1) + ', ', 'الجلسة ' + (j + 1) + '، ') + range(s.at, s.end, ar)}
              onClick={onDetails}
            >
              <bdi dir="ltr">{time(s.at, ar, false)}</bdi>
            </button>
          </Fragment>
        ))}
      </div>
      <div className="breaks">
        <span>{selected ? l('Session ' + (point! + 1), 'الجلسة ' + (point! + 1)) : label}</span>
        {selected ? (
          <bdi dir="ltr">{range(selected.at, selected.end, ar)}</bdi>
        ) : gap > 0 ? (
          <span>
            {l(gap + (blocks.length === 2 ? ' min break' : ' min breaks'), 'استراحات ' + gap + ' دقائق')}
          </span>
        ) : null}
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
}: Piece & { group: EventRun; onClick: () => void; compact?: boolean }) {
  return (
    <button className="time-summary" onClick={onClick}>
      {!compact && <DateMark day={group.date} ar={ar} />}
      <span className="time-content">
        <strong>{(group.removed ? l('Remove ', 'إلغاء ') : '') + titleFor(group.title, ar)}</strong>
        <span>
          {when(group.date, ar, group.start)} · <bdi dir="ltr">{range(group.start, group.end, ar)}</bdi>
        </span>
        {group.due && group.task !== 'lab' && (
          <small>
            {l('Due ', 'التسليم ')}
            {dayLabel(group.due, ar)} · <bdi dir="ltr">{time(group.by!, ar)}</bdi>
          </small>
        )}
      </span>
      <ChevronRight size={18} className="next" />
    </button>
  );
}

function DividedTask({ offer, ar, l, onMore }: Piece & { offer: Offer; onMore: () => void }) {
  const g = offer.primary;
  return (
    <button type="button" className="evening divided" onClick={onMore}>
      <span className="evening-title">
        <strong>{titleFor(g.title, ar)}</strong>
        <ChevronRight size={17} className="next" />
      </span>
      {g.due && (
        <small>
          {l('Due ', 'التسليم ')}
          {dayLabel(g.due, ar)} · <bdi dir="ltr">{time(g.by!, ar)}</bdi>
        </small>
      )}
      {offer.changes.map((part, i) => (
        <span className="part-row" key={i}>
          <span>
            <strong>{when(part.date, ar, part.start)}</strong>
            <bdi dir="ltr">{range(part.start, part.end, ar)}</bdi>
          </span>
          <span className="sequence" aria-hidden="true">
            {part.slots.map((slot, n) => (
              <i key={slot.at} style={{ flexGrow: slot.end - slot.at, '--i': n } as CSSProperties} />
            ))}
          </span>
        </span>
      ))}
    </button>
  );
}
function Evening({ offer, ar, l, onMore }: Piece & { offer: Offer; onMore: () => void }) {
  const [club, lab] = offer.changes;
  return (
    <button type="button" className="evening" onClick={onMore}>
      <span className="evening-title">
        <strong>{when(club.date, ar) + l(', ', '، ') + formatDay(club.date, ar)}</strong>
        <small>{l('Dubai time', 'توقيت دبي')}</small>
      </span>
      <span className="sequence" aria-hidden="true">
        <i style={{ flexGrow: club.end - club.start }} />
        {lab.slots.map((slot, i) => (
          <i key={slot.at} style={{ flexGrow: slot.end - slot.at, '--i': i + 1 } as CSSProperties} />
        ))}
      </span>
      {offer.changes.map((item, i) => (
        <span className="evening-row" key={i}>
          <i aria-hidden="true" />
          <strong>{titleFor(item.title, ar)}</strong>
          <bdi dir="ltr">{range(item.start, item.end, ar)}</bdi>
        </span>
      ))}
    </button>
  );
}
export function Invitation({
  offer,
  ar,
  l,
  saved,
  onMore,
  onSave,
  onOther,
  onCancel,
  onUndo,
  showUndo,
}: Piece & {
  offer: Offer;
  saved: boolean;
  onMore: () => void;
  onSave: () => void;
  onOther?: () => void;
  onCancel?: () => void;
  onUndo: () => void;
  showUndo: boolean;
}) {
  const first = offer.primary;
  const n = offer.changes.length;
  const split = n > 1 && n <= 3 && first.task && offer.changes.every((part) => part.task === first.task);
  const canTry = offer.physicsOnly && onOther && n === 1;
  const alternative =
    first.date === dates[1] ? l('Try tonight', 'جرّب الليلة') : l('Try tomorrow', 'جرّب الغد');
  const addLabel =
    offer.physicsOnly && onOther ? l('Add to calendar', 'أضف إلى التقويم') : l('Apply plan', 'طبّق الخطة');
  return (
    <section
      className="invitation"
      aria-label={
        saved
          ? l('Saved calendar change', 'التغيير المحفوظ')
          : l('Proposed calendar change', 'تعديل مقترح على التقويم')
      }
    >
      {offer.invite ? (
        <Evening offer={offer} ar={ar} l={l} onMore={onMore} />
      ) : split ? (
        <DividedTask offer={offer} ar={ar} l={l} onMore={onMore} />
      ) : (
        <>
          <TimeSummary group={first} ar={ar} l={l} onClick={onMore} />
          {n === 1 ? (
            <SessionStrip group={first} ar={ar} l={l} onDetails={onMore} />
          ) : (
            <div className="other-times">
              {offer.changes.slice(1, 3).map((g, j) => (
                <TimeSummary key={j} group={g} ar={ar} l={l} onClick={onMore} compact />
              ))}
              {n > 3 && (
                <button type="button" onClick={onMore}>
                  {l('Review all ' + n + ' changes', 'راجع كل التغييرات (' + n + ')')}
                </button>
              )}
            </div>
          )}
        </>
      )}
      {saved ? (
        <div className="confirmed">
          <span>
            <Check size={18} />
            {first.removed ? l('Event removed', 'أُلغي الموعد') : l('Saved to your week', 'حُفظ في أسبوعك')}
          </span>
          {showUndo && (
            <button onClick={onUndo}>
              <Undo2 size={16} />
              {l('Undo', 'تراجع')}
            </button>
          )}
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="primary" onClick={n > 3 ? onMore : onSave}>
            {offer.invite
              ? l('Update my week', 'حدّث أسبوعي')
              : n > 3
                ? l('Review plan', 'مراجعة الخطة')
                : addLabel}
          </button>
          {canTry ? (
            <button type="button" onClick={onOther}>
              {alternative}
            </button>
          ) : (
            <button type="button" onClick={onCancel}>
              {offer.invite ? l('Keep my plan', 'احتفظ بخطتي') : l('Cancel', 'إلغاء')}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
