'use client';
import { createContext, useContext, useEffect, useRef, type ReactNode, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  blankCampus,
  projection,
  change,
  gst,
  type Action,
  type Campus,
  type Seat,
  type View,
  type Actor,
  type Hold,
  type Work,
} from '@murshid/core/compass';
import { getSession } from '@/lib/auth';
import { pretty } from './plan';
import type { Proposal, Receipt } from './proposals';
import type { RoutineDraft } from './routine-request';
export const key = 'murshid:private-sandbox:v3';
export type Draft = Omit<Hold, 'id'>;
type Box = Campus & { selected?: Partial<Record<Seat, string>> };
export function read(): Box {
  const s = localStorage.getItem(key);
  return s ? JSON.parse(s) : blankCampus();
}
export type Request = Action | 'sync' | ((c: Box) => void);
export type Connection = {
  enabled: boolean;
  connected: boolean;
  consent: string | null;
  last: string | null;
};
export type ResponseView = { view: View; connection?: Connection };
export async function request(role?: Seat, cmd?: Request): Promise<ResponseView> {
  if (role) {
    const c = read(),
      now = gst(new Date());
    if (typeof cmd === 'function') cmd(c);
    const people = role === 'teacher' ? c.teachers : role === 'student' ? c.students : [];
    const p = people.find((p) => p.id === c.selected?.[role]) ?? people[0];
    const actor: Actor = { role, id: p?.id ?? role, name: p?.name ?? '' };
    if (typeof cmd === 'object') {
      if (role === 'student' && !p) c.students.push({ id: actor.id, name: 'Me' });
      if (!change(c, actor, cmd, now, crypto.randomUUID()))
        throw Error('Check the time, selection or class permissions.');
    }
    if (cmd) localStorage.setItem(key, JSON.stringify(c));
    return { view: projection(c, actor, now) };
  }
  if (typeof cmd === 'function') throw Error('Sandbox only');
  const session = await getSession();
  if (!session) throw Error('Sign in with your linked school account to continue.');
  const r = await fetch('/api/workspace' + (cmd === 'sync' ? '/sync' : ''), {
    cache: 'no-store',
    method: cmd ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
    body: cmd && cmd !== 'sync' ? JSON.stringify(cmd) : undefined,
  });
  if (!r.ok)
    throw Error((await r.json().catch(() => null))?.error || 'Could not reach the school workspace.');
  return r.json();
}
export type L = (en: string, ar: string) => string;
export type Tools = {
  feed: import('./discovery').FeedView;
  focus: ReturnType<typeof import('./FocusSession').useFocusSession>;
  l: L;
  ar: boolean;
  demo: boolean;
  view: View;
  send: (cmd: Request, note?: string) => Promise<View | undefined>;
  applyEdit: (
    p: Proposal,
    label: string,
  ) => Promise<{ receipt?: Receipt; view: Extract<View, { role: 'student' }> } | undefined>;
  undoEdit: (item: Receipt) => Promise<boolean>;
  recent: Receipt[];
  latestChange: string;
  open: (name: string, draft?: Draft) => void;
  prepareRoutine: (draft: RoutineDraft) => void;
  routineDraft?: RoutineDraft;
  close: () => void;
  ask: () => void;
  dock: (node: HTMLDivElement | null) => void;
  showDay: (date: string) => void;
  selectedDay?: { date: string };
  scope: import('./WorkspaceNav').Scope;
  effort: number;
  size: (n: number) => void;
  notice: (text: string) => void;
  tab: string;
  go: (s: string) => void;
  dialog: string;
  draft?: Draft;
  connection?: Connection;
  busy: boolean;
  note: string;
};
export const Context = createContext<Tools>(null!);
export const useDesk = () => useContext(Context);
export const val = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const form = (run: (d: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  run(new FormData(e.currentTarget));
};
export const stamp = (day: string, ar: boolean) => pretty(day, ar);
const objects = new Set([
  'bot',
  'scope',
  'notes',
  'cup',
  'bag',
  'run',
  'dates',
  'basketball',
  'pin',
  'study',
  'balance',
  'bell',
]);
export function Glyph({ name = 'bot' }: { name?: string }) {
  const art = objects.has(name) ? name : 'bot';
  return (
    <span
      className="mw-glyph"
      aria-hidden="true"
      data-object={art}
      style={{ backgroundImage: 'url(/classroom/' + art + '.webp)' }}
    />
  );
}
export function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null),
    { close, l, note } = useDesk();
  useEffect(() => {
    const x = ref.current!;
    x.showModal();
    return () => x.close();
  }, []);
  return (
    <dialog
      className="mw-sheet"
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label={l('Close', 'إغلاق')}>
            <X />
          </button>
        </header>
        {note && (
          <p role="status" className="flag">
            {note}
          </p>
        )}
        {children}
      </section>
    </dialog>
  );
}
export function Submit({ children }: { children: ReactNode }) {
  const { busy } = useDesk();
  return (
    <button className="primary" type="submit" disabled={busy}>
      {children}
    </button>
  );
}
export function Source({ task }: { task: Work }) {
  const { l, view } = useDesk();
  const teams = view.role === 'student' && !view.journal.personal.some((w) => w.id === task.id);
  return task.url && /^https:\/\//i.test(task.url) ? (
    <a className="action" target="_blank" rel="noopener noreferrer" href={task.url}>
      {teams ? l('Open Teams ↗', 'افتح تيمز ↗') : l('Materials ↗', 'المواد ↗')}
    </a>
  ) : null;
}

export function workspaceCheck(view:View,demo:boolean):import('../agent/class-check').AskClass{
  return async(query,hooks)=>{
    if(view.role!=='teacher')throw Error('Teacher access required.');
    if(demo){
      const {checkClass}=await import('@murshid/core/compass');
      return {result:await checkClass(read(),view.actor,gst(new Date()),query,hooks),cached:false};
    }
    const session=await getSession();
    if(!session)throw Error('Sign in to your school.');
    const response=await fetch('/api/workspace/check',{
      method:'POST',signal:hooks.signal,cache:'no-store',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
      body:JSON.stringify(query),
    });
    if(!response.ok)throw Error('Class unavailable.');
    const result:import('@murshid/core/compass').ClassResult=await response.json();
    if(result.course!==query.course||result.date!==query.date||result.minutes!==query.minutes)throw Error('The class changed.');
    result.replies.forEach(r=>hooks.onReply(r));
    return {result,cached:false};
  };
}
