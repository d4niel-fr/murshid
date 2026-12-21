import { useState } from 'react';
import { CalendarCheck, Undo2 } from 'lucide-react';
import { clock, plusDay, type Slot, type Student } from '@murshid/core/compass';
import { canUndo, schedulePreview, type Proposal, type Undo } from './proposals';
import { stamp, useDesk } from './workspace-kit';

export function PlanPreview({
  v,
  proposal,
  closeChat,
  onReset,
}: {
  v: Student;
  proposal: Proposal;
  closeChat?: () => void;
  onReset?: () => void;
}) {
  const { send, l, ar, busy, showDay, go } = useDesk();
  const [state, set] = useState<'ready' | 'dismissed' | 'undone' | { undo: Undo; date: string }>('ready');
  const [error, fail] = useState(false);
  const [p, edit] = useState(proposal);
  const last = plusDay(v.now.day, 30);
  const preview = schedulePreview(v, p);
  const reset = (value: 'undone' | 'dismissed') => {
    set(value);
    onReset?.();
  };
  const invalid =
    p.kind === 'plan'
      ? preview.conflicts.length > 0 ||
        p.tasks.some(
          (t) =>
            !t.title.trim() ||
            t.minutes < 5 ||
            t.minutes > 600 ||
            !Number.isInteger(t.minutes) ||
            !t.due ||
            t.due < v.now.day ||
            t.due > last ||
            !Number.isInteger(t.by) ||
            t.by < 0 ||
            t.by > 1439,
        )
      : p.kind === 'extend'
        ? p.from !== v.journal.prefs.end || !!preview.conflicts.length
        : p.value.date < v.now.day ||
          (p.value.date === v.now.day && p.value.start < v.now.minute) ||
          v.journal.holds.some(
            (h) => h.date === p.value.date && h.start === p.value.start && h.end === p.value.end,
          );
  const slot = (x: Slot) => (
    <li key={x.task.id + x.date + x.at}>
      <bdi>{x.task.title}</bdi>
      <span>
        {stamp(x.date, ar)} ·{' '}
        <bdi>
          {clock(x.at)}–{clock(x.end)}
        </bdi>
      </span>
    </li>
  );
  async function approve() {
    if (invalid || busy) return;
    fail(false);
    const result = await send(
      p.kind === 'extend' ? { kind: 'settings', prefs: { ...v.journal.prefs, end: p.end } } : p,
    );
    if (result?.role !== 'student') return fail(true);
    const undo: Undo =
      p.kind === 'hold'
        ? { kind: 'release', id: result.journal.holds.at(-1)!.id }
        : p.kind === 'plan'
          ? { kind: 'undoPlan', batch: p.batch }
          : { kind: 'restore', from: p.end, end: p.from };
    const date = preview.firstDay ?? v.now.day;
    set({ undo, date });
    showDay(date);
  }
  if (typeof state === 'string' && state !== 'ready')
    return (
      <small role="status">
        {state === 'dismissed'
          ? l('Dismissed. Nothing changed.', 'أُغلق الاقتراح دون تغيير.')
          : l('Change undone.', 'أُلغي التغيير.')}
      </small>
    );
  if (typeof state === 'object')
    return (
      <div className="plan-preview">
        <strong role="status">{l('Your week is updated', 'تم تحديث أسبوعك')}</strong>
        <div className="row">
          <button
            onClick={() => {
              showDay(state.date);
              go('week');
              closeChat?.();
            }}
          >
            {l('View week', 'عرض الأسبوع')}
          </button>
          {canUndo(v, state.undo) && (
            <button
              disabled={busy}
              onClick={async () => {
                const u = state.undo;
                if (
                  await send(
                    u.kind === 'restore'
                      ? { kind: 'settings', prefs: { ...v.journal.prefs, end: u.end } }
                      : u,
                  )
                )
                  reset('undone');
                else fail(true);
              }}
            >
              <Undo2 />
              {l('Undo', 'تراجع')}
            </button>
          )}
        </div>
        {error && (
          <span role="alert">{l('Couldn’t undo. Check your week.', 'تعذّر التراجع. راجع أسبوعك.')}</span>
        )}
      </div>
    );
  return (
    <section className="plan-preview" aria-label={l('Plan preview', 'معاينة الخطة')}>
      <strong>
        <CalendarCheck size={16} />
        {l('Plan preview', 'معاينة الخطة')}
      </strong>
      {p.kind === 'hold' ? (
        <p>
          {p.value.label} · {stamp(p.value.date, ar)} ·{' '}
          <bdi>
            {clock(p.value.start)}–{clock(p.value.end)}
          </bdi>
          {p.value.weekly && l(' · Every week', ' · كل أسبوع')}
        </p>
      ) : p.kind === 'extend' ? (
        <p>
          {l('Change your daily finish time from ', 'عدّل وقت الانتهاء اليومي من ')}
          {clock(p.from)}
          {l(' to ', ' إلى ')}
          {clock(p.end)}. {l('Protected time stays free.', 'ستبقى أوقاتك المحجوزة خالية.')}
        </p>
      ) : (
        p.tasks.map((t, i) => {
          const update = (fields: Partial<typeof t>) =>
            edit({
              ...p,
              tasks: p.tasks.map((item, index) => (index === i ? { ...item, ...fields } : item)),
            });
          return (
            <details key={i} className="edit-task">
              <summary>
                <bdi>{t.title || l('Task', 'مهمة')}</bdi> · {t.minutes || 0} {l('min', 'د')}{' '}
                <span>{l('Edit', 'تعديل')}</span>
                <small>
                  {l('Due ', 'التسليم ')}
                  {t.due ? stamp(t.due, ar) : '—'} · {Number.isFinite(t.by) ? clock(t.by) : '—'}
                </small>
              </summary>
              <fieldset>
                <legend>
                  {l('Personal task', 'مهمة شخصية')} {i + 1}
                </legend>
                <input
                  aria-label={l('Title', 'العنوان')}
                  maxLength={100}
                  value={t.title}
                  onChange={(e) => update({ title: e.target.value })}
                />
                <div className="plan-fields">
                  <label>
                    {l('Minutes', 'الدقائق')}
                    <input
                      type="number"
                      min={5}
                      max={600}
                      value={t.minutes || ''}
                      onChange={(e) => update({ minutes: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    {l('Due', 'التاريخ')}
                    <input
                      type="date"
                      min={v.now.day}
                      max={last}
                      value={t.due}
                      onChange={(e) => update({ due: e.target.value })}
                    />
                  </label>
                  <label>
                    {l('By', 'الوقت')}
                    <input
                      type="time"
                      value={Number.isFinite(t.by) ? clock(t.by) : ''}
                      onChange={(e) => update({ by: e.target.value ? e.target.valueAsNumber / 60000 : NaN })}
                    />
                  </label>
                </div>
              </fieldset>
            </details>
          );
        })
      )}
      {preview.removed.length > 0 && (
        <details>
          <summary>
            {l('Previous sessions', 'الجلسات السابقة')} ({preview.removed.length})
          </summary>
          <ul>{preview.removed.map(slot)}</ul>
        </details>
      )}
      {preview.added.length > 0 ? (
        <>
          <small>{l('New times · GST', 'المواعيد الجديدة · توقيت الإمارات')}</small>
          <ul>{preview.added.map(slot)}</ul>
        </>
      ) : (
        p.kind === 'hold' &&
        !preview.removed.length && <small>{l('No work needs moving.', 'لا حاجة لنقل أي مهمة.')}</small>
      )}
      {preview.conflicts.map((c) => (
        <p className="shortfall" key={c.task.id}>
          {c.task.title} · {c.minutes} {l('min won’t fit before the deadline.', 'دقيقة لا تتّسع قبل الموعد.')}
        </p>
      ))}
      {invalid && !preview.conflicts.length && (
        <small>
          {l(
            'Check the dates, durations and existing commitments.',
            'راجع المواعيد والمدد والالتزامات الحالية.',
          )}
        </small>
      )}
      <div className="row">
        <button className="primary" disabled={busy || invalid} onClick={approve}>
          {l('Apply plan', 'اعتماد الخطة')}
        </button>
        <button disabled={busy} onClick={() => reset('dismissed')}>
          {l('Dismiss', 'تجاهل')}
        </button>
      </div>
      {error && (
        <p role="alert">
          {l('Couldn’t apply. Check your week and try again.', 'تعذّر الحفظ. راجع الأسبوع وحاول مجدداً.')}
        </p>
      )}
    </section>
  );
}
