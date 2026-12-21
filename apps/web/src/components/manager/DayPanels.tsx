import { useState } from 'react';
import { CalendarClock, Check, ChevronRight, Clock3, History, Moon, Sunrise, Undo2 } from 'lucide-react';
import { clock, endOn, minute, plusDay, type Student, type Work } from '@murshid/core/compass';
import { PlanPreview } from './PlanPreview';
import { form, Source, useDesk, val } from './workspace-kit';
import { canUndo, type Proposal } from './proposals';
import { answerFromPlan, dueLabel, lastStart, lighterOption, type dayFacts } from './day';
type Facts = ReturnType<typeof dayFacts>;
type Props = { v: Student; d: Facts };

export function Decision({ v, d }: Props) {
  const { l, ar, go, ask, notice } = useDesk();
  const [review, set] = useState(false);
  const urgent = d.conflicts[0];
  if (!urgent) return null;
  const { task, minutes } = urgent;
  const fix = d.fix;
  const option = fix ?? d.release;
  const latest = fix ? lastStart(v, d) : undefined;
  const total = d.conflicts.reduce((sum, x) => sum + x.minutes, 0);
  return (
    <section className="paper day-decision" aria-label={l('Deadline at risk', 'موعد يحتاج اهتمامًا')}>
      <div className="decision-title">
        <CalendarClock />
        {l('Needs time', 'يحتاج إلى وقت')} · {dueLabel(task, d.today, ar)}
      </div>
      <h2>
        <bdi>{task.title}</bdi> · {minutes}
        {l(' min short', ' د خارج الجدول')}
      </h2>
      {d.conflicts.slice(1).map((c) => (
        <p key={c.task.id}>
          {c.task.title} · {c.minutes}
          {l(' min short', ' د خارج الجدول')} · {dueLabel(c.task, d.today, ar)}
        </p>
      ))}
      <p>
        {d.release
          ? l(
              'Your chosen study date no longer fits. Review a different time before the same deadline.',
              'لم يعد يوم الدراسة مناسبًا. راجع وقتًا آخر قبل موعد التسليم نفسه.',
            )
          : task.due === d.tomorrow && task.by <= v.journal.prefs.start
            ? l('Your next study window opens after this is due.', 'تبدأ فترة دراستك غدًا بعد موعد التسليم.')
            : l('There isn’t enough study time before the deadline.', 'لا يتوفر وقت كافٍ قبل التسليم.')}
        {fix && (
          <>
            {' '}
            {latest !== undefined && (
              <>
                {l('Start by ', 'ابدأ بحلول ')}
                <bdi>{clock(latest)}</bdi>
                {l(' and finish by ', ' وانتهِ بحلول ')}
              </>
            )}
            {latest === undefined && l('Finish by ', 'انتهِ بحلول ')}
            <bdi>{clock(fix.end)}</bdi>
            {l(' tonight to fit the extra ', ' الليلة لإتاحة ')}
            {total}
            {l(' min.', ' د متبقية.')}
          </>
        )}
      </p>
      {review && option ? (
        <PlanPreview
          v={v}
          proposal={option}
          key={fix ? fix.date + fix.from + ':' + fix.end : task.id}
          onReset={() => set(false)}
          afterApply={() => {
            set(false);
            notice(
              fix
                ? l('Tonight’s plan is updated.', 'تم تحديث خطة الليلة.')
                : l('New study time saved.', 'تم حفظ وقت الدراسة الجديد.'),
            );
          }}
        />
      ) : (
        <div className="row">
          {option && (
            <button className="primary" onClick={() => set(true)}>
              {fix ? l('Review tonight', 'راجع خطة الليلة') : l('Review another time', 'مراجعة وقت آخر')}
              <ChevronRight />
            </button>
          )}
          {!option && (
            <button className="primary" onClick={ask}>
              {l('Ask for help', 'اطلب مساعدة')}
            </button>
          )}
          <button onClick={() => go('settings')}>{l('Change usual hours', 'غيّر الساعات المعتادة')}</button>
        </div>
      )}
    </section>
  );
}

