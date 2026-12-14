'use client';

import { Check, Copy, Maximize2, Minimize2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClassPicker, useClassPick } from '@/components/class-picker';
import { PageHeader } from '@/components/shell';
import { Button, Card, cn, ErrorBox, SkeletonRows } from '@/components/ui';
import { clock, groupsText, makeGroups, nextPick, shuffle, waiting, type Member } from '@/lib/class-tools';
import { useData } from '@/lib/use-data';

/**
 * Three things a teacher reaches for mid-lesson, all usable on the classroom board:
 *  - a fair name picker that skips absent students and calls nobody twice until everyone has had a turn,
 *  - a group maker (random, or mixed using gradebook results, which are never shown on screen),
 *  - a lesson timer with a sound at the end and a full-screen view.
 */
export default function ToolsPage() {
  const k = useClassPick();
  const reg = useData<{ taken: boolean; students: { id: string; name: string; mark: string | null }[] }>(k.id ? `/teacher/classes/${k.id}/attendance` : null, 'staff');
  const marks = useData<{ students: { id: string; result: number | null }[] }>(k.id ? `/teacher/classes/${k.id}/marks` : null, 'staff');
  const students = reg.data?.students ?? [];
  const away = useMemo(() => new Set(students.filter((s) => s.mark === 'absent' || s.mark === 'excused').map((s) => s.id)), [students]);
  return (
    <>
      <PageHeader title="Class tools" sub="Pick a name, make groups and time an activity" />
      <ClassPicker classes={k.classes} id={k.id} pick={k.pick} />
      <ErrorBox error={reg.error ?? k.error} />
      {!reg.data ? <Card pad={false}><SkeletonRows rows={4} /></Card> : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Picker key={`p-${k.id}`} classId={k.id!} students={students} away={away} taken={reg.data.taken} />
          <Timer />
          <div className="xl:col-span-2">
            <Groups key={`g-${k.id}`} students={students} away={away} results={marks.data?.students ?? null} />
          </div>
        </div>
      )}
    </>
  );
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Picker({ classId, students, away, taken }: { classId: string; students: { id: string; name: string }[]; away: Set<string>; taken: boolean }) {
  const key = `murshid:picker:${classId}`;
  const ids = useMemo(() => students.map((s) => s.id), [students]);
  const nameOf = useCallback((id: string) => students.find((s) => s.id === id)?.name ?? '', [students]);
  const [called, setCalled] = useState<string[]>([]);
  const [shown, setShown] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => { try { setCalled(JSON.parse(localStorage.getItem(key) ?? '[]')); } catch { setCalled([]); } }, [key]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const remember = (next: string[]) => { setCalled(next); try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage full or blocked: the round still works until reload */ } };

  const pick = () => {
    const r = nextPick(ids, called, away);
    if (!r) return;
    remember(r.called);
    setNote(r.newRound ? 'Everyone had a turn, so a new round started.' : null);
    const final = nameOf(r.pick);
    // Motion purpose: a short run of names before the pick shows the class the choice was not made by hand.
    // It slows to a stop in under a second; with reduced motion the name simply appears.
    if (reduced()) { setShown(final); return; }
    const others = shuffle(students.filter((s) => !away.has(s.id) && s.id !== r.pick).map((s) => s.name)).slice(0, 7);
    setRolling(true);
    let t = 0;
    others.forEach((n, i) => { t += 45 + i * 18; timers.current.push(window.setTimeout(() => setShown(n), t)); });
    timers.current.push(window.setTimeout(() => { setShown(final); setRolling(false); }, t + 140));
  };
  const left = waiting(ids, called, away);
  const present = ids.length - away.size;
  const calledNames = called.filter((id) => ids.includes(id)).map(nameOf);

  return (
    <Card title="Name picker">
      <div className="grid min-h-40 place-items-center rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-4 py-8 text-center">
        {shown
          ? <p className={cn('display text-[2.25rem] leading-tight [overflow-wrap:anywhere] sm:text-[3rem]', rolling && 'text-[var(--text-muted)]')} data-testid="picked" aria-live={rolling ? 'off' : 'polite'}>{shown}</p>
          : <p className="text-sm text-[var(--text-muted)]" data-testid="picked">A name shows here. Put this on the board so the class can see it.</p>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={pick} disabled={rolling || present === 0} data-testid="pick">Pick a name</Button>
        <Button variant="ghost" onClick={() => { remember([]); setShown(null); setNote('Started a new round: everyone is back in the draw.'); }} disabled={!called.length}><RotateCcw />Start a new round</Button>
        <span className="ms-auto text-sm tabular-nums text-[var(--text-muted)]">{left} of {present} still to be picked</span>
      </div>
      {note && <p className="mt-2 text-sm text-[var(--text-muted)]" role="status">{note}</p>}
      <p className="mt-3 text-xs text-[var(--text-muted)]">
        {!taken ? 'Today’s register is not taken yet, so everyone is in the draw. ' : away.size ? `Left out today (absent or on leave): ${students.filter((s) => away.has(s.id)).map((s) => s.name.split(' ')[0]).join(', ')}. They keep their turn. ` : 'Everyone is in today. '}
        The round is saved on this computer.
      </p>
      {calledNames.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer py-1.5 text-[var(--text-muted)] hover:text-[var(--text)]">Already picked this round ({calledNames.length})</summary><p className="mt-1 text-[var(--text-muted)]">{calledNames.join(', ')}</p></details>}
    </Card>
  );
}

const PRESETS = [1, 3, 5, 10, 15];

function Timer() {
  const [total, setTotal] = useState(5 * 60);
  const [left, setLeft] = useState(5 * 60);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [custom, setCustom] = useState('');
  const [full, setFull] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const done = left <= 0;

  const beep = useCallback(() => {
    if (muted) return;
    try {
      const ctx = (audio.current ??= new AudioContext());
      [0, 0.35, 0.7].forEach((at) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.25);
        o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.3);
      });
    } catch { /* no audio device: the on-screen message still shows */ }
  }, [muted]);

  useEffect(() => {
    if (endsAt === null) return;
    const id = window.setInterval(() => {
      const l = (endsAt - Date.now()) / 1000;
      setLeft(Math.max(0, l));
      if (l <= 0) { setEndsAt(null); beep(); }
    }, 200);
    return () => clearInterval(id);
  }, [endsAt, beep]);
  useEffect(() => { const f = () => setFull(document.fullscreenElement === box.current); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);

  const set = (s: number) => { setEndsAt(null); setTotal(s); setLeft(s); };
  // create the audio context on a click: browsers only allow sound after the page has been used
  const start = () => { if (!muted) { try { audio.current ??= new AudioContext(); void audio.current.resume(); } catch { /* no audio */ } } setEndsAt(Date.now() + (done ? total : left) * 1000); if (done) setLeft(total); };
  const pause = () => { setEndsAt(null); };
  const running = endsAt !== null;
  const fullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.requestFullscreen?.(); };

  return (
    <Card title="Timer" action={<button type="button" onClick={() => setMuted((m) => !m)} aria-pressed={muted} aria-label={muted ? 'Turn the sound on' : 'Mute the sound'} title={muted ? 'Sound off' : 'Sound on'} className="grid size-10 place-items-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]">{muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}</button>}>
      <div ref={box} className={cn('grid place-items-center rounded-[var(--radius-sm)] bg-[var(--surface-2)] px-4 py-6 text-center', full && 'h-full bg-[var(--bg)]')}>
        <p className={cn('display tabular-nums', full ? 'text-[22vw]' : 'text-[4.5rem] sm:text-[5.5rem]', done && 'text-[var(--danger)]')} data-testid="timer" role="timer" aria-label={`${clock(left)} left`}>{clock(left)}</p>
        <p className="mt-2 min-h-6 text-sm font-medium" role="status">{done ? 'Time’s up' : running ? '' : left < total ? 'Paused' : ''}</p>
        <div className="mt-2 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-[var(--border)]" aria-hidden><div className="h-full rounded-full bg-[var(--text)]" style={{ width: `${total ? (left / total) * 100 : 0}%` }} /></div>
        {full && <div className="mt-6 flex gap-2"><Button onClick={running ? pause : start}>{running ? <><Pause />Pause</> : <><Play />{done ? 'Again' : 'Start'}</>}</Button><Button variant="outline" onClick={fullscreen}><Minimize2 />Exit full screen</Button></div>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Length">
        {PRESETS.map((m) => <button key={m} type="button" onClick={() => set(m * 60)} aria-pressed={total === m * 60} className={cn('h-10 min-w-12 rounded-full px-3 text-sm font-medium tabular-nums', total === m * 60 ? 'bg-[var(--text)] text-[var(--bg)]' : 'bg-[var(--surface-2)] hover:bg-[var(--border)]')}>{m} min</button>)}
        <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); const m = Number(custom); if (m > 0 && m <= 120) { set(Math.round(m * 60)); setCustom(''); } }}>
          <input aria-label="Minutes" inputMode="decimal" className="input h-10 w-20" placeholder="Min" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^\d.]/g, ''))} />
          <Button type="submit" variant="outline" disabled={!(Number(custom) > 0 && Number(custom) <= 120)}>Set</Button>
        </form>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={running ? pause : start} data-testid="timer-start">{running ? <><Pause />Pause</> : <><Play />{done ? 'Start again' : left < total ? 'Resume' : 'Start'}</>}</Button>
        <Button variant="ghost" onClick={() => set(total)} disabled={left === total && !running}><RotateCcw />Reset</Button>
        <Button variant="ghost" onClick={fullscreen} className="ms-auto"><Maximize2 />Full screen</Button>
      </div>
    </Card>
  );
}

