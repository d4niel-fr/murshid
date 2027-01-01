import { useState, type FormEvent } from 'react';
import { gst, plusDay, clock, minute } from '@murshid/core/compass';
import { tidyEvents } from '../../../../../supabase/functions/personal-planner/calendar';
import { type CalendarData, type Draft, type Entry, dateText, weekTotals } from './plan';
import { range } from '../../plan';
import type { Localise } from '../../Presence';
import { ClayButton } from '../controls';
import { ClayIcon } from '../icons';
import { CalendarPlus, Trash2, Pencil, Plus } from '../glyphs';
type Words = { ar: boolean; l: Localise };

export function EventLine({ entry, ar }: { entry: Entry; ar: boolean }) {
  return (
    <div className="my-event">
      <ClayIcon name={entry.study ? 'study' : 'calendar'} size={36} />
      <div>
        <strong dir="auto">{entry.title}</strong>
        <span>
          {dateText(entry.date, ar)} · <bdi>{range(entry.start, entry.end, ar)}</bdi>
        </span>
      </div>
    </div>
  );
}

export function Review({
  ar,
  l,
  draft,
  applying,
  commit,
  cancel,
}: { draft: Draft; applying: boolean; commit: () => void; cancel: () => void } & Words) {
  const removing = draft.kind === 'remove';
  return (
    <section aria-label={l('Review changes', 'مراجعة التغييرات')} className="my-review">
      <strong>
        {removing
          ? l('Remove this event?', 'إزالة هذا الموعد؟')
          : draft.kind === 'move'
            ? l('New time', 'الوقت الجديد')
            : l('Proposed schedule', 'الجدول المقترح')}
      </strong>
      {draft.kind === 'move' && draft.prior && (
        <small>
          {l('Previously', 'سابقًا')} {dateText(draft.prior.date, ar)} ·{' '}
          <bdi>{range(draft.prior.start, draft.prior.end, ar)}</bdi>
        </small>
      )}
      {draft.rows.map((entry) => (
        <EventLine key={entry.id} entry={entry} ar={ar} />
      ))}
      <div className="my-tools">
        <ClayButton
          compact
          tone={removing ? 'danger' : 'primary'}
          disabled={applying}
          onClick={commit}
          icon={removing ? <Trash2 size={16} /> : <CalendarPlus size={17} tone="graphite" />}
        >
          {applying
            ? l('Saving…', 'جارٍ الحفظ…')
            : removing
              ? l('Remove event', 'إزالة الموعد')
              : draft.kind === 'move'
                ? l('Save change', 'حفظ التغيير')
                : l('Add to calendar', 'إضافة للتقويم')}
        </ClayButton>
        <ClayButton compact tone="quiet" disabled={applying} onClick={cancel}>
          {l('Dismiss', 'إلغاء')}
        </ClayButton>
      </div>
    </section>
  );
}