export function Overdue({ v, d }: Props) {
  const { l, ar, go } = useDesk();
  if (!d.overdue.length) return null;
  const school = d.overdue.some((t) => !v.journal.personal.some((p) => p.id === t.id));
  return (
    <section className="paper stack day-recap overdue">
      <header>
        <h2>
          <Clock3 />
          {l('Past due', 'فات الموعد')} · {d.overdue.length}
        </h2>
        <button className="quiet-link" onClick={() => go('work')}>
          {l('Review work', 'راجع المهام')} <ChevronRight />
        </button>
      </header>
      {d.overdue.slice(0, 3).map((task) => (
        <div className="line" key={task.id}>
          <div>
            <strong>
              <bdi>{task.title}</bdi>
            </strong>
            <p>{dueLabel(task, d.today, ar)}</p>
          </div>
          <Source task={task} />
        </div>
      ))}
      <p>
        {school
          ? l('Check Teams or ask your teacher about late work.', 'راجع تيمز أو اسأل معلمك عن العمل المتأخر.')
          : l('These personal tasks are still open.', 'هذه المهام الشخصية لا تزال مفتوحة.')}
      </p>
    </section>
  );
}

export function LighterEvening({ v, d }: Props) {
  const { l, ar } = useDesk();
  const [shown, show] = useState(false);
  const move = shown ? lighterOption(v, d) : undefined;
  if (!d.sessions.length) return null;
  return (
    <div className="lighter">
      <button className="quiet-link" aria-expanded={shown} onClick={() => show(!shown)}>
        <Moon />
        {shown ? l('Hide options', 'إخفاء الخيارات') : l('What can wait?', 'ما الذي يمكن تأجيله؟')}
      </button>
      {shown && (
        <>
          <p>{answerFromPlan(v, 'delay', ar)}</p>
          {move && (
            <PlanPreview
              key={move.id}
              v={v}
              proposal={move}
              onReset={() => show(false)}
              afterApply={() => show(false)}
            />
          )}
        </>
      )}
    </div>
  );
}

export function Recap({ v, d }: Props) {
  const { l, go } = useDesk();
  const school = d.completed.filter((t) => t.school);
  const next = d.upcoming[0];
  const work = [...new Set(d.upcoming.map((s) => s.task.title))];
  if (!d.completed.length && !next) return null;
  return (
    <section className="paper stack day-recap">
      {!!d.completed.length && (
        <>
          <header>
            <h2>
              <Check />
              {l('Done today', 'أُنجز اليوم')} · {d.completed.length}
            </h2>
            <button className="quiet-link" onClick={() => go('work')}>
              {l('All work', 'كل المهام')}
              <ChevronRight />
            </button>
          </header>
          {d.completed.map(({ task, school }) => (
            <div className="line" key={task.id}>
              <Check />
              <div>
                <strong>{task.title}</strong>
                <p>{school ? l('Done in Murshid', 'مكتمل في مرشد') : l('Personal task', 'مهمة شخصية')}</p>
              </div>
              <Source task={task} />
            </div>
          ))}
          {!!school.length && (
            <p className="recap-note">
              {l(
                'Check submission in Teams. Marking work done here only updates your plan.',
                'تحقق من التسليم في تيمز. إتمام المهام هنا يحدّث خطتك فقط.',
              )}
            </p>
          )}
        </>
      )}
      {next && (
        <div className="tomorrow">
          <h2>
            <Sunrise />
            {l('Tomorrow', 'غدًا')} · {d.tomorrowMinutes} {l('min', 'د')}
          </h2>
          <p>{work.join(l(', ', '، '))}</p>
          <p>
            <bdi>
              {clock(next.at)}–{clock(d.upcoming.at(-1)!.end)}
            </bdi>{' '}
            · {l('Usual finish', 'الانتهاء المعتاد')} <bdi>{clock(v.journal.prefs.end)}</bdi>
          </p>
        </div>
      )}
    </section>
  );
}