function Groups({ students, away, results }: { students: { id: string; name: string }[]; away: Set<string>; results: { id: string; result: number | null }[] | null }) {
  const [size, setSize] = useState(4);
  const [mode, setMode] = useState<'random' | 'mixed'>('random');
  const [skipAway, setSkipAway] = useState(true);
  const [groups, setGroups] = useState<Member[][]>([]);
  const [copied, setCopied] = useState(false);
  const hasMarks = Boolean(results?.some((r) => r.result !== null));
  const pool: Member[] = students.filter((s) => !(skipAway && away.has(s.id))).map((s) => ({ id: s.id, name: s.name, result: results?.find((r) => r.id === s.id)?.result ?? null }));
  const make = () => { setGroups(makeGroups(pool, size, mode === 'mixed' && hasMarks ? 'mixed' : 'random')); setCopied(false); };
  const copy = async () => { try { await navigator.clipboard.writeText(groupsText(groups)); setCopied(true); } catch { /* clipboard blocked */ } };
  return (
    <Card title="Group maker">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Up to</legend>
          <div className="flex gap-1.5" role="radiogroup" aria-label="Group size">
            {[2, 3, 4, 5, 6].map((n) => <button key={n} type="button" role="radio" aria-checked={size === n} onClick={() => setSize(n)} className={cn('size-11 rounded-full text-sm font-medium', size === n ? 'bg-[var(--text)] text-[var(--bg)]' : 'bg-[var(--surface-2)] hover:bg-[var(--border)]')}>{n}</button>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">How</legend>
          <div className="flex gap-1.5" role="radiogroup" aria-label="How to group">
            {([['random', 'Random'], ['mixed', 'Mixed ability']] as const).map(([m, label]) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} disabled={m === 'mixed' && !hasMarks} onClick={() => setMode(m)} className={cn('h-11 rounded-full px-4 text-sm font-medium disabled:opacity-50', mode === m ? 'bg-[var(--text)] text-[var(--bg)]' : 'bg-[var(--surface-2)] hover:bg-[var(--border)]')}>{label}</button>
            ))}
          </div>
        </fieldset>
        {away.size > 0 && <label className="flex h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--text)]" checked={skipAway} onChange={(e) => setSkipAway(e.target.checked)} />Leave out the {away.size} absent today</label>}
        <Button onClick={make} disabled={!pool.length} data-testid="make-groups">{groups.length ? 'Make new groups' : 'Make groups'}</Button>
      </div>
      <p className="mt-3 text-xs text-[var(--text-muted)]">
        {mode === 'mixed' && hasMarks ? 'Mixed ability uses each student’s gradebook result to give every group a similar spread. Marks are never shown here, so it is safe on the board.' : !hasMarks ? 'Mixed ability needs marks in the gradebook for this class first.' : `${pool.length} students in groups of up to ${size}.`}
      </p>
      {groups.length > 0 && (
        <>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="groups">
            {groups.map((g, i) => (
              <li key={i} className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] p-4">
                <p className="eyebrow eyebrow-plain mb-2">Group {i + 1}</p>
                <ul className="grid gap-1 text-sm">{g.map((s) => <li key={s.id}>{s.name}</li>)}</ul>
              </li>
            ))}
          </ol>
          <Button className="mt-3" variant="outline" onClick={() => void copy()}>{copied ? <><Check />Copied</> : <><Copy />Copy groups</>}</Button>
        </>
      )}
    </Card>
  );
}
