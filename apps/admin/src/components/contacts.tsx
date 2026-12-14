'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Check, Copy, Download, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { API_BASE, api, authFetchHeaders } from '@/lib/api';
import { useData } from '@/lib/use-data';
import { ContactLog, FollowUps } from './contact-log';
import { Badge, Button, Card, cn, ErrorBox, Modal, SkeletonRows } from './ui';

/**
 * Contact details for students and their parents: the student's school email and phone, each parent's name, email
 * and phone, and the language home prefers. A card on the student's page, and a list for a whole class with
 * "email every parent" and a spreadsheet download.
 */

const RELATION: Record<string, string> = { mother: 'Mother', father: 'Father', guardian: 'Guardian', grandparent: 'Grandparent', other: 'Other' };
const LANGUAGE: Record<string, string> = { en: 'English', ar: 'Arabic', hi: 'Hindi', ur: 'Urdu', ml: 'Malayalam', fr: 'French', other: 'Another language' };

export interface Guardian { name: string; relation: string; email: string; phone: string; primary: boolean }
export interface Contact { studentId: string; name: string; section: string; email: string; phone: string; guardians: Guardian[]; language: string; notes: string; updatedAt?: string; updatedBy?: string }

const telHref = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;
/** a mailto link with everyone in Bcc, so parents don't see each other's addresses */
export const bccMail = (emails: string[], subject = '') => `mailto:?bcc=${emails.map(encodeURIComponent).join(',')}${subject ? `&subject=${encodeURIComponent(subject)}` : ''}`;

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400); } catch { /* clipboard blocked */ } };
  return (
    <button type="button" onClick={() => void copy()} aria-label={done ? 'Copied' : `Copy ${label}`} title={done ? 'Copied' : `Copy ${label}`}
      className="grid size-8 shrink-0 place-items-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text)]">
      {done ? <Check className="size-3.5 text-[var(--success)]" /> : <Copy className="size-3.5" />}
    </button>
  );
}

function Line({ icon, value, href, label }: { icon: 'mail' | 'phone'; value: string; href: string; label: string }) {
  const Icon = icon === 'mail' ? Mail : Phone;
  if (!value) return <p className="flex items-center gap-2 py-1 text-sm text-[var(--text-muted)]"><Icon className="size-3.5 shrink-0" />No {label} yet</p>;
  return (
    <p className="flex min-w-0 items-center gap-2 py-0.5 text-sm">
      <Icon className="size-3.5 shrink-0 text-[var(--text-muted)]" />
      <a href={href} className="min-w-0 truncate underline-offset-4 hover:underline">{value}</a>
      <CopyButton text={value} label={label} />
    </p>
  );
}

/** The student's own details and every parent's, with call and email links. */
export function ContactCard({ studentId, first }: { studentId: string; first: string }) {
  const c = useData<Contact>(`/teacher/students/${encodeURIComponent(studentId)}/contact`, 'staff');
  const [editing, setEditing] = useState(false);
  const d = c.data;
  return (
    <>
    <Card title="Contact" action={d && <Button size="sm" variant="ghost" onClick={() => setEditing(true)} data-testid="contact-edit"><Pencil className="size-3.5" />Edit</Button>}>
      <ErrorBox error={c.error} />
      {!d ? <SkeletonRows rows={3} /> : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" data-testid="contact-card">
          <div className="min-w-0">
            <p className="eyebrow eyebrow-plain mb-2">{first}</p>
            <Line icon="mail" value={d.email} href={`mailto:${d.email}`} label="student email" />
            <Line icon="phone" value={d.phone} href={telHref(d.phone)} label="student phone" />
            <p className="mt-2 text-xs text-[var(--text-muted)]">Home language: {LANGUAGE[d.language] ?? d.language}</p>
          </div>
          {d.guardians.length === 0 && <p className="text-sm text-[var(--text-muted)]">No parent or guardian added yet. Use Edit to add one.</p>}
          {d.guardians.map((g, i) => (
            <div key={i} className="min-w-0">
              <p className="mb-2 flex flex-wrap items-center gap-2"><span className="font-medium">{g.name}</span><span className="text-xs text-[var(--text-muted)]">{RELATION[g.relation] ?? g.relation}</span>{g.primary && <Badge tone="accent">Call first</Badge>}</p>
              <Line icon="mail" value={g.email} href={`mailto:${g.email}`} label={`${RELATION[g.relation]?.toLowerCase() ?? 'parent'} email`} />
              <Line icon="phone" value={g.phone} href={telHref(g.phone)} label={`${RELATION[g.relation]?.toLowerCase() ?? 'parent'} phone`} />
            </div>
          ))}
          {d.notes && <p className="text-sm sm:col-span-2 xl:col-span-3"><span className="font-medium">Note: </span>{d.notes}</p>}
        </div>
      )}
      {d?.updatedBy && <p className="mt-4 text-xs text-[var(--text-muted)]">Last changed by {d.updatedBy}, {d.updatedAt?.slice(0, 10)}</p>}
      <Modal open={editing} title={`Contact details for ${first}`} onClose={() => setEditing(false)} wide>
        {d && <ContactForm initial={d} onDone={() => { setEditing(false); void c.reload(); }} onCancel={() => setEditing(false)} />}
      </Modal>
    </Card>
    {/* the log offers this student's parents as "with", so it waits for the contact details */}
    {d && <div className="mt-4"><ContactLog studentId={studentId} first={first} guardians={d.guardians} /></div>}
    </>
  );
}

