import { useEffect, useState } from 'react';
import { Check, CirclePause, Play, Timer, X } from 'lucide-react';
import type { Student, Work } from '@murshid/core/compass';
import { useDesk } from './workspace-kit';
import { focusForecast, remaining } from './day';

type Session = {
  id: string;
  day: string;
  started: number;
  from: number;
  minutes: number;
  until: number;
  paused?: number;
};
export function useFocusSession(v: Student | undefined, demo: boolean) {
  const key = v ? 'murshid:focus:' + (demo ? 'demo:' : 'school:') + v.actor.id : '';
  const [stored, store] = useState<{ key: string; session: Session | null }>();
  const session = stored?.key === key ? stored.session : null;
  const task = session && v?.jobs.find((w) => w.id === session.id);
  const valid = !!(
    session &&
    v &&
    task &&
    session.day === v.now.day &&
    !v.journal.finishes.some((f) => f.id === task.id) &&
    session.from === (v.journal.progress[task.id] || 0) &&
    session.minutes <= remaining(v, task)
  );
  useEffect(() => {
    if (!key) return;
    let session: Session | null = null;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null') as Session | null;
      if (
        saved &&
        Number.isFinite(saved.until) &&
        Number.isInteger(saved.started) &&
        Number.isInteger(saved.minutes) &&
        saved.minutes > 0 &&
        saved.minutes <= 90 &&
        (saved.paused === undefined ||
          (Number.isFinite(saved.paused) && saved.paused >= 0 && saved.paused <= saved.minutes * 60000))
      )
        session = saved;
    } catch {
      /* Storage is optional. */
    }
    store({ key, session });
  }, [key]);
  useEffect(() => {
    if (stored?.key !== key || !key) return;
    if (session && !valid) store({ key, session: null });
    try {
      if (session && valid) sessionStorage.setItem(key, JSON.stringify(session));
      else sessionStorage.removeItem(key);
    } catch {
      /* Private windows may disallow persistence. */
    }
  }, [session, valid, stored?.key, key]);
  const set = (session: Session | null) => store({ key, session });
  function start(task: Work, minutes: number) {
    if (!v || valid) return;
    set({
      id: task.id,
      started: v.now.minute,
      from: v.journal.progress[task.id] || 0,
      day: v.now.day,
      minutes,
      until: Date.now() + minutes * 60000,
    });
  }
  const active =
    session && valid && task ? (
      <FocusSession session={session} task={task} set={set} key={session.id} />
    ) : null;
  return {
    active,
    start,
    forecast: valid && v ? focusForecast(v, session) : undefined,
    activeId: valid ? session?.id : undefined,
  };
}
const worked = (s: Session, ms: number) =>
  Math.max(0, Math.min(s.minutes, Math.floor(s.minutes - ms / 60000)));
function FocusSession({
  session,
  task,
  set,
}: {
  session: Session;
  task: Work;
  set: (s: Session | null) => void;
}) {
  const { applyEdit, notice, l, busy, view } = useDesk();
  const [tick, time] = useState(() => Date.now());
  const [save, minutes] = useState(() =>
    session.paused === undefined ? '' : String(worked(session, session.paused) || ''),
  );
  const [confirm, discard] = useState(false);
  const paused = session.paused !== undefined;
  const left = Math.max(0, Math.ceil((session.paused ?? session.until - tick) / 1000));
  useEffect(() => {
    if (paused) return;
    time(Date.now());
    const id = setInterval(() => time(Date.now()), 1000);
    return () => clearInterval(id);
  }, [paused, session.until]);
  function pause() {
    const ms = Math.max(0, session.until - Date.now());
    minutes(String(worked(session, ms) || ''));
    set({ ...session, paused: ms });
  }
  async function record(n: number) {
    if (!Number.isInteger(n) || n < 1 || n > session.minutes || busy) return;
    const result = await applyEdit(
      { kind: 'log', id: task.id, from: session.from, to: session.from + n, breakAfter: true },
      task.title + ' · ' + n + l(' min', ' د'),
    );
    if (!result) return;
    const finished = result.view.journal.finishes.find((f) => f.id === task.id);
    notice(
      finished?.earned
        ? l('+10 XP · Remember to submit in Teams.', '+10 نقاط · تذكّر التسليم في تيمز.')
        : finished
          ? l('+5 XP · Personal task complete.', '+5 نقاط · تمت المهمة الشخصية.')
          : l('Saved ', 'حُفظت ') + n + l(' min. Take a five-minute break.', ' د. استرح خمس دقائق.'),
    );
    set(null);
  }
  return (
    <div className="focus-session">
      <small>
        <Timer />
        {paused ? l('Paused', 'متوقف مؤقتًا') : l('Focus', 'تركيز')} · <bdi>{task.title}</bdi>
      </small>
      <h2 dir="ltr" role="timer">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </h2>
      {!paused && (
        <p>
          {left
            ? l('Pause to save part of this session.', 'أوقف مؤقتًا لحفظ جزء من الجلسة.')
            : l('Time for a break. Save your work when ready.', 'حان وقت الراحة. احفظ تقدمك عندما تنتهي.')}
        </p>
      )}
      {paused && (
        <form
          className="focus-log"
          onSubmit={(e) => {
            e.preventDefault();
            void record(+save);
          }}
        >
          <label>
            {l('Minutes worked', 'الدقائق المنجزة')}
            <input
              type="number"
              min={1}
              max={session.minutes}
              required
              value={save}
              onChange={(e) => minutes(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={busy || !save || +save < 1 || +save > session.minutes}
            type="submit"
          >
            <Check />
            {l('Save minutes', 'حفظ الدقائق')}
          </button>
        </form>
      )}
      <div className="row">
        {paused ? (
          <button
            onClick={() => {
              const now = Date.now();
              time(now);
              discard(false);
              set({
                ...session,
                started: view.now.minute - worked(session, session.paused!),
                paused: undefined,
                until: now + session.paused!,
              });
            }}
          >
            <Play />
            {l('Resume', 'متابعة')}
          </button>
        ) : (
          <button className={left ? 'primary' : ''} onClick={pause}>
            <CirclePause />
            {l('Pause', 'إيقاف مؤقت')}
          </button>
        )}
        {!paused && (
          <button className={!left ? 'primary' : ''} onClick={() => record(session.minutes)} disabled={busy}>
            {l('Finish session', 'إنهاء الجلسة')} · {session.minutes} {l('min', 'د')}
          </button>
        )}
        {confirm ? (
          <>
            <button onClick={() => set(null)} disabled={busy}>
              {l('Discard session', 'تجاهل الجلسة')}
            </button>
            <button onClick={() => discard(false)}>{l('Keep', 'احتفظ بها')}</button>
          </>
        ) : (
          <button
            onClick={() => {
              if (!paused) pause();
              discard(true);
            }}
          >
            <X />
            {l('Discard', 'تجاهل')}
          </button>
        )}
      </div>
    </div>
  );
}
