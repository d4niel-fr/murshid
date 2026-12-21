import { eventFields, type Proposal } from './proposals';
import { dayFacts, dueLabel, remaining } from './day';
import { Decision, LighterEvening, Overdue, Recap, RecentChanges, WorkTiming } from './DayPanels';
import { PlanPreview } from './PlanPreview';
import { PanelScene } from '@murshid/design/panels';
import { useState, useEffect, useMemo } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  ChevronLeft,
  Circle,
  CalendarClock,
  Pencil,
  ListChecks,
  Clock3,
  FileDown,
  Flame,
  Plus,
  SlidersHorizontal,
  LockKeyhole,
  CalendarPlus,
  X,
} from 'lucide-react';
import {
  arrange,
  plusDay,
  clock,
  minute,
  occurs,
  type Hold,
  type Student,
  type Work,
  type Signal,
} from '@murshid/core/compass';
import { Glyph, Sheet, form, val, stamp, Source, Submit, useDesk } from './workspace-kit';
import { Explore, Suggestion } from './Explore';
import type { Work as FileWork } from './plan';

export async function output(v: Student, ar: boolean, kind: 'pdf' | 'calendar') {
  const files = await import('./files');
  const { blocks, conflicts, open } = arrange(v.journal, v.jobs, v.now);
  const map = (w: Work): FileWork => ({
    id: w.id,
    owner: 'student',
    title: w.title,
    subject: w.subject,
    date: w.due,
    resource: w.url,
    minutes: w.minutes,
    group: '',
  });
  const plan = {
    blocks: blocks.map((b) => ({ ...b, task: map(b.task) })),
    conflicts: conflicts.map((b) => ({ ...b, task: map(b.task) })),
    closed: [],
  };
  if (kind === 'pdf') await files.pdf(plan, open.map(map), v.journal.prefs.place, ar, false);
  else files.calendar(plan, open.map(map), v.journal.prefs.place);
}
export function StudentBoard({ v }: { v: Student }) {
  const {
    l,
    ar,
    dock,
    selectedDay,
    open,
    close,
    tab,
    dialog,
    draft,
    send,
    notice,
    demo,
    go,
    latestChange,
    applyEdit,
    focus,
  } = useDesk();
  const { journal: j, now, jobs, score } = v,
    p = j.prefs;
  const { active: timer, start, forecast, activeId } = focus;
  const d = useMemo(() => dayFacts(forecast ?? v), [forecast, v]);
  const { blocks, conflicts, open: pending, finish } = d;
  const [editEvent, edit] = useState<Hold>();
  const [pendingEdit, preview] = useState<Proposal>();
  const [hidden, hideChange] = useState('');
  const editHold = (h: Hold) => {
    edit(h);
    preview(undefined);
    open('edit-hold', eventFields(h));
  };
  const release = async (h: Hold) => {
    if (await applyEdit({ kind: 'revise', before: h, value: null }, l('Cancelled ', 'أُلغي ') + h.label))
      notice(l('Time released. Undo in Recent changes.', 'تم إلغاء الحجز. تراجع من التعديلات الأخيرة.'));
  };
  const [offset, day] = useState(0),
    [page, week] = useState(0);
  useEffect(() => {
    if (!selectedDay) return;
    const diff = Math.max(0, Math.round((Date.parse(selectedDay.date) - Date.parse(now.day)) / 86400000));
    day(diff % 7);
    week(Math.floor(diff / 7));
  }, [selectedDay, now.day]);
  const next = d.sessions[0];
  const eveningRecap =
    !next && !conflicts.length && !timer && (d.completed.length > 0 || !!d.upcoming.length);
  const dayLabel = (date: string) =>
    date === now.day
      ? l('Today', 'اليوم')
      : date === plusDay(now.day, 1)
        ? l('Tomorrow', 'غدًا')
        : stamp(date, ar);
  const min = l('min', 'د');
  const date = plusDay(now.day, offset + page * 7);
  const sessions = blocks.filter((b) => b.date === date);
  const holds = j.holds.filter((h) => occurs(h, date));
  const list = [...sessions, ...holds.map((h) => ({ ...h, at: h.start }))].sort((a, b) => a.at - b.at);
  const busy = j.holds.filter((h) => h.date >= now.day || h.weekly);
  const signal = j.signalDate === now.day ? j.signal : 'off';
  async function done(task: Work) {
    const result = await send({ kind: 'complete', id: task.id });
    if (result?.role === 'student') {
      const finished = result.journal.finishes.find((f) => f.id === task.id);
      notice(
        finished?.earned
          ? l('+10 XP · Remember to submit in Teams.', '+10 نقاط · تذكّر التسليم في تيمز.')
          : finished
            ? l('+5 XP · Personal task complete.', '+5 نقاط · تمت المهمة الشخصية.')
            : l('Session saved. I adjusted the rest.', 'حفظت الجلسة وعدّلت بقية الخطة.'),
      );
    }
  }
  async function saveFile(kind: 'pdf' | 'calendar') {
    try {
      await output(v, ar, kind);
    } catch {
      notice(l('Could not export your plan.', 'تعذّر تصدير الخطة.'));
    }
  }
  const exports = (
    <div className="row">
      <button onClick={() => saveFile('pdf')}>
        <FileDown />
        PDF
      </button>
      <button onClick={() => saveFile('calendar')}>
        <CalendarPlus />
        {l('Calendar', 'التقويم')}
      </button>
    </div>
  );
  const status = (
    <section className="paper stack">
      <div className="row">
        <h2>{l('How’s the load?', 'كيف تشعر اليوم؟')}</h2>
        <LockKeyhole />
      </div>
      <p>
        {l(
          'Only the status you choose is shared with your teachers and supervisor until midnight GST.',
          'تتم مشاركة حالتك المختارة فقط مع معلميك والمشرف حتى منتصف الليل بتوقيت الإمارات.',
        )}
      </p>
      <div className="choices" role="group" aria-label={l('Check-in', 'الحالة')}>
        {(['off', 'okay', 'busy', 'support'] as Signal[]).map((x, i) => (
          <button
            key={x}
            aria-pressed={signal === x}
            onClick={() => send({ kind: 'status', signal: x }, l('Status updated', 'تم تحديث الحالة'))}
          >
            {
              [
                l('Private', 'خاص'),
                l('I’m okay', 'بخير'),
                l('Overwhelmed', 'مرهق'),
                l('Please check in', 'أحتاج دعمًا'),
              ][i]
            }
          </button>
        ))}
      </div>
    </section>
  );
  const points = (
    <section className="paper score">
      <div>
        <small>{l('Your streak', 'سلسلتك')}</small>
        <h2>
          <Flame /> {score.streak}{' '}
          {l(score.streak === 1 ? 'day' : 'days', score.streak === 1 ? 'يوم' : 'أيام')} · {score.xp} XP
        </h2>
        <p>
          {v.race
            ? l('This week', 'هذا الأسبوع') +
              ' · ' +
              score.week +
              ' XP · ' +
              (v.race.count > 1
                ? '#' + v.race.rank + ' / ' + v.race.count
                : l('Waiting for classmates', 'بانتظار زملاء الصف'))
            : l(
                '+5 XP for personal tasks. +10 for Teams. Only Teams XP counts in the weekly race.',
                '٥ نقاط للمهمة الشخصية و١٠ لتيمز. نقاط تيمز فقط للسباق الأسبوعي.',
              )}
        </p>
      </div>
    </section>
  );
  const rhythm = (
    <form
      onSubmit={form(async (f) => {
        const prefs = {
          start: minute(val(f, 'start')),
          end: minute(val(f, 'end')),
          focus: +val(f, 'focus'),
          place: val(f, 'place'),
          share: f.has('share'),
          race: f.has('race'),
        };
        if (prefs.end - prefs.start < 15)
          return notice(
            l('Choose at least 15 minutes on the same day.', 'اختر ١٥ دقيقة على الأقل في اليوم نفسه.'),
          );
        if (await send({ kind: 'settings', prefs }, l('I rebuilt your plan.', 'عدّلت خطتك.'))) go('home');
      })}
    >
      <div className="pair">
        <label>
          {l('Start after', 'ابدأ بعد')}
          <input name="start" type="time" required defaultValue={clock(p.start)} />
        </label>
        <label>
          {l('Finish by', 'انتهِ قبل')}
          <input name="end" type="time" required defaultValue={clock(p.end)} />
        </label>
      </div>
      <div className="pair">
        <label>
          {l('Focus minutes', 'دقائق التركيز')}
          <input type="number" min={10} max={90} required name="focus" defaultValue={p.focus} />
        </label>
        <label>
          {l('Study spot', 'مكان الدراسة')}
          <input name="place" placeholder={l('Optional', 'اختياري')} defaultValue={p.place} maxLength={60} />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" name="share" defaultChecked={p.share} />
        {l('Share workload estimates with staff', 'شارك تقديرات العبء مع المدرسة')}
      </label>
      <p>
        {l(
          'Assigned teachers and supervisors can see daily capacity estimates, school workload and planned tasks. Your personal events, location and hours stay private. School completion counts are always visible.',
          'يرى المعلم والمشرف تقديرات الوقت والعبء الدراسي والمهام المجدولة. تظل مناسباتك ومكانك وساعاتك خاصة. تظهر أعداد المهام المدرسية المنجزة دائمًا.',
        )}
      </p>
      <label className="check">
        <input type="checkbox" name="race" defaultChecked={p.race} />
        {l(
          'Join the weekly XP race. Only your own rank is shown.',
          'شارك في سباق النقاط الأسبوعي. يظهر لك ترتيبك فقط.',
        )}
      </label>
      <Submit>{l('Save my rhythm', 'احفظ إعداداتي')}</Submit>
    </form>
  );
  const weekView = (
    <section className="paper stack mw-week" data-point="plan">
      <header>
        <h2>
          {tab === 'home' && date === now.day
            ? l('Today’s timeline', 'جدول اليوم')
            : l('Your week', 'أسبوعك')}
        </h2>
        <div className="row">
          <button
            disabled={!page}
            onClick={() => week(page - 1)}
            aria-label={l('Previous week', 'الأسبوع السابق')}
          >
            <ChevronLeft />
          </button>
          <button
            onClick={() => {
              week(0);
              day(0);
            }}
          >
            {l('Today', 'اليوم')}
          </button>
          <button
            disabled={page >= 4}
            onClick={() => week(page + 1)}
            aria-label={l('Next week', 'الأسبوع التالي')}
          >
            <ChevronRight />
          </button>
        </div>
      </header>
      <div className="days" role="group" aria-label={l('Day', 'اليوم')} data-rows="horizontal">
        {Array.from({ length: 7 }, (_, i) => {
          const d = plusDay(now.day, page * 7 + i);
          return (
            <button
              key={d}
              data-row=""
              aria-label={stamp(d, ar)}
              aria-pressed={i === offset}
              onClick={() => day(i)}
            >
              <small>
                {new Date(d + 'T12:00').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', { weekday: 'short' })}
              </small>
              {+d.slice(-2)}
              <i className={blocks.some((b) => b.date === d) ? 'dot' : ''} />
            </button>
          );
        })}
      </div>
      {date === now.day &&
        d.completed.length > 0 &&
        (tab !== 'home' || (d.sessions.length > 0 && !d.completed.some((c) => c.school))) && (
          <div className="timeline-finished">
            {d.completed.map((c) => (
              <div key={c.task.id}>
                <Check />
                <s>{c.task.title}</s>
                <small>{l('Done', 'تم')}</small>
              </div>
            ))}
          </div>
        )}
      {list.length ? (
        list.map((b) => (
          <div
            className="line"
            data-entry={
              'task' in b
                ? activeId === b.task.id && b === d.sessions.find((slot) => slot.task.id === activeId)
                  ? 'current'
                  : 'study'
                : 'protected'
            }
            key={b.at + ('task' in b ? b.task.id : b.id)}
          >
            <time dir="ltr">
              {clock(b.at)} – {clock(b.end)}
            </time>
            {'task' in b ? (
              <>
                <div>
                  <strong>{b.task.title}</strong>
                  <p>
                    {activeId === b.task.id && b === d.sessions.find((slot) => slot.task.id === activeId)
                      ? l('In focus · ', 'تركيز · ')
                      : ''}
                    {b.task.subject} {p.place}
                  </p>
                </div>
                <Source task={b.task} />
              </>
            ) : (
              <>
                <div>
                  <strong>{b.label}</strong>
                  <p>{l('Protected · Only you', 'محجوز · خاص بك')}</p>
                </div>
                <button
                  aria-label={l('Edit event', 'تعديل الموعد') + ' · ' + b.label}
                  className="icon"
                  onClick={() => editHold(b)}
                >
                  <Pencil />
                </button>
                <button
                  aria-label={l('Remove event', 'حذف الموعد') + ' · ' + b.label}
                  className="icon"
                  onClick={() => release(b)}
                >
                  <X />
                </button>
              </>
            )}
          </div>
        ))
      ) : (
        <p className="mw-free">
          <CalendarClock />
          {l('No work scheduled. Enjoy the time.', 'لا مهام مجدولة. استمتع بوقتك.')}
        </p>
      )}
      <footer>
        <button onClick={() => open('hold', { date, label: '', start: 1080, end: 1140, weekly: false })}>
          <Plus />
          {l('Protect time', 'احجز وقتًا')}
        </button>
        {exports}
      </footer>
    </section>
  );
  const workList = (
    <section className="paper stack mw-tasks" data-rows="">
      <header>
        <h2>{l('Your work', 'مهامك')}</h2>
        <button onClick={() => open('own')}>
          <Plus />
          {l('Personal task', 'مهمة شخصية')}
        </button>
      </header>
      {demo && (
        <button className="tint" onClick={() => open('source')}>
          {l('Try a Teams notice', 'جرّب إشعار تيمز')}
          <ArrowUpRight />
        </button>
      )}
      <p>
        {l(
          'Teams is where you submit. Marking done updates your plan here.',
          'سلّم في تيمز. الإتمام هنا يحدّث خطتك فقط.',
        )}
      </p>
      {!jobs.length && (
        <div className="mw-empty">
          <ListChecks />
          <h3>{l('No tasks yet', 'لا مهام حتى الآن')}</h3>
        </div>
      )}
      {pending.map((w) => (
        <details key={w.id}>
          <summary data-row="">
            <Circle />
            <strong>{w.title}</strong>
            <span>
              {dayLabel(w.due)} · {clock(w.by)}
            </span>
            <ChevronRight />
          </summary>
          <p>
            {w.subject && <>{w.subject} · </>}
            {remaining(v, w)} {l('min left of ', 'د متبقية من ')}
            {w.minutes} {min}
            {j.timing?.[w.id] && (
              <>
                {' '}
                · {j.timing[w.id].only ? l('Only on ', 'فقط في ') : l('From ', 'بدءًا من ')}
                {stamp(j.timing[w.id].date, ar)}
                {j.timing[w.id].from > 0 && (
                  <>
                    {' '}
                    · <bdi>{clock(j.timing[w.id].from)}</bdi>
                  </>
                )}
              </>
            )}
          </p>
          <div className="row">
            <Source task={w} />
            <button onClick={() => done(w)} disabled={activeId === w.id}>
              <Check />
              {l('Done', 'تم')}
            </button>
            {j.personal.some((k) => k.id === w.id) && (
              <button disabled={activeId === w.id} onClick={() => send({ kind: 'remove', id: w.id })}>
                {l('Remove', 'حذف')}
              </button>
            )}
          </div>
          <form
            className="row"
            onSubmit={form((f) =>
              send(
                { kind: 'effort', id: w.id, minutes: +val(f, 'n') },
                l('Estimate updated', 'تم تعديل الوقت'),
              ),
            )}
          >
            <input
              aria-label={l('Total minutes', 'مجموع الدقائق')}
              type="number"
              min={Math.max(5, (j.progress[w.id] || 0) + 1)}
              max={600}
              defaultValue={w.minutes}
              name="n"
              required
            />
            <button disabled={activeId === w.id}>{l('Change minutes', 'تعديل الدقائق')}</button>
          </form>
          <form
            key={j.progress[w.id] || 0}
            className="row task-log"
            onSubmit={form(async (f) => {
              const from = j.progress[w.id] || 0;
              const n = +val(f, 'worked');
              if (
                await applyEdit(
                  { kind: 'log', id: w.id, from, to: from + n },
                  w.title + ' · ' + n + ' ' + min,
                )
              )
                notice(l('Progress saved.', 'حُفظ تقدمك.'));
            })}
          >
            <label>
              {l('Minutes worked', 'الدقائق المنجزة')}
              <input
                disabled={activeId === w.id}
                name="worked"
                type="number"
                required
                min={1}
                max={remaining(v, w)}
              />
            </label>
            <button disabled={activeId === w.id}>{l('Save minutes', 'حفظ الدقائق')}</button>
          </form>
          {activeId === w.id ? (
            <button onClick={() => go('home')}>{l('Return to timer', 'العودة للمؤقت')}</button>
          ) : (
            <WorkTiming v={v} task={w} />
          )}
        </details>
      ))}
      {jobs
        .filter((t) => !pending.includes(t))
        .map((t) => (
          <div className="line" key={t.id}>
            <Check />
            <s>{t.title}</s>
            <Source task={t} />
          </div>
        ))}
    </section>
  );
  if (tab === 'explore') return <Explore v={v} />;
  const name = v.actor.name && v.actor.name !== 'Me' ? ' ' + v.actor.name.split(' ')[0] : '';
  return (
    <>
      <div className="staffLead studentLead mp-stage">
        <PanelScene />
        <div className="mp-headline">
          <h1>
            {tab === 'home' ? (
              <>
                {timer
                  ? l('Focus time', 'وقت التركيز')
                  : conflicts.length
                    ? l('Let’s make room', 'لنجد وقتًا')
                    : finish
                      ? l('Finish by ', 'تنتهي في ') + clock(finish)
                      : d.overdue.length
                        ? l('Review late work', 'راجع المهام المتأخرة')
                        : d.completed.length
                          ? l('That’s it for today', 'أنجزت عمل اليوم')
                          : name
                            ? l('Hello', 'مرحبًا') + name
                            : l('Your day', 'يومك')}
                <span className="day-summary">
                  {timer
                    ? finish && !conflicts.length
                      ? l('Expected finish ', 'النهاية المتوقعة ') + clock(finish)
                      : l('Your plan updates when you save', 'يتحدّث الجدول عند الحفظ')
                    : conflicts.length
                      ? conflicts.reduce((s, c) => s + c.minutes, 0) +
                        l(' min still to schedule', ' د تحتاج وقتًا')
                      : finish
                        ? d.todayMinutes +
                          l(' min today', ' د اليوم') +
                          ' · ' +
                          new Set(d.sessions.map((b) => b.task.id)).size +
                          l(
                            new Set(d.sessions.map((b) => b.task.id)).size === 1 ? ' task' : ' tasks',
                            ' مهام',
                          )
                        : d.overdue.length
                          ? d.overdue.length + l(' past due', ' بعد الموعد')
                          : d.completed.length
                            ? d.completed.length + l(' done today', ' أُنجزت اليوم')
                            : l('Your evening is free', 'مساؤك لك')}
                </span>
              </>
            ) : tab === 'week' ? (
              l('Weekly plan', 'الخطة الأسبوعية')
            ) : tab === 'work' ? (
              l('Work', 'المهام')
            ) : (
              l('My rhythm', 'إعداداتي')
            )}
          </h1>
          <p>
            {new Date(now.day + 'T12:00').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              ...(tab === 'home' ? {} : { year: 'numeric' }),
            })}{' '}
            · GST
          </p>
        </div>
      </div>

      <div className="columns">
        <div className="stack">
          {tab === 'home' && (
            <>
              {latestChange && hidden !== latestChange && !timer && !conflicts.length && !eveningRecap && (
                <div className="day-change">
                  <span role="status">{latestChange}</span>
                  <button
                    aria-label={l('Dismiss update', 'أخفِ التحديث')}
                    className="icon"
                    onClick={() => hideChange(latestChange)}
                  >
                    <X />
                  </button>
                </div>
              )}
              {!timer && (
                <Decision v={v} d={d} key={d.today + ':' + (d.fix?.from ?? '') + ':' + (d.fix?.end ?? '')} />
              )}
              {eveningRecap && <Recap d={d} v={v} />}
              {(timer || next || (!conflicts.length && !eveningRecap && !d.overdue.length)) && (
                <div data-point="main" className="paper brief">
                  <section className="next">
                    {timer ? (
                      timer
                    ) : next ? (
                      <>
                        <small>
                          <CalendarClock />
                          {l('Up next', 'التالي')} · {dayLabel(next.date)} · {clock(next.at)}
                        </small>
                        <h2>{next.task.title}</h2>
                        <p>
                          {[next.task.subject, next.end - next.at + ' ' + min, p.place]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        <p className="next-deadline">
                          {l('Due ', 'التسليم ')}
                          {dueLabel(next.task, now.day, ar)} · {remaining(v, next.task)}{' '}
                          {l('min left', 'د متبقية')}
                        </p>
                        <div className="row">
                          <button className="primary" onClick={() => start(next.task, next.end - next.at)}>
                            {l('Start focus', 'ابدأ التركيز')}
                            <ChevronRight />
                          </button>
                          <Source task={next.task} />
                          <button onClick={() => done(next.task)}>
                            <Check />
                            {l('Done', 'تم')}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <small>
                          <ListChecks />
                          {l('Your briefing', 'ملخصك')}
                        </small>
                        <h2>
                          {pending.length
                            ? l('Check the deadlines below.', 'راجع المواعيد أدناه.')
                            : j.finishes.length
                              ? l('You’re all caught up.', 'أتممت مهامك.')
                              : l('Nothing due yet.', 'لا واجبات بعد.')}
                        </h2>
                        <p>
                          {j.finishes.length && !pending.length
                            ? l(
                                'Enjoy the time. Open Teams to check your submissions.',
                                'استمتع بوقتك. افتح تيمز لمراجعة تسليمك.',
                              )
                            : demo
                              ? l(
                                  'Try one task, then tell me when you’re going out. Watch the schedule change.',
                                  'جرّب مهمة ثم أخبرني بوقت خروجك وشاهد تغيّر الجدول.',
                                )
                              : l(
                                  'I’ll fit new Teams assignments around the time you protect.',
                                  'سأرتب واجبات تيمز حول وقتك الخاص.',
                                )}
                        </p>
                        <div className="row">
                          <button className="primary" onClick={() => open('own')}>
                            <Plus />
                            {l('Personal task', 'مهمة شخصية')}
                          </button>
                          {demo && (
                            <button onClick={() => open('source')}>
                              {l('Try a Teams notice', 'جرّب إشعار تيمز')}
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </section>
                  {next && !timer && !conflicts.length && <LighterEvening v={v} d={d} />}
                </div>
              )}
              <Overdue d={d} v={v} />
              <div ref={dock} data-point="ask" className="manager-dock" />
              <RecentChanges v={v} />
              {!eveningRecap && !!d.completed.length && !d.sessions.length && <Recap d={d} v={v} />}
            </>
          )}
          {tab === 'settings' ? (
            <section className="paper stack">
              <h2>{l('Study preferences', 'تفضيلات الدراسة')}</h2>
              {rhythm}
            </section>
          ) : tab === 'work' ? (
            workList
          ) : (
            weekView
          )}
          {tab === 'week' && workList}
          {tab === 'home' && !eveningRecap && (d.sessions.length > 0 || !d.completed.length) && (
            <Recap d={d} v={v} />
          )}
          {(tab === 'week' || tab === 'work') && <RecentChanges v={v} />}
          {tab === 'home' && !timer && !conflicts.length && <Suggestion v={v} />}
        </div>
        <aside className="stack mw-inspector">
          {tab !== 'settings' && (
            <section className="paper stack mw-time" data-point="privacy">
              <header>
                <h2>{l('Time for you', 'وقتك الخاص')}</h2>
                <button
                  className="icon"
                  aria-label={l('My rhythm', 'إعداداتي')}
                  onClick={() => go('settings')}
                >
                  <SlidersHorizontal />
                </button>
              </header>
              <p>
                <Clock3 />{' '}
                <bdi dir="ltr">
                  {clock(p.start)} – {clock(p.end)}
                </bdi>{' '}
                · {p.focus} {min}
              </p>
              {busy.map((h) => (
                <div className="line" key={h.id}>
                  <div>
                    <strong>{h.label}</strong>
                    <p>
                      {dayLabel(h.date)} ·{' '}
                      <bdi dir="ltr">
                        {clock(h.start)}–{clock(h.end)}
                      </bdi>{' '}
                      {h.weekly ? '↻' : ''}
                    </p>
                  </div>
                  <button
                    aria-label={l('Edit', 'تعديل') + ' · ' + h.label}
                    className="icon"
                    onClick={() => editHold(h)}
                  >
                    <Pencil />
                  </button>
                  <button className="icon" aria-label={l('Release', 'إلغاء')} onClick={() => release(h)}>
                    <X />
                  </button>
                </div>
              ))}
              <button onClick={() => open('hold')}>
                <Plus />
                {l('Protect time', 'احجز وقتًا')}
              </button>
            </section>
          )}
          {points}
          {status}
        </aside>
      </div>
      {(dialog === 'hold' || dialog === 'edit-hold') && (
        <Sheet
          title={
            dialog === 'edit-hold'
              ? l('Edit event', 'تعديل الموعد')
              : l('Keep this time free', 'احجز هذا الوقت')
          }
        >
          {dialog === 'edit-hold' && pendingEdit ? (
            <PlanPreview
              v={v}
              proposal={pendingEdit}
              onReset={() => preview(undefined)}
              afterApply={() => {
                close();
                preview(undefined);
                go('home');
              }}
            />
          ) : (
            <form
              onSubmit={form(async (d) => {
                const value = {
                  label: val(d, 'label'),
                  date: val(d, 'date'),
                  start: minute(val(d, 'start')),
                  end: minute(val(d, 'end')),
                  weekly: d.has('weekly'),
                };
                if (!value.label || value.start >= value.end)
                  return notice(l('Check the name and end time.', 'تحقق من الاسم ووقت الانتهاء.'));
                if (dialog === 'edit-hold' && editEvent) {
                  preview({ kind: 'revise', before: editEvent, value });
                  return;
                }
                if (await applyEdit({ kind: 'hold', value }, value.label + ' · ' + clock(value.start))) {
                  notice(l('Time protected. Your plan is up to date.', 'حجزت الوقت وعدّلت الخطة.'));
                  close();
                  go('home');
                }
              })}
            >
              <p>{l('Only you see these details.', 'أنت وحدك ترى هذه التفاصيل.')}</p>
              <label>
                {l('What’s happening?', 'المناسبة')}
                <input required name="label" defaultValue={draft?.label} maxLength={100} />
              </label>
              <label>
                {l('Date', 'التاريخ')}
                <input type="date" name="date" min={now.day} required defaultValue={draft?.date || now.day} />
              </label>
              <div className="pair">
                {['start', 'end'].map((x, i) => (
                  <label key={x}>
                    {i ? l('Until', 'حتى') : l('From', 'من')}
                    <input
                      type="time"
                      name={x}
                      required
                      defaultValue={clock(i ? (draft?.end ?? 1140) : (draft?.start ?? 1080))}
                    />
                  </label>
                ))}
              </div>
              <label className="check">
                <input type="checkbox" name="weekly" defaultChecked={draft?.weekly} />
                {l('Repeat weekly', 'كرّر أسبوعيًا')}
              </label>
              <Submit>
                {dialog === 'edit-hold'
                  ? l('Preview change', 'معاينة التعديل')
                  : l('Protect and replan', 'احجز وأعد الترتيب')}
              </Submit>
            </form>
          )}
        </Sheet>
      )}
      {dialog === 'own' && (
        <Sheet title={l('Personal task', 'مهمة شخصية')}>
          <form
            onSubmit={form(async (f) => {
              const value = {
                title: val(f, 'title'),
                subject: val(f, 'subject'),
                due: val(f, 'due'),
                by: minute(val(f, 'by')),
                minutes: +val(f, 'minutes'),
                url: val(f, 'url'),
              };
              if (!value.title || (value.url && !/^https:\/\//i.test(value.url)))
                return notice(
                  l('Use a title and an optional HTTPS link.', 'أضف عنوانًا ورابطًا آمنًا اختياريًا.'),
                );
              if (
                await send({ kind: 'own', value }, l('I checked your free time.', 'تحقّقت من وقتك المتاح.'))
              ) {
                close();
                go('home');
              }
            })}
          >
            <label>
              {l('What needs doing?', 'ما المهمة؟')}
              <input name="title" required maxLength={100} />
            </label>
            <div className="pair">
              <label>
                {l('By', 'تاريخ الإنجاز')}
                <input name="due" required type="date" min={now.day} defaultValue={plusDay(now.day, 2)} />
              </label>
              <label>
                {l('Time', 'الوقت')}
                <input name="by" type="time" required defaultValue="20:00" />
              </label>
            </div>
            <div className="pair">
              <label>
                {l('Minutes', 'الدقائق')}
                <input name="minutes" type="number" required min={5} max={600} defaultValue={45} />
              </label>
              <label>
                {l('Subject', 'المادة')}
                <input name="subject" maxLength={60} />
              </label>
            </div>
            <label>
              {l('Material link (optional)', 'رابط المواد (اختياري)')}
              <input name="url" type="url" maxLength={1200} />
            </label>
            <Submit>{l('Find time', 'ابحث عن وقت')}</Submit>
          </form>
        </Sheet>
      )}
    </>
  );
}
