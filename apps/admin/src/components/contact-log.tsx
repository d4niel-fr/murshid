'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Check, Mail, MessageSquare, Phone, Plus, Trash2, Users } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { useData } from '@/lib/use-data';
import { Badge, Button, Card, cn, ErrorBox, Modal, SkeletonRows } from './ui';

/**
 * A record of every call, email and meeting with a student's family: who, what happened, and a follow-up date.
 * Teachers who share the student read the same log, so nobody rings home twice about the same thing.
 */

export interface LogEntry { id: string; date: string; method: 'call' | 'email' | 'meeting' | 'message'; with: string; outcome: 'spoke' | 'no_answer' | 'left_message' | 'sent'; note: string; followUp: string | null; followUpDone: boolean; byName: string; at: string; canDelete: boolean }

const METHOD = { call: { label: 'Call', icon: Phone }, email: { label: 'Email', icon: Mail }, meeting: { label: 'Meeting', icon: Users }, message: { label: 'Message', icon: MessageSquare } } as const;
const OUTCOME: Record<LogEntry['outcome'], string> = { spoke: 'Spoke to them', no_answer: 'No answer', left_message: 'Left a message', sent: 'Sent' };
/** a call can end any way; an email or message is simply sent */
const OUTCOMES_FOR: Record<LogEntry['method'], LogEntry['outcome'][]> = { call: ['spoke', 'no_answer', 'left_message'], meeting: ['spoke'], email: ['sent'], message: ['sent'] };

const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

export function ContactLog({ studentId, first, guardians }: { studentId: string; first: string; guardians: { name: string; relation: string }[] }) {
  const log = useData<{ entries: LogEntry[] }>(`/teacher/students/${encodeURIComponent(studentId)}/contact-log`, 'staff');
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const path = `/teacher/students/${encodeURIComponent(studentId)}/contact-log`;
  const done = async (e: LogEntry) => {
    setErr(null);
    try { await api(`${path}/${e.id}`, { method: 'PATCH', body: { followUpDone: !e.followUpDone }, as: 'staff' }); await log.reload(); } catch (x) { setErr((x as Error).message); }
  };
  const remove = async (e: LogEntry) => {
    if (!window.confirm(`Delete the ${METHOD[e.method].label.toLowerCase()} with ${e.with} on ${fmt(e.date)}?`)) return;
    setErr(null);
    try { await api(`${path}/${e.id}`, { method: 'DELETE', as: 'staff' }); await log.reload(); } catch (x) { setErr((x as Error).message); }
  };
  const entries = log.data?.entries ?? [];
  const today = localDay();
  return (
    <Card title="Contact with home" action={<Button size="sm" variant="ghost" onClick={() => setAdding(true)} data-testid="log-add"><Plus className="size-3.5" />Log a contact</Button>}>
      <ErrorBox error={err ?? log.error} />
      {!log.data ? <SkeletonRows rows={2} /> : entries.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]" data-testid="log-empty">Nothing logged for {first} yet. After you call, email or meet a parent, log it here so {first}&rsquo;s other teachers know.</p>
      ) : (
        <ol className="divide-y divide-[var(--border)]" data-testid="contact-log">
          {entries.map((e) => {
            const M = METHOD[e.method];
            const late = e.followUp && !e.followUpDone && e.followUp < today;
            return (
              <li key={e.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--text-muted)]" aria-hidden><M.icon className="size-3.5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                    <span className="font-medium">{M.label} with {e.with}</span>
                    <span className="text-[var(--text-muted)]">{OUTCOME[e.outcome]}</span>
                  </p>
                  {e.note && <p className="mt-1 whitespace-pre-line text-sm [overflow-wrap:anywhere]">{e.note}</p>}
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{fmt(e.date)} · {e.byName}</p>
                  {e.followUp && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {e.followUpDone ? <Badge tone="success">Followed up</Badge> : <Badge tone={late ? 'danger' : 'warning'}>{late ? 'Follow-up overdue' : 'Follow up'} by {fmt(e.followUp)}</Badge>}
                      <Button size="sm" variant="ghost" onClick={() => void done(e)}>{e.followUpDone ? 'Mark not done' : <><Check className="size-3.5" />Mark done</>}</Button>
                    </div>
                  )}
                </div>
                {e.canDelete && <button type="button" onClick={() => void remove(e)} aria-label={`Delete the ${M.label.toLowerCase()} on ${fmt(e.date)}`} className="grid size-9 shrink-0 place-items-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--danger)]"><Trash2 className="size-4" /></button>}
              </li>
            );
          })}
        </ol>
      )}
      <Modal open={adding} title={`Log a contact about ${first}`} onClose={() => setAdding(false)}>
        {adding && <LogForm path={path} guardians={guardians} onDone={() => { setAdding(false); void log.reload(); }} onCancel={() => setAdding(false)} />}
      </Modal>
    </Card>
  );
}