export function Summary({ events, ar, l, day }: { events: Entry[]; day: string } & Words) {
  const week = weekTotals(events, day);
  const high = Math.max(1, ...week.map((v) => v.minutes));
  const sum = week.reduce((s, d) => s + d.minutes, 0);
  return (
    <figure className="my-chart">
      <figcaption>
        {l('Next seven days', 'الأيام السبعة المقبلة')}
        <span>{l(sum + ' minutes scheduled', sum + ' دقيقة مجدولة')}</span>
      </figcaption>
      <div className="my-week">
        {week.map(({ date, minutes }) => (
          <div key={date} className="my-bar">
            <span>{minutes}</span>
            <i
              style={{ height: minutes ? Math.max(4, (minutes / high) * 106) : 3 }}
              data-empty={!minutes}
            />
            <span>{dateText(date, ar, true)}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

export function Calendar({
  events,
  ar,
  l,
  choose,
  disabled,
}: { events: Entry[]; choose: (e?: Entry) => void; disabled: boolean } & Words) {
  const stamp = gst(new Date());
  const upcoming = events.filter(
    (e) => e.date > stamp.day || (e.date === stamp.day && e.end > stamp.minute),
  );
  const older = events.slice(0, events.length - upcoming.length).reverse();
  const item = (entry: Entry) => (
    <button disabled={disabled} className="my-event-link" key={entry.id} onClick={() => choose(entry)}>
      <EventLine entry={entry} ar={ar} />
      <Pencil size={18} />
    </button>
  );
  return (
    <div className="my-calendar">
      <p>{l('Saved to your account · Dubai time', 'محفوظ في حسابك · توقيت دبي')}</p>
      {upcoming.length ? (
        upcoming.map(item)
      ) : (
        <div className="my-blank">
          <ClayIcon name="calendar" size={58} />
          <strong>{l('No upcoming events', 'لا مواعيد قادمة')}</strong>
          <p>
            {l(
              'Ask Murshid to find time or add an event here.',
              'اطلب من مرشد إيجاد وقت أو أضف موعدًا هنا.',
            )}
          </p>
        </div>
      )}
      {older.length > 0 && (
        <details>
          <summary>
            {l('Past events', 'مواعيد سابقة')} ({older.length})
          </summary>
          {older.map(item)}
        </details>
      )}
      <ClayButton
        disabled={disabled}
        compact
        onClick={() => choose()}
        icon={<Plus size={16} tone="graphite" />}
      >
        {l('Add an event', 'إضافة موعد')}
      </ClayButton>
    </div>
  );
}

export function Editor({
  plan,
  editing,
  l,
  submit,
  saving,
}: { plan: CalendarData; editing?: Entry; submit: (next: Entry[]) => void; saving: boolean } & Words) {
  const now = gst(new Date());
  const [problem, report] = useState('');
  const [confirm, ask] = useState(false);
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const data = new FormData(e.currentTarget);
    const title = String(data.get('title')).trim();
    const date = String(data.get('day'));
    const start = minute(String(data.get('from'))),
      end = data.get('to') === '00:00' && start !== 0 ? 1440 : minute(String(data.get('to')));
    if (!title || !Number.isFinite(start) || !Number.isFinite(end) || end <= start)
      return report(
        l('Enter a name and an end time after the start.', 'اكتب عنوانًا وحدّد وقت نهاية بعد البداية.'),
      );
    if (date < now.day || (date === now.day && start < now.minute))
      return report(l('Choose a future time in Dubai.', 'اختر وقتًا لاحقًا بتوقيت دبي.'));
    const event = {
      title,
      date,
      start,
      end,
      study: !!editing?.study,
      id: editing?.id ?? crypto.randomUUID(),
    };
    const next = tidyEvents([...plan.events.filter((row) => row.id !== editing?.id), event]);
    if (!next)
      return report(
        plan.events.length >= 150 && !editing
          ? l('Remove an event to make space.', 'احذف موعدًا لإتاحة مساحة.')
          : l('Check your times. Two events can’t overlap.', 'تحقّق من الوقت. لا يمكن تداخل موعدين.'),
      );
    submit(next);
  }
  return (
    <form className="my-editor" onSubmit={save}>
      <label>
        {l('Event name', 'اسم الموعد')}
        <input name="title" dir="auto" required maxLength={72} defaultValue={editing?.title} />
      </label>
      <label>
        {l('Date in Dubai', 'التاريخ في دبي')}
        <input
          type="date"
          name="day"
          required
          min={now.day}
          max={plusDay(now.day, 365)}
          defaultValue={editing?.date ?? now.day}
        />
      </label>
      <div className="my-time">
        <label>
          {l('Starts', 'البداية')}
          <input
            name="from"
            type="time"
            required
            defaultValue={editing ? clock(editing.start) : undefined}
          />
        </label>
        <label>
          {l('Ends', 'النهاية')}
          <input
            name="to"
            type="time"
            required
            defaultValue={editing ? clock(editing.end % 1440) : undefined}
          />
        </label>
      </div>
      {problem && (
        <p role="alert" className="account-warning">
          {problem}
        </p>
      )}
      <div className="my-tools">
        <ClayButton compact type="submit" disabled={saving}>
          {saving ? l('Saving…', 'جارٍ الحفظ…') : l('Save to calendar', 'حفظ في التقويم')}
        </ClayButton>
        {editing && (
          <ClayButton compact tone="quiet" onClick={() => ask(!confirm)} disabled={saving}>
            {confirm ? l('Keep event', 'إبقاء الموعد') : l('Remove', 'إزالة')}
          </ClayButton>
        )}
      </div>
      {confirm && editing && (
        <div className="my-tools">
          <span>{l('Remove this event?', 'إزالة هذا الموعد؟')}</span>
          <ClayButton
            tone="danger"
            compact
            onClick={() => submit(plan.events.filter((e) => e.id !== editing.id))}
            disabled={saving}
          >
            {l('Remove event', 'إزالة الموعد')}
          </ClayButton>
        </div>
      )}
    </form>
  );
}