const blankGuardian = (): Guardian => ({ name: '', relation: 'mother', email: '', phone: '', primary: false });

export function ContactForm({ initial, onDone, onCancel }: { initial: Contact; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState(() => ({ email: initial.email, phone: initial.phone, language: initial.language, notes: initial.notes, guardians: initial.guardians.map((g) => ({ ...g })) }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const setG = (i: number, patch: Partial<Guardian>) => setF((x) => ({ ...x, guardians: x.guardians.map((g, j) => (j === i ? { ...g, ...patch } : patch.primary ? { ...g, primary: false } : g)) }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      await api(`/teacher/students/${encodeURIComponent(initial.studentId)}/contact`, { method: 'PUT', body: { ...f, guardians: f.guardians.filter((g) => g.name.trim()) }, as: 'staff' });
      onDone();
    } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); }
  };
  const field = 'mb-1 block text-xs font-medium text-[var(--text-muted)]';
  return (
    <form onSubmit={(e) => void save(e)} className="flex flex-col gap-5">
      <ErrorBox error={err} />
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="eyebrow mb-2">Student</legend>
        <label><span className={field}>School email</span><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label><span className={field}>Phone</span><input className="input" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+971 50 000 0000" /></label>
        <label><span className={field}>Home language</span>
          <select className="input" value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}>{Object.entries(LANGUAGE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="eyebrow mb-2">Parents and guardians</legend>
        {f.guardians.map((g, i) => (
          <div key={i} className="grid gap-2 rounded-[var(--radius)] border border-[var(--border)] p-3 sm:grid-cols-[1.2fr_0.8fr_1.2fr_1fr_auto] sm:items-end">
            <label><span className={field}>Name</span><input className="input" value={g.name} onChange={(e) => setG(i, { name: e.target.value })} required /></label>
            <label><span className={field}>Relation</span><select className="input" value={g.relation} onChange={(e) => setG(i, { relation: e.target.value })}>{Object.entries(RELATION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label><span className={field}>Email</span><input className="input" type="email" value={g.email} onChange={(e) => setG(i, { email: e.target.value })} /></label>
            <label><span className={field}>Phone</span><input className="input" type="tel" value={g.phone} onChange={(e) => setG(i, { phone: e.target.value })} /></label>
            <div className="flex items-center gap-1 sm:pb-1.5">
              <label className="flex items-center gap-1.5 whitespace-nowrap text-xs"><input type="radio" name="primary" checked={g.primary} onChange={() => setG(i, { primary: true })} />Call first</label>
              <button type="button" aria-label={`Remove ${g.name || 'this contact'}`} onClick={() => setF((x) => ({ ...x, guardians: x.guardians.filter((_, j) => j !== i) }))} className="grid size-9 place-items-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--danger)]"><Trash2 className="size-4" /></button>
            </div>
          </div>
        ))}
        {f.guardians.length < 4 && <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setF((x) => ({ ...x, guardians: [...x.guardians, { ...blankGuardian(), primary: x.guardians.length === 0 }] }))}><Plus className="size-3.5" />Add a parent or guardian</Button>}
      </fieldset>
      <label><span className={field}>Note for teachers (not medical records)</span><textarea className="input" maxLength={500} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="e.g. Mum prefers WhatsApp after 4pm" /></label>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></div>
    </form>
  );
}

/** Everyone in a class: student and parent details side by side, email all parents, download for a spreadsheet. */
export function ClassContacts({ classId }: { classId: string }) {
  const c = useData<{ class: { id: string; name: string }; students: Contact[] }>(`/teacher/classes/${encodeURIComponent(classId)}/contacts`, 'staff');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<Contact | null>(null);
  const rows = (c.data?.students ?? []).filter((s) => !q.trim() || `${s.name} ${s.guardians.map((g) => g.name).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()));
  const parentEmails = [...new Set((c.data?.students ?? []).flatMap((s) => s.guardians.map((g) => g.email)).filter(Boolean))];
  const studentEmails = [...new Set((c.data?.students ?? []).map((s) => s.email).filter(Boolean))];
  const download = async () => {
    setBusy(true); setErr(null);
    try {
      const res = await fetch(`${API_BASE}/teacher/classes/${encodeURIComponent(classId)}/contacts?format=csv`, { headers: await authFetchHeaders() });
      if (!res.ok) throw new Error(`Could not download the contacts (HTTP ${res.status}).`);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a'); a.href = url; a.download = `${classId}-contacts.csv`; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <>
      <FollowUps />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a student or parent" aria-label="Find a student or parent" className="input min-w-[12rem] flex-1 sm:max-w-xs" />
        <a href={bccMail(parentEmails, c.data ? `${c.data.class.name}` : '')} className={cn('inline-flex h-10 items-center gap-2 rounded-full bg-[var(--deep)] px-4 text-sm font-medium text-white', !parentEmails.length && 'pointer-events-none opacity-50')} data-testid="email-parents"><Mail className="size-4" />Email all parents ({parentEmails.length})</a>
        <a href={bccMail(studentEmails, c.data ? `${c.data.class.name}` : '')} className={cn('inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border)] px-4 text-sm font-medium hover:bg-[var(--surface-2)]', !studentEmails.length && 'pointer-events-none opacity-50')}><Mail className="size-4" />Email the class</a>
        <Button variant="outline" onClick={() => void download()} disabled={busy}><Download />{busy ? 'Downloading…' : 'Download contacts'}</Button>
      </div>
      <ErrorBox error={err ?? c.error} />
      {!c.data ? <Card pad={false}><SkeletonRows rows={6} /></Card> : (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="tbl" data-testid="class-contacts">
              <thead><tr><th>Student</th><th>Student email and phone</th><th>Parents</th><th className="w-12"><span className="sr-only">Edit</span></th></tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.studentId}>
                    <td className="whitespace-nowrap align-top"><span className="block font-medium">{s.name}</span><span className="text-xs text-[var(--text-muted)]">{s.section} · {LANGUAGE[s.language] ?? s.language}</span></td>
                    <td className="align-top text-sm">
                      {s.email ? <a href={`mailto:${s.email}`} className="block hover:underline">{s.email}</a> : <span className="text-[var(--text-muted)]">No email</span>}
                      {s.phone && <a href={telHref(s.phone)} className="block text-xs text-[var(--text-muted)] hover:underline">{s.phone}</a>}
                    </td>
                    <td className="align-top text-sm">
                      {s.guardians.length ? s.guardians.map((g, i) => (
                        <span key={i} className="mb-1.5 block last:mb-0">
                          <span className="font-medium">{g.name}</span> <span className="text-xs text-[var(--text-muted)]">{RELATION[g.relation] ?? g.relation}{g.primary ? ' · call first' : ''}</span>
                          <span className="block text-xs">{g.email && <a href={`mailto:${g.email}`} className="hover:underline">{g.email}</a>}{g.email && g.phone && ' · '}{g.phone && <a href={telHref(g.phone)} className="hover:underline">{g.phone}</a>}</span>
                        </span>
                      )) : <span className="text-[var(--text-muted)]">None added</span>}
                    </td>
                    <td className="align-top"><button type="button" onClick={() => setEditing(s)} aria-label={`Edit contact details for ${s.name}`} className="grid size-9 place-items-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"><Pencil className="size-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-[var(--border)] px-5 py-3 text-xs text-[var(--text-muted)]">Group emails put everyone in Bcc, so parents don&rsquo;t see each other&rsquo;s addresses.</p>
        </Card>
      )}
      <Modal open={editing !== null} title={editing ? `Contact details for ${editing.name.split(' ')[0]}` : ''} onClose={() => setEditing(null)} wide>
        {editing && <ContactForm initial={editing} onDone={() => { setEditing(null); void c.reload(); }} onCancel={() => setEditing(null)} />}
      </Modal>
    </>
  );
}
