import { useState } from 'react';
import { CalendarCheck, Undo2 } from 'lucide-react';
import {
  allHolds,
  clock,
  collides,
  plusDay,
  type Slot,
  type Student,
  type Hold,
  type StudyWindow,
} from '@murshid/core/compass';
import { canUndo, schedulePreview, type Proposal, type Receipt } from './proposals';
import { priorityLabel, priorityReason } from './priority';
import { stamp, useDesk } from './workspace-kit';

export type ReviewStatus =
  'ready' | 'dismissed' | 'undone' | { receipt?: Receipt; date: string; label: string };

export function PlanPreview({
  v,
  proposal,
  closeChat,
  onReset,
  afterApply,
  superseded,
  status,
  onStatus,
  onDraftChange,
}: {
  v: Student;
  proposal: Proposal;
  closeChat?: () => void;
  onReset?: () => void;
  afterApply?: () => void;
  superseded?: boolean;
  status?: ReviewStatus;
  onStatus?: (value: ReviewStatus) => void;
  onDraftChange?: (draft: Proposal) => void;
}) {
  const { applyEdit, undoEdit, recent, l, ar, busy, showDay, go } = useDesk();
  const [local, setLocal] = useState<ReviewStatus>('ready');
  const state = status ?? local;
  const set = onStatus ?? setLocal;
  const [error, fail] = useState(false);
  const [draft, editDraft] = useState(proposal);
  const p = onDraftChange ? proposal : draft;
  const edit = onDraftChange ?? editDraft;
  const last = plusDay(v.now.day, 30);
  // Receipts survive collapsing the chat. Resolve the latest inverse in case a
  // cancelled commitment was restored under a new calendar id.
  const receipt = typeof state === 'object' ? recent.find((r) => r.key === state.receipt?.key) : undefined;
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
        <strong role="status">
          {l('Saved', 'حُفظ')} · <bdi>{state.label}</bdi>
        </strong>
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
          {receipt && canUndo(v, receipt.undo) && (
            <button
              disabled={busy}
              onClick={async () => {
                if (await undoEdit(receipt)) {
                  set('undone');
                  onReset?.();
                } else fail(true);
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
  if (superseded)
    return (
      <small>
        {l('Earlier draft · see the latest change below.', 'مسودة سابقة · راجع آخر تعديل أدناه.')}
      </small>
    );
  const preview = schedulePreview(v, p);
  const reset = (value: 'undone' | 'dismissed') => {
    set(value);
    onReset?.();
  };
  const invalid =
    preview.blocked ||
    ((p.kind === 'hold' || p.kind === 'revise') &&
      p.value?.date === v.now.day &&
      p.value.start < v.now.minute &&
      (p.value.end <= v.now.minute || p.kind === 'revise') &&
      (!('before' in p) || p.before.start !== p.value.start));
  // Name what is in the way, so the student knows what to change.
  const wanted = p.kind === 'hold' || p.kind === 'revise' ? p.value : null;
  const moving = p.kind === 'revise' ? p.before.id : undefined;
  const clash =
    invalid && wanted
      ? allHolds(v.journal).find((h) => h.id !== moving && collides([h], wanted))
      : undefined;
  const needsRecovery = p.kind === 'hold' && preview.valid && preview.conflicts.length > 0;
  const task =
    p.kind === 'shift' || p.kind === 'log' || p.kind === 'priority'
      ? v.jobs.find((t) => t.id === p.id)
      : undefined;
  const describe = (w: StudyWindow) =>
    (w.only ? l('Only on ', 'فقط في ') : l('From ', 'بدءًا من ')) +
    stamp(w.date, ar) +
    (w.from ? ' · ' + clock(w.from) : '') +
    (w.afterId
      ? l(' after ', ' بعد ') +
        (v.journal.holds.find((h) => h.id === w.afterId)?.label ?? l('event', 'الموعد'))
      : '');
  const event = (h: Omit<Hold, 'id'>) => (
    <>
      <bdi>{h.label}</bdi> · {stamp(h.date, ar)} ·{' '}
      <bdi>
        {clock(h.start)}–{clock(h.end)}
      </bdi>
      {h.weekly && l(' · Every week', ' · كل أسبوع')}
    </>
  );
  const label =
    p.kind === 'priority'
      ? task?.title + ' · ' + priorityLabel(p.value, ar)
      : p.kind === 'extend'
        ? l('Tonight only', 'الليلة فقط') + ' · ' + clock(p.end)
        : p.kind === 'log'
          ? task?.title + ' · ' + (p.to - p.from) + l(' min saved', ' د محفوظة')
          : p.kind === 'shift'
            ? task?.title + ' · ' + (p.window ? describe(p.window) : l('Flexible', 'مرن'))
            : p.kind === 'hold'
              ? p.value.label + ' · ' + clock(p.value.start)
              : p.kind === 'revise'
                ? p.value
                  ? p.value.label + ' · ' + clock(p.value.start)
                  : l('Cancelled ', 'أُلغي ') + p.before.label
                : p.tasks.map((t) => t.title).join(' · ');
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
    const result = await applyEdit(p, label);
    if (!result) return fail(true);
    const date = preview.firstDay ?? v.now.day;
    set({ receipt: result.receipt, date, label });
    if (closeChat) showDay(date);
    afterApply?.();
  }
  return (
    <section className="plan-preview" aria-label={l('Plan preview', 'معاينة الخطة')}>
      <strong>
        <CalendarCheck size={16} />
        {l('Plan preview', 'معاينة الخطة')}
      </strong>
      {p.kind === 'hold' ? (
        <p>{event(p.value)}</p>
      ) : p.kind === 'revise' ? (
        <div className="change-pair">
          <p>
            <small>{l('Before', 'قبل')}</small>
            {event(p.before)}
          </p>
          <p>
            <small>{l('After', 'بعد')}</small>
            {p.value ? event(p.value) : l('Remove this commitment', 'إلغاء هذا الموعد')}
          </p>
        </div>
      ) : p.kind === 'priority' ? (
        <>
          <p>
            <bdi>{task?.title}</bdi> · {priorityLabel(p.before, ar)} → {priorityLabel(p.value, ar)}
          </p>
          <small>
            {task && (
              <>
                {l('Due ', 'التسليم ')}
                {stamp(task.due, ar)} · {clock(task.by)}
                <br />
              </>
            )}
            {preview.priorityCost.length
              ? priorityReason(preview.priorityCost[0], v.now.day, ar)
              : preview.conflicts.length
                ? l('The remaining shortfall is shown below.', 'يظهر الوقت الناقص أدناه.')
                : preview.added.length
                  ? l('Other deadlines still fit.', 'تتسع الخطة للمواعيد الأخرى.')
                  : l('The times already match this order.', 'المواعيد تتوافق مع هذا الترتيب.')}
          </small>
        </>
      ) : p.kind === 'shift' ? (
        <p>
          <bdi>{task?.title}</bdi> · {p.window ? describe(p.window) : l('Flexible', 'مرن')}
          <br />
          {task && l('Deadline stays ', 'يبقى التسليم ')}
          {task && stamp(task.due, ar)} · {task && clock(task.by)}
        </p>
      ) : p.kind === 'log' ? (
        <p>
          <bdi>{task?.title}</bdi> · {p.to - p.from}
          {l(' min worked', ' د أنجزتها')}
          <br />
          {task && (
            <>
              {task.minutes - p.from} → {task.minutes - p.to}
              {l(' min left', ' د متبقية')}
              {task.minutes === p.to && l(' · Mark done here only', ' · إتمام هنا فقط')}
            </>
          )}
        </p>
      ) : p.kind === 'extend' ? (
        <p>
          {l('Tonight only', 'الليلة فقط')} ·{' '}
          <bdi>
            {clock(p.from)} → {clock(p.end)}
          </bdi>
          <br />
          {l('Your usual finish stays at ', 'يبقى موعد انتهائك المعتاد في ')}
          {clock(v.journal.prefs.end)}.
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
                  {t.window && (
                    <>
                      <br />
                      {describe(t.window)}
                    </>
                  )}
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
                <label>
                  {l('Study date (optional)', 'يوم الدراسة (اختياري)')}
                  <input
                    type="date"
                    min={v.now.day}
                    max={t.due || last}
                    value={t.window?.date ?? ''}
                    onChange={(e) =>
                      update({
                        window: e.target.value
                          ? { date: e.target.value, only: t.window?.only ?? true, from: t.window?.from ?? 0 }
                          : undefined,
                      })
                    }
                  />
                </label>
                {t.window && (
                  <>
                    <label>
                      {l('Start after', 'ابدأ بعد')}
                      <input
                        type="time"
                        value={clock(t.window.from)}
                        onChange={(e) =>
                          update({
                            window: {
                              date: t.window!.date,
                              only: t.window!.only,
                              from: e.target.valueAsNumber / 60000 || 0,
                            },
                          })
                        }
                      />
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={t.window.only}
                        onChange={(e) => update({ window: { ...t.window!, only: e.target.checked } })}
                      />
                      {l('This date only', 'هذا اليوم فقط')}
                    </label>
                  </>
                )}
              </fieldset>
            </details>
          );
        })
      )}
      {p.kind !== 'priority' && preview.newPriorityCost && (
        <small>{priorityReason(preview.newPriorityCost, v.now.day, ar)}</small>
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
        !invalid &&
        !preview.removed.length && <small>{l('No work needs moving.', 'لا حاجة لنقل أي مهمة.')}</small>
      )}
      {preview.conflicts.map((c) => (
        <p className="shortfall" key={c.task.id}>
          {c.task.title} · {c.minutes} {l('min won’t fit before the deadline.', 'دقيقة لا تتّسع قبل الموعد.')}
        </p>
      ))}
      {needsRecovery && (
        <p className="review-note">
          {l(
            'This saves only your time away. Review the remaining work in Today.',
            'سيُحفظ وقت غيابك فقط. راجع العمل المتبقي في «اليوم».',
          )}
        </p>
      )}
      {invalid && (!preview.valid || !preview.conflicts.length) && (
        <small>
          {clash ? (
            <>
              <bdi>{clash.label}</bdi>{' '}
              {l('is already there', 'في الوقت نفسه')}, {clock(clash.start)}–{clock(clash.end)}.{' '}
              {l('Give me another time, or cancel it first.', 'اختر وقتًا آخر أو ألغِه أولًا.')}
            </>
          ) : (
            l(
              'Check the dates and times. A commitment may overlap or this item may have changed.',
              'راجع المواعيد والمدد والالتزامات الحالية.',
            )
          )}
        </small>
      )}
      <div className="row">
        <button className="primary" disabled={busy || invalid} onClick={approve}>
          {p.kind === 'log'
            ? l('Save minutes', 'حفظ الدقائق')
            : needsRecovery
              ? l('Save time away', 'احفظ وقت الغياب')
              : p.kind === 'priority'
                ? l('Set priority', 'اعتماد الأولوية')
                : p.kind === 'extend'
                  ? l('Apply tonight only', 'اعتمد لليلة فقط')
                  : l('Apply plan', 'اعتماد الخطة')}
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