export function WorkTiming({ v, task }: { v: Student; task: Work }) {
  const { l, notice, focus } = useDesk();
  const [editing, edit] = useState(false);
  const [proposal, preview] = useState<Proposal>();
  const before = v.journal.timing?.[task.id] ?? null;
  const anchor = v.journal.holds.find((h) => h.id === before?.afterId);
  const last = plusDay(v.now.day, 30);
  if (focus.activeId === task.id || task.due < v.now.day) return null;
  if (!editing)
    return (
      <button className="quiet-link" onClick={() => edit(true)}>
        <CalendarClock />
        {l('Change study time', 'تعديل وقت الدراسة')}
      </button>
    );
  const reset = () => {
    preview(undefined);
    edit(false);
  };
  return (
    <section className="timing-control">
      {proposal ? (
        <PlanPreview
          v={v}
          proposal={proposal}
          onReset={() => preview(undefined)}
          afterApply={() => {
            reset();
            notice(
              l(
                'Study time updated. Your deadline is unchanged.',
                'تم تغيير وقت الدراسة دون تغيير موعد التسليم.',
              ),
            );
          }}
        />
      ) : (
        <form
          onSubmit={form((data) => {
            const date = val(data, 'day');
            const from = minute(val(data, 'from'));
            preview({ kind: 'shift', id: task.id, before, window: { date, from, only: data.has('only') } });
          })}
        >
          <p>
            {l('Your deadline stays the same.', 'يبقى موعد التسليم كما هو.')}
            {anchor && (
              <>
                {' '}
                {l('A new time replaces the link to ', 'سيحلّ الوقت الجديد محلّ الارتباط بـ ')}
                <bdi>{anchor.label}</bdi>.
              </>
            )}
          </p>
          <div className="timing-fields">
            <label>
              {l('Study date', 'يوم الدراسة')}
              <input
                required
                type="date"
                name="day"
                min={v.now.day}
                max={task.due < last ? task.due : last}
                defaultValue={before && before.date > v.now.day ? before.date : v.now.day}
              />
            </label>
            <label>
              {l('Start after', 'ابدأ بعد')}
              <input
                required
                type="time"
                name="from"
                defaultValue={clock(before?.from || v.journal.prefs.start)}
              />
            </label>
          </div>
          <label className="check">
            <input type="checkbox" name="only" defaultChecked={before?.only ?? true} />
            {l('This date only', 'هذا اليوم فقط')}
          </label>
          <div className="row">
            <button className="primary">{l('Preview change', 'معاينة التعديل')}</button>
            {before && (
              <button
                type="button"
                onClick={() => preview({ kind: 'shift', id: task.id, before, window: null })}
              >
                {l('Allow any study time', 'السماح بأي وقت للدراسة')}
              </button>
            )}
            <button type="button" onClick={reset}>
              {l('Cancel', 'إلغاء')}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function RecentChanges({ v }: { v: Student }) {
  const { recent, undoEdit, l, busy, notice } = useDesk();
  const items = recent.filter((item) => canUndo(v, item.undo));
  const end = endOn(v.journal, v.now.day);
  if (!items.length && end === v.journal.prefs.end) return null;
  return (
    <section className="paper stack recent-changes">
      {end !== v.journal.prefs.end && (
        <p>
          <Clock3 />
          {l('Tonight only', 'الليلة فقط')} · {clock(end)}. {l('Tomorrow', 'غدًا')} ·{' '}
          {clock(v.journal.prefs.end)}
        </p>
      )}
      {!!items.length && (
        <details>
          <summary>
            <History />
            {l('Recent changes', 'التعديلات الأخيرة')} ({items.length}) <ChevronRight />
          </summary>
          {items.map((item) => (
            <div className="line" key={item.key}>
              <div>{item.label}</div>
              <button
                disabled={busy}
                onClick={async () => {
                  if (!(await undoEdit(item)))
                    notice(l('Please check your current plan.', 'تحقق من خطتك الحالية.'));
                }}
              >
                <Undo2 />
                {l('Undo', 'تراجع')}
              </button>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