const RELATION: Record<string, string> = { mother: 'Mother', father: 'Father', guardian: 'Guardian', grandparent: 'Grandparent', other: 'Parent' };

function LogForm({ path, guardians, onDone, onCancel }: { path: string; guardians: { name: string; relation: string }[]; onDone: () => void; onCancel: () => void }) {
  const people = guardians.map((g) => `${RELATION[g.relation] ?? 'Parent'} (${g.name.split(' ')[0]})`);
  const [f, setF] = useState({ date: localDay(), method: 'call' as LogEntry['method'], with: people[0] ?? '', outcome: 'spoke' as LogEntry['outcome'], note: '', followUp: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const setMethod = (method: LogEntry['method']) => setF((x) => ({ ...x, method, outcome: OUTCOMES_FOR[method].includes(x.outcome) ? x.outcome : OUTCOMES_FOR[method][0]! }));
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { await api(path, { method: 'POST', body: { ...f, followUp: f.followUp || null }, as: 'staff' }); onDone(); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return (
    <form onSubmit={(e) => void save(e)} className="grid gap-4" data-testid="log-form">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">How</legend>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="How">
          {(Object.keys(METHOD) as LogEntry['method'][]).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={f.method === m} onClick={() => setMethod(m)}
              className={cn('inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm', f.method === m ? 'bg-[var(--text)] text-[var(--bg)]' : 'bg-[var(--surface-2)] hover:bg-[var(--border)]')}>
              {(() => { const I = METHOD[m].icon; return <I className="size-3.5" aria-hidden />; })()}{METHOD[m].label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium">With
          <input className="input font-normal" list="log-people" value={f.with} onChange={(e) => setF({ ...f, with: e.target.value })} required maxLength={100} placeholder="Mother (Sara)" />
          <datalist id="log-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">Date
          <input className="input font-normal" type="date" value={f.date} max={localDay()} onChange={(e) => setF({ ...f, date: e.target.value })} required />
        </label>
      </div>
      {OUTCOMES_FOR[f.method].length > 1 && (
        <label className="grid gap-1.5 text-sm font-medium">What happened
          <select className="input font-normal" value={f.outcome} onChange={(e) => setF({ ...f, outcome: e.target.value as LogEntry['outcome'] })}>
            {OUTCOMES_FOR[f.method].map((o) => <option key={o} value={o}>{OUTCOME[o]}</option>)}
          </select>
        </label>
      )}
      <label className="grid gap-1.5 text-sm font-medium">Note
        <textarea className="input min-h-24 py-2.5 font-normal" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={600} placeholder="What you talked about and what you agreed" />
        <span className="text-xs font-normal text-[var(--text-muted)]">{600 - f.note.length} characters left. Other teachers of this student can read this.</span>
      </label>
      <label className="grid gap-1.5 text-sm font-medium sm:max-w-[16rem]">Follow up by (optional)
        <input className="input font-normal" type="date" value={f.followUp} min={f.date} onChange={(e) => setF({ ...f, followUp: e.target.value })} />
      </label>
      <ErrorBox error={err} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={busy || !f.with.trim()}>{busy ? 'Saving…' : 'Save to the log'}</Button>
      </div>
    </form>
  );
}

/** The caller's open follow-ups with families, oldest first; nothing renders while there are none. */
export function FollowUps() {
  const f = useData<{ today: string; followUps: (LogEntry & { studentId: string; studentName: string; section: string; overdue: boolean })[] }>('/teacher/follow-ups', 'staff');
  const items = f.data?.followUps ?? [];
  if (f.error) return <ErrorBox error={f.error} />;
  if (!items.length) return null;
  return (
    <Card title={`Follow-ups with families (${items.length})`} className="mb-4">
      <ul className="divide-y divide-[var(--border)]" data-testid="follow-ups">
        {items.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 first:pt-0 last:pb-0 text-sm">
            <Link href={`/teacher/students/${e.studentId}`} className="font-medium underline-offset-4 hover:underline">{e.studentName}</Link>
            <span className="text-[var(--text-muted)]">{METHOD[e.method].label.toLowerCase()} with {e.with}, {OUTCOME[e.outcome].toLowerCase()}</span>
            <Badge tone={e.overdue ? 'danger' : 'warning'} className="ms-auto">{e.overdue ? 'Overdue since' : 'By'} {fmt(e.followUp!)}</Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}
