import { PanelScene } from '@murshid/design/panels';
import { useState, useEffect } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  ChevronLeft,
  Circle,
  CalendarClock,
  Timer,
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
import { arrange, live, plusDay, clock, minute, type Student, type Work, type Signal } from '@murshid/core/compass';
import { Glyph, Sheet, form, val, stamp, Source, Submit, useDesk } from './workspace-kit';
import { GetStarted } from './GetStarted';
import { markStep } from './onboarding';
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
  const { l, ar, ask, open, close, tab, dialog, draft, send, notice, demo, go } = useDesk();
  const { journal: j, now, jobs, score } = v,
    p = j.prefs;
  const { blocks, conflicts, open: pending } = arrange(j, jobs, now);
  const [offset, day] = useState(0),
    [page, week] = useState(0);
  const [timer, start] = useState<{ until: number; task: Work; n: number } | null>(null);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!timer) return;
    const run = () => setLeft(Math.max(0, Math.ceil((timer.until - Date.now()) / 1000)));
    run();
    const id = setInterval(run, 1000);
    return () => clearInterval(id);
  }, [timer]);
  const next = blocks[0],
    today = blocks.filter((b) => b.date === now.day),
    finish = today.at(-1)?.end;
  const dayLabel = (date: string) =>
    date === now.day
      ? l('Today', 'اليوم')
      : date === plusDay(now.day, 1)
        ? l('Tomorrow', 'غدًا')
        : stamp(date, ar);
  const min = l('min', 'د');
  const date = plusDay(now.day, offset + page * 7);
  const sessions = blocks.filter((b) => b.date === date);
  const holds = j.holds.filter(
    (h) =>
      !h.skip?.includes(date) &&
      (h.date === date || (h.weekly && h.date < date && new Date(date).getDay() === new Date(h.date).getDay())),
  );
  const list = [...sessions, ...holds.map((h) => ({ ...h, at: h.start }))].sort((a, b) => a.at - b.at);
  const busy = j.holds.filter((h) => h.date >= now.day || h.weekly);
  const signal = live(j, now, v.reviewed);
  async function done(task: Work, n?: number) {
    const result = await send(
      n ? { kind: 'focus', id: task.id, minutes: n } : { kind: 'complete', id: task.id },
    );
    if (result?.role === 'student') {
      const finished = result.journal.finishes.find((f) => f.id === task.id);
      notice(
        finished?.earned
          ? l('+10 XP · Remember to submit in Teams.', '+10 نقاط · تذكّر التسليم في تيمز.')
          : finished
            ? l('+5 XP · Personal task complete.', '+5 نقاط · تمت المهمة الشخصية.')
            : l(
                `Session saved. ${task.title} has about ${task.minutes - (result.journal.progress[task.id] || 0)} minutes left, already in your plan.`,
                `حفظت الجلسة. تبقّى من ${task.title} نحو ${task.minutes - (result.journal.progress[task.id] || 0)} دقيقة وهي في خطتك.`,
              ),
      );
      if (timer?.task.id === task.id) start(null);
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
    <section className="paper stack" id="mw-load">
      <div className="row">
        <h2>{l('How’s the load?', 'كيف الضغط اليوم؟')}</h2>
        <LockKeyhole />
      </div>
      <p>
        {l(
          'Only the status you choose is shared with your teachers and supervisor. Statuses clear at midnight GST; a check-in request stays open until someone follows up.',
          'تتم مشاركة حالتك المختارة فقط مع معلميك والمشرف. تُمسح الحالة عند منتصف الليل بتوقيت الإمارات، ويبقى طلب المتابعة مفتوحًا حتى يتابع أحدهم.',
        )}
      </p>
      {v.reviewed && j.signal === 'support' && v.reviewed >= j.signalDate && (
        <p className="mw-caption">
          {l('Your school saw your request and followed up on ', 'رأت مدرستك طلبك وتابعته في ') + stamp(v.reviewed, ar) + '.'}
        </p>
      )}
      <div className="choices" role="group" aria-label={l('Check-in', 'الحالة')}>
        {(['off', 'okay', 'busy', 'support'] as Signal[]).map((x, i) => (
          <button
            key={x}
            aria-pressed={signal === x}
            onClick={() => {
              markStep(v.actor.id, 'load');
              return send(
                { kind: 'status', signal: x },
                x === 'support'
                  ? l('Your teachers and supervisor can see you asked for a check-in. It stays open until one of them follows up.', 'يرى معلموك ومشرفك أنك طلبت متابعة، ويبقى الطلب مفتوحًا حتى يتابع أحدهم.')
                  : x === 'busy'
                    ? l('Your teachers can see you’re overwhelmed today. It clears at midnight.', 'يرى معلموك أنك مرهق اليوم. تُمسح عند منتصف الليل.')
                    : x === 'okay'
                      ? l('Shared: you’re okay today.', 'تمت المشاركة: أنت بخير اليوم.')
                      : l('Your status is private again.', 'حالتك خاصة مجددًا.'),
              );
            }}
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
          <Flame /> {score.streak} {l(score.streak === 1 ? 'day' : 'days', 'أيام')} · {score.xp} XP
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
          'Off unless you turn it on (Aisha has, in this demo). Your own teachers and supervisor then see, for each day, how much study time you have free (capped at three hours) and which school work is due. Your personal events, place and hours stay private. How many school tasks you’ve finished is always visible to them.',
          'متوقفة ما لم تفعّلها (فعّلتها عائشة في هذا العرض). عندها يرى معلموك ومشرفك لكل يوم كم لديك من وقت دراسة متاح (بحد أقصى ثلاث ساعات) وما المستحق من العمل المدرسي. تبقى مناسباتك ومكانك وساعاتك خاصة. ويرون دائمًا عدد المهام المدرسية التي أنجزتها.',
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
        <h2>{l('Your week', 'أسبوعك')}</h2>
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
            disabled={page >= 3}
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
      {list.length ? (
        list.map((b) => (
          <div className="line" key={b.at + ('task' in b ? b.task.id : b.id)}>
            <time dir="ltr">
              {clock(b.at)} – {clock(b.end)}
            </time>
            {'task' in b ? (
              <>
                <div>
                  <strong>{b.task.title}</strong>
                  <p>
                    {[b.task.subject, p.place].filter(Boolean).join(' · ')}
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
                  aria-label={l('Remove event', 'حذف الموعد')}
                  className="icon"
                  onClick={() =>
                    send({ kind: 'release', id: b.id }, l('Your plan has been updated.', 'تم تحديث خطتك.'))
                  }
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
            {w.subject} · {w.minutes - (j.progress[w.id] || 0)} {min}
          </p>
          <div className="row">
            <Source task={w} />
            <button onClick={() => done(w)}>
              <Check />
              {l('Done', 'تم')}
            </button>
            {j.personal.some((k) => k.id === w.id) && (
              <button onClick={() => send({ kind: 'remove', id: w.id })}>{l('Remove', 'حذف')}</button>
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
            <button>{l('Change minutes', 'تعديل الدقائق')}</button>
          </form>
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
                {l('Hey', 'مرحبًا')}
                {name}.{' '}
                <span>
                  {conflicts.length
                    ? l('Let’s make room.', 'لنجد وقتًا.')
                    : finish
                      ? l('Free by ', 'وقتك لك بعد ') + clock(finish) + '.'
                      : l('Your evening is free.', 'مساؤك لك.')}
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
              year: 'numeric',
            })}{' '}
            · GST
          </p>
        </div>
      </div>
      <div className="columns">
        <div className="stack">
          {tab === 'home' && (
            <>
              <GetStarted v={v} />
              <div data-point="main" className="paper brief">
                <section className="next">
                  {timer ? (
                    <>
                      <small>
                        <Timer />
                        {l('Focus', 'تركيز')} · {timer.task.title}
                      </small>
                      <h2 dir="ltr">
                        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
                      </h2>
                      <p>
                        {left
                          ? l('I’ll keep the rest in order.', 'سأرتّب بقية يومك.')
                          : l('Time for a break.', 'حان وقت الراحة.')}
                      </p>
                      <div className="row">
                        <button className="primary" onClick={() => done(timer.task, timer.n)}>
                          {l('Finish session', 'إنهاء الجلسة')}
                        </button>
                        <button onClick={() => start(null)}>{l('Stop', 'توقف')}</button>
                      </div>
                    </>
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
                      <div className="row">
                        <button
                          className="primary"
                          onClick={() =>
                            start({
                              task: next.task,
                              until: Date.now() + (next.end - next.at) * 60000,
                              n: next.end - next.at,
                            })
                          }
                        >
                          {l('Start focus', 'ابدأ التركيز')}
                          <ChevronRight />
                        </button>
                        <Source task={next.task} />
                        {next.task.minutes - (j.progress[next.task.id] || 0) > next.end - next.at ? (
                          // a long task is finished one session at a time
                          <button onClick={() => done(next.task, next.end - next.at)}>
                            <Check />
                            {l('Session done', 'أنهيت الجلسة')}
                          </button>
                        ) : (
                          <button onClick={() => done(next.task)}>
                            <Check />
                            {l('Done', 'تم')}
                          </button>
                        )}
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
                <form
                  className="prompt askAny"
                  data-point="ask"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const box = e.currentTarget.elements.namedItem('q') as HTMLInputElement;
                    ask(box.value);
                    box.value = '';
                  }}
                >
                  <Glyph />
                  <input
                    name="q"
                    dir="auto"
                    autoComplete="off"
                    maxLength={750}
                    aria-label={l('Ask Murshid anything', 'اسأل مرشد أي شيء')}
                    placeholder={l('Ask Murshid anything. Plans changed? Say so.', 'اسأل مرشد أي شيء. تغيّرت خططك؟ أخبره.')}
                  />
                  <button aria-label={l('Ask', 'اسأل')}>
                    <ArrowUpRight />
                  </button>
                </form>
              </div>
              {conflicts.map((c) => (
                <div className="warning" key={c.task.id}>
                  {c.task.title} · {c.minutes}{' '}
                  {l(
                    'minutes don’t fit before the deadline in this 31-day plan.',
                    'دقيقة لا تتّسع قبل موعد التسليم خلال ٣١ يومًا.',
                  )}{' '}
                  <button onClick={() => go('settings')}>{l('Adjust hours', 'عدّل الوقت')}</button>
                </div>
              ))}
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
          {tab === 'home' && !timer && <Suggestion v={v} />}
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
                {l(
                  `Study window ${clock(p.start)}–${clock(p.end)}, sessions up to ${p.focus} min`,
                  `نافذة الدراسة ${clock(p.start)}–${clock(p.end)}، جلسات حتى ${p.focus} دقيقة`,
                )}
              </p>
              {busy.map((h) => (
                <div className="line" key={h.id}>
                  <div>
                    <strong>{h.label}</strong>
                    <p>
                      {h.weekly
                        ? l('Every ', 'كل يوم ') +
                          new Date(h.date + 'T12:00:00').toLocaleDateString(ar ? 'ar-AE' : 'en-GB', { weekday: 'long' })
                        : dayLabel(h.date)}{' '}
                      · {clock(h.start)}–{clock(h.end)}
                    </p>
                  </div>
                  <button
                    className="icon"
                    aria-label={l('Remove', 'إزالة')}
                    onClick={() => send({ kind: 'release', id: h.id })}
                  >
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
      {dialog === 'hold' && (
        <Sheet title={l('Protect time', 'احجز وقتًا')}>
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
              // tell her where anything that clashed went
              const firstBlock = (holds: typeof j.holds) => {
                const m = new Map<string, { date: string; at: number }>();
                for (const b of arrange({ ...j, holds }, jobs, now).blocks) if (!m.has(b.task.id)) m.set(b.task.id, b);
                return m;
              };
              const was = firstBlock(j.holds);
              const will = firstBlock([...j.holds, { ...value, id: 'new' }]);
              const moved = jobs
                .filter((t) => {
                  const a = was.get(t.id), b = will.get(t.id);
                  return a && b && (a.date !== b.date || a.at !== b.at) && a.date === value.date;
                })
                .slice(0, 2)
                .map((t) => t.title + ' → ' + stamp(will.get(t.id)!.date, ar) + ' ' + clock(will.get(t.id)!.at));
              if (
                await send(
                  { kind: 'hold', value },
                  moved.length
                    ? l('Time protected. Moved: ', 'حجزت الوقت. نقلت: ') + moved.join(', ')
                    : l('Time protected. Nothing else had to move.', 'حجزت الوقت ولم يلزم نقل شيء.'),
                )
              ) {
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
            <Submit>{l('Protect and replan', 'احجز وأعد الترتيب')}</Submit>
          </form>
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
              // say honestly what adding it does to the rest of the plan
              const firstDay = (blocks: { date: string; task: Work }[]) => {
                const m = new Map<string, string>();
                for (const b of blocks) if (!m.has(b.task.id)) m.set(b.task.id, b.date);
                return m;
              };
              const before = firstDay(arrange(v.journal, v.jobs, now).blocks);
              const trial = arrange(v.journal, [...v.jobs, { ...value, id: 'new' }], now);
              const after = firstDay(trial.blocks);
              const short = trial.conflicts.find((c) => c.task.id === 'new');
              const pushed = v.jobs.filter((t) => (after.get(t.id) ?? '') > (before.get(t.id) ?? '\uffff')).map((t) => t.title);
              const note = short
                ? l(
                    `Added, but about ${short.minutes} minutes won’t fit before it’s due. Try a later date or less time.`,
                    `أُضيفت، لكن نحو ${short.minutes} دقيقة لن تتسع قبل الموعد. جرّب موعدًا لاحقًا أو وقتًا أقل.`,
                  )
                : pushed.length
                  ? l(
                      `Added. To fit it, I moved ${pushed.slice(0, 2).join(' and ')} to a later day. Everything is still before its due date.`,
                      `أُضيفت. لتتسع، نقلت ${pushed.slice(0, 2).join(' و')} إلى يوم لاحق، وكل شيء ما زال قبل موعده.`,
                    )
                  : l('Added. It fits in your free time before the due date.', 'أُضيفت وتتسع في وقتك المتاح قبل الموعد.');
              if (await send({ kind: 'own', value }, note)) {
                markStep(v.actor.id, 'own');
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
