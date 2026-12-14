'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

import { ArrowDown, ArrowUp, Download, Eye, EyeOff, Plus, Settings2, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE, api, authFetchHeaders } from '@/lib/api';
import { useData } from '@/lib/use-data';
import { Badge, Button, Card, cn, EmptyState, ErrorBox, Modal, SkeletonRows } from './ui';

/**
 * The marks book for one class. Columns follow the school's curriculum (CBSE monthly tests, PTs, half yearly and
 * annual; IB criteria; GCSE assessments...) and the teacher can rename, add, remove, reorder and reweight them.
 * Marks are typed straight into the grid: Enter or the arrow keys move down, a column pasted from Excel fills down,
 * AB is absent and EX is exempt. Each change saves on its own.
 */

type Value = number | 'AB' | 'EX' | null;
interface Column { id: string; label: string; max: number; weight: number; kind: string; group: string }
interface Scheme { curriculum: string; scale: string; columns: Column[]; assignments: { include: boolean; weight: number }; shared: boolean; updatedBy?: string }
interface Row { id: string; name: string; section: string; values: Record<string, Value>; assignments: number | null; result: number | null; grade: string | null }
interface Sheet { class: { id: string; name: string }; scheme: Scheme | null; students: Row[]; stats: { id: string; marked: number; average: number | null }[]; presets: { id: string; name: string; scale: string; columns: Column[] }[] }

const SCALE: Record<string, string> = { percent: 'Percentage', cbse: 'CBSE grades (A1 to E)', ib: 'IB 1 to 7', gcse: 'GCSE 9 to 1', letter: 'Letter grades (A to F)' };
const KIND: Record<string, string> = { test: 'Test', exam: 'Exam', project: 'Project', homework: 'Homework', practical: 'Practical', other: 'Other' };

/** What a typed cell means: a number, AB, EX, empty (clear), or not valid. */
function parse(text: string, max: number): { ok: true; value: Value } | { ok: false; why: string } {
  const t = text.trim().toUpperCase();
  if (!t) return { ok: true, value: null };
  if (t === 'AB' || t === 'A') return { ok: true, value: 'AB' };
  if (t === 'EX' || t === 'E') return { ok: true, value: 'EX' };
  const n = Number(t.replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return { ok: false, why: "not a mark. Type a number, AB (absent) or EX (exempt)" };
  if (n > max) return { ok: false, why: `higher than the maximum of ${max}` };
  return { ok: true, value: Math.round(n * 100) / 100 };
}
const show = (v: Value) => (v === null || v === undefined ? '' : String(v));

export function MarksBook({ classId }: { classId: string }) {
  const s = useData<Sheet>(`/teacher/classes/${encodeURIComponent(classId)}/marks`, 'staff');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  useEffect(() => { if (s.data) setSheet(s.data); }, [s.data]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [bad, setBad] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const queue = useRef<Map<string, { studentId: string; columnId: string; value: Value }>>(new Map());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const grid = useRef<HTMLTableElement>(null);

  const key = (r: string, c: string) => `${r}|${c}`;
  const flush = async () => {
    const cells = [...queue.current.values()]; queue.current.clear();
    if (!cells.length) return;
    setState('saving'); setErr(null);
    try {
      const next = await api<Sheet>(`/teacher/classes/${encodeURIComponent(classId)}/marks`, { method: 'PUT', body: { cells }, as: 'staff' });
      setSheet((cur) => (cur ? { ...cur, ...next } : cur));
      setDrafts((d) => { const n = { ...d }; for (const c of cells) delete n[key(c.studentId, c.columnId)]; return n; });
      setState('saved');
    } catch (e) { setErr((e as Error).message); setState('error'); }
  };
  const queueSave = (studentId: string, columnId: string, value: Value) => {
    queue.current.set(key(studentId, columnId), { studentId, columnId, value });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 500);
  };
  useEffect(() => () => { if (timer.current) { clearTimeout(timer.current); void flush(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (r: Row, c: Column) => {
    const k = key(r.id, c.id);
    if (!(k in drafts)) return;
    const p = parse(drafts[k]!, c.max);
    if (!p.ok) { setBad((b) => ({ ...b, [k]: p.why })); return; }
    setBad((b) => { const n = { ...b }; delete n[k]; return n; });
    if (p.value === (r.values[c.id] ?? null)) { setDrafts((d) => { const n = { ...d }; delete n[k]; return n; }); return; }
    setSheet((cur) => cur && { ...cur, students: cur.students.map((x) => (x.id === r.id ? { ...x, values: { ...x.values, [c.id]: p.value } } : x)) });
    queueSave(r.id, c.id, p.value);
  };
  const focusCell = (row: number, col: number) => {
    const el = grid.current?.querySelector<HTMLInputElement>(`input[data-r="${row}"][data-c="${col}"]`);
    if (el) { el.focus(); el.select(); }
  };
  /** a column copied from Excel or Sheets fills down from this cell */
  const paste = (e: React.ClipboardEvent<HTMLInputElement>, ri: number, ci: number) => {
    const text = e.clipboardData.getData('text');
    if (!/[\n\t]/.test(text.trim())) return;
    e.preventDefault();
    const lines = text.replace(/\r/g, '').split('\n').filter((l, i, a) => l !== '' || i < a.length - 1);
    const cols = sheet!.scheme!.columns;
    const nextDrafts: Record<string, string> = {};
    lines.forEach((line, dr) => line.split('\t').forEach((cell, dc) => {
      const r = sheet!.students[ri + dr]; const c = cols[ci + dc];
      if (r && c) nextDrafts[key(r.id, c.id)] = cell;
    }));
    setDrafts((d) => ({ ...d, ...nextDrafts }));
    // commit each pasted cell
    for (const [k, text2] of Object.entries(nextDrafts)) {
      const [rid, cid] = k.split('|') as [string, string];
      const c = cols.find((x) => x.id === cid)!; const p = parse(text2, c.max);
      if (!p.ok) { setBad((b) => ({ ...b, [k]: p.why })); continue; }
      setSheet((cur) => cur && { ...cur, students: cur.students.map((x) => (x.id === rid ? { ...x, values: { ...x.values, [cid]: p.value } } : x)) });
      queueSave(rid, cid, p.value);
    }
  };

  const saveScheme = async (next: Scheme) => {
    setBusy(true); setErr(null);
    try {
      const res = await api<Sheet>(`/teacher/classes/${encodeURIComponent(classId)}/marks/scheme`, { method: 'PUT', body: next, as: 'staff' });
      setSheet((cur) => (cur ? { ...cur, ...res } : cur)); setDrafts({}); setBad({}); setEditing(false);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const download = async () => {
    setBusy(true); setErr(null);
    try {
      const res = await fetch(`${API_BASE}/teacher/classes/${encodeURIComponent(classId)}/marks?format=csv`, { headers: await authFetchHeaders() });
      if (!res.ok) throw new Error(`Could not export (HTTP ${res.status}).`);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a'); a.href = url; a.download = `${classId}-marks.csv`; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const groups = useMemo(() => {
    const cols = sheet?.scheme?.columns ?? [];
    const out: { label: string; span: number }[] = [];
    for (const c of cols) { const last = out[out.length - 1]; if (last && last.label === c.group) last.span++; else out.push({ label: c.group, span: 1 }); }
    return out.some((g) => g.label) ? out : [];
  }, [sheet?.scheme?.columns]);

  if (!sheet) return <><ErrorBox error={s.error} /><Card pad={false}><SkeletonRows rows={8} /></Card></>;
  const sc = sheet.scheme;
  if (!sc) {
    return (
      <Card>
        <EmptyState title="Set up the marks book" icon={<Settings2 />}>Pick your curriculum to start with its usual columns, or start empty. You can rename, add and remove columns afterwards.</EmptyState>
        <PresetPicker presets={sheet.presets} onPick={(p) => void saveScheme({ curriculum: p.id, scale: p.scale, columns: p.columns, assignments: { include: false, weight: 0 }, shared: false })} busy={busy} />
        <ErrorBox error={err} />
      </Card>
    );
  }
  const preset = sheet.presets.find((p) => p.id === sc.curriculum);
  const weights = sc.columns.reduce((t, c) => t + c.weight, 0) + (sc.assignments.include ? sc.assignments.weight : 0);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge tone="accent">{preset?.name ?? 'Custom'}</Badge>
        <span className="text-sm text-[var(--text-muted)]">{SCALE[sc.scale]} · {sc.columns.length} column{sc.columns.length === 1 ? '' : 's'}</span>
        <span className="ms-auto text-xs text-[var(--text-muted)]" role="status" aria-live="polite">{state === 'saving' ? 'Saving…' : state === 'saved' && !Object.keys(bad).length ? 'All marks saved' : state === 'error' ? 'Not saved' : ''}</span>
        <Button variant="ghost" size="sm" onClick={() => void saveScheme({ ...sc, shared: !sc.shared })} disabled={busy} data-testid="marks-share">{sc.shared ? <><Eye className="size-4" />Students can see</> : <><EyeOff className="size-4" />Hidden from students</>}</Button>
        <Button variant="outline" size="sm" onClick={() => setEditing(true)} data-testid="marks-columns"><Settings2 className="size-4" />Columns</Button>
        <Button variant="outline" size="sm" onClick={() => void download()} disabled={busy}><Download className="size-4" />Excel</Button>
      </div>
      <ErrorBox error={err ?? s.error} />
      {sc.columns.length === 0 ? (
        <Card><EmptyState title="No columns yet" icon={<Plus />} action={<Button onClick={() => setEditing(true)}>Add columns</Button>}>Add a column for each test or exam, with its maximum mark and how much it counts.</EmptyState></Card>
      ) : (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table ref={grid} className="tbl marks-grid min-w-max" data-testid="marks-grid">
              <thead>
                {groups.length > 0 && (
                  <tr className="marks-groups">
                    <th className="sticky start-0 z-10 bg-[var(--popover)]" />
                    {groups.map((g, i) => <th key={i} colSpan={g.span} className="border-s border-[var(--border)] text-center text-[11px]">{g.label}</th>)}
                    <th colSpan={(sc.assignments.include ? 1 : 0) + 2} />
                  </tr>
                )}
                <tr>
                  <th className="sticky start-0 z-10 bg-[var(--popover)]">Student</th>
                  {sc.columns.map((c) => (
                    <th key={c.id} className="w-24 text-center align-bottom normal-case tracking-normal">
                      <span className="block text-xs font-medium text-[var(--text)]">{c.label}</span>
                      <span className="block text-[11px] font-normal">/{c.max}{c.weight ? ` · ${Math.round((c.weight / (weights || 1)) * 100)}%` : ' · not counted'}</span>
                    </th>
                  ))}
                  {sc.assignments.include && <th className="text-center normal-case tracking-normal"><span className="block text-xs font-medium text-[var(--text)]">Assignments</span><span className="block text-[11px] font-normal">avg %</span></th>}
                  <th className="text-end">Result</th>
                  <th className="text-center">Grade</th>
                </tr>
              </thead>
              <tbody>
                {sheet.students.map((r, ri) => (
                  <tr key={r.id}>
                    <td className="sticky start-0 z-10 whitespace-nowrap bg-[var(--popover)]"><span className="font-medium">{r.name}</span> <span className="text-xs text-[var(--text-muted)]">{r.section}</span></td>
                    {sc.columns.map((c, ci) => {
                      const k = key(r.id, c.id); const v = r.values[c.id] ?? null;
                      const low = typeof v === 'number' && v / c.max < 0.4;
                      return (
                        <td key={c.id} className="p-1 text-center">
                          <input
                            data-r={ri} data-c={ci} inputMode="decimal" autoComplete="off" aria-label={`${c.label} for ${r.name}, out of ${c.max}`}
                            aria-invalid={k in bad || undefined} title={bad[k]}
                            value={k in drafts ? drafts[k] : show(v)}
                            onChange={(e) => setDrafts((d) => ({ ...d, [k]: e.target.value }))}
                            onBlur={() => commit(r, c)}
                            onFocus={(e) => e.currentTarget.select()}
                            onPaste={(e) => paste(e, ri, ci)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); commit(r, c); focusCell(ri + 1, ci); }
                              else if (e.key === 'ArrowUp') { e.preventDefault(); commit(r, c); focusCell(ri - 1, ci); }
                              else if (e.key === 'Escape') { setDrafts((d) => { const n = { ...d }; delete n[k]; return n; }); setBad((b) => { const n = { ...b }; delete n[k]; return n; }); }
                            }}
                            className={cn('mark-cell h-9 w-16 rounded-lg border border-transparent bg-transparent text-center text-sm tabular-nums transition-colors hover:border-[var(--border)] focus:border-[var(--text)] focus:bg-[var(--field)] focus:outline-none',
                              k in bad && 'border-[var(--danger)] bg-[color-mix(in_oklab,var(--danger)_8%,transparent)]', low && !(k in drafts) && 'text-[var(--danger)]', (v === 'AB' || v === 'EX') && !(k in drafts) && 'text-xs font-medium text-[var(--text-muted)]')} />
                        </td>
                      );
                    })}
                    {sc.assignments.include && <td className="text-center text-sm tabular-nums text-[var(--text-muted)]">{r.assignments === null ? '–' : `${r.assignments}%`}</td>}
                    <td className="text-end font-medium tabular-nums">{r.result === null ? '–' : `${r.result}%`}</td>
                    <td className="text-center"><span className={cn('inline-block min-w-[2.25rem] rounded-full px-2 py-0.5 text-xs font-semibold', r.grade ? 'bg-[var(--surface)]' : 'text-[var(--text-muted)]')}>{r.grade ?? '–'}</span></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="text-xs text-[var(--text-muted)]">
                  <td className="sticky start-0 z-10 bg-[var(--popover)] font-medium">Class average</td>
                  {sc.columns.map((c) => { const st = sheet.stats.find((x) => x.id === c.id); return <td key={c.id} className="text-center tabular-nums">{st?.average ?? '–'}<span className="block text-[10px]">{st ? `${st.marked}/${sheet.students.length} marked` : ''}</span></td>; })}
                  <td colSpan={(sc.assignments.include ? 1 : 0) + 2} />
                </tr>
              </tfoot>
            </table>
          </div>
          {Object.keys(bad).length > 0 && (
            <div role="alert" className="border-t border-[var(--border)] bg-[color-mix(in_oklab,var(--danger)_6%,transparent)] px-5 py-3 text-sm text-[var(--danger)]" data-testid="marks-problems">
              <p className="font-medium">{Object.keys(bad).length === 1 ? '1 mark is not saved' : `${Object.keys(bad).length} marks are not saved`}. Fix or press Escape to undo.</p>
              <ul className="mt-1 text-xs">
                {Object.entries(bad).slice(0, 5).map(([k, why]) => { const [rid, cid] = k.split('|'); const r = sheet.students.find((x) => x.id === rid); const c = sc.columns.find((x) => x.id === cid); return <li key={k}>{r?.name ?? rid} · {c?.label ?? cid}: {why}</li>; })}
              </ul>
            </div>
          )}
          <p className="border-t border-[var(--border)] px-5 py-3 text-xs text-[var(--text-muted)]">Type a mark and press Enter to move down. AB = absent, EX = exempt: neither counts against the student. Paste a column from Excel to fill it in one go. The result only uses columns that have a mark. Marks under 40% show in red.</p>
        </Card>
      )}
      <Modal open={editing} title="Columns and grading" onClose={() => setEditing(false)} wide>
        {editing && <SchemeEditor scheme={sc} presets={sheet.presets} busy={busy} onSave={(n) => void saveScheme(n)} onCancel={() => setEditing(false)} />}
      </Modal>
    </>
  );
}

function PresetPicker({ presets, onPick, busy }: { presets: Sheet['presets']; onPick: (p: Sheet['presets'][number]) => void; busy: boolean }) {
  return (
    <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="marks-presets">
      {presets.map((p) => (
        <li key={p.id}>
          <button type="button" disabled={busy} onClick={() => onPick(p)} className="h-full w-full rounded-[var(--radius)] border border-[var(--border)] p-4 text-start transition-colors hover:border-[var(--text)] disabled:opacity-50">
            <span className="block font-medium">{p.name}</span>
            <span className="mt-1 block text-xs text-[var(--text-muted)]">{p.columns.length ? p.columns.map((c) => c.label).join(' · ') : 'Start with no columns and add your own'}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'col';

function SchemeEditor({ scheme, presets, busy, onSave, onCancel }: { scheme: Scheme; presets: Sheet['presets']; busy: boolean; onSave: (s: Scheme) => void; onCancel: () => void }) {
  const [f, setF] = useState<Scheme>(() => ({ ...scheme, columns: scheme.columns.map((c) => ({ ...c })) }));
  const [replace, setReplace] = useState<string | null>(null);
  const set = (i: number, patch: Partial<Column>) => setF((x) => ({ ...x, columns: x.columns.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  const move = (i: number, d: -1 | 1) => setF((x) => { const cs = [...x.columns]; const j = i + d; if (j < 0 || j >= cs.length) return x; [cs[i], cs[j]] = [cs[j]!, cs[i]!]; return { ...x, columns: cs }; });
  const add = () => setF((x) => {
    const taken = new Set(x.columns.map((c) => c.id));
    let id = slug(`column-${x.columns.length + 1}`); let n = 2; while (taken.has(id)) id = `${slug(`column-${x.columns.length + 1}`)}-${n++}`;
    return { ...x, columns: [...x.columns, { id, label: `Test ${x.columns.length + 1}`, max: 25, weight: 10, kind: 'test', group: x.columns[x.columns.length - 1]?.group ?? '' }] };
  });
  const total = f.columns.reduce((t, c) => t + (Number(c.weight) || 0), 0) + (f.assignments.include ? Number(f.assignments.weight) || 0 : 0);
  const removed = scheme.columns.filter((c) => !f.columns.some((x) => x.id === c.id));
  const valid = f.columns.every((c) => c.label.trim() && c.max > 0 && c.weight >= 0);
  const label = 'mb-1 block text-xs font-medium text-[var(--text-muted)]';
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className={label}>Start from a curriculum</span>
          <select className="input" value="" onChange={(e) => setReplace(e.target.value || null)} data-testid="marks-preset-select">
            <option value="">Choose to replace the columns…</option>
            {presets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label><span className={label}>Grading scale</span>
          <select className="input" value={f.scale} onChange={(e) => setF({ ...f, scale: e.target.value })}>{Object.entries(SCALE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
      </div>
      {replace && (
        <div className="rounded-[var(--radius)] border border-[var(--warning)] bg-[color-mix(in_oklab,var(--warning)_8%,transparent)] p-3 text-sm" role="alert">
          Replace the columns with {presets.find((p) => p.id === replace)?.name}? Marks in columns that disappear are deleted when you save.
          <div className="mt-2 flex gap-2">
            <Button size="sm" onClick={() => { const p = presets.find((x) => x.id === replace)!; setF({ ...f, curriculum: p.id, scale: p.scale, columns: p.columns.map((c) => ({ ...c })) }); setReplace(null); }}>Use these columns</Button>
            <Button size="sm" variant="ghost" onClick={() => setReplace(null)}>Keep mine</Button>
          </div>
        </div>
      )}
      <div>
        <div className="mb-2 hidden grid-cols-[1.6fr_0.6fr_0.6fr_1fr_0.9fr_auto] gap-2 px-1 text-xs font-medium text-[var(--text-muted)] sm:grid"><span>Column</span><span>Out of</span><span>Weight</span><span>Term or period</span><span>Type</span><span className="w-[7.5rem]" /></div>
        <ul className="flex flex-col gap-2" data-testid="marks-columns-list">
          {f.columns.map((c, i) => (
            <li key={c.id} className="grid grid-cols-2 gap-2 rounded-[var(--radius)] border border-[var(--border)] p-2 sm:grid-cols-[1.6fr_0.6fr_0.6fr_1fr_0.9fr_auto] sm:border-0 sm:p-0">
              <input className="input col-span-2 sm:col-span-1" aria-label="Column name" value={c.label} maxLength={40} onChange={(e) => set(i, { label: e.target.value })} />
              <input className="input" aria-label={`${c.label} out of`} type="number" min={1} max={1000} value={c.max} onChange={(e) => set(i, { max: Number(e.target.value) })} />
              <input className="input" aria-label={`${c.label} weight`} type="number" min={0} max={100} value={c.weight} onChange={(e) => set(i, { weight: Number(e.target.value) })} />
              <input className="input" aria-label={`${c.label} term`} value={c.group} maxLength={30} placeholder="e.g. Term 1" onChange={(e) => set(i, { group: e.target.value })} />
              <select className="input" aria-label={`${c.label} type`} value={c.kind} onChange={(e) => set(i, { kind: e.target.value })}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <span className="col-span-2 flex justify-end gap-1 sm:col-span-1">
                <button type="button" aria-label={`Move ${c.label} up`} onClick={() => move(i, -1)} disabled={i === 0} className="grid size-10 place-items-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)] disabled:opacity-30"><ArrowUp className="size-4" /></button>
                <button type="button" aria-label={`Move ${c.label} down`} onClick={() => move(i, 1)} disabled={i === f.columns.length - 1} className="grid size-10 place-items-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)] disabled:opacity-30"><ArrowDown className="size-4" /></button>
                <button type="button" aria-label={`Remove ${c.label}`} onClick={() => setF((x) => ({ ...x, columns: x.columns.filter((_, j) => j !== i) }))} className="grid size-10 place-items-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--danger)]"><Trash2 className="size-4" /></button>
              </span>
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={add} disabled={f.columns.length >= 40} data-testid="marks-add-column"><Plus className="size-3.5" />Add a column</Button>
      </div>
      <label className="flex flex-wrap items-center gap-3 text-sm">
        <input type="checkbox" checked={f.assignments.include} onChange={(e) => setF({ ...f, assignments: { ...f.assignments, include: e.target.checked, weight: f.assignments.weight || 10 } })} />
        Count the assignments average from the classroom
        {f.assignments.include && <span className="flex items-center gap-2">weight <input className="input h-9 w-20" type="number" min={0} max={100} aria-label="Assignments weight" value={f.assignments.weight} onChange={(e) => setF({ ...f, assignments: { ...f.assignments, weight: Number(e.target.value) } })} /></span>}
      </label>
      <p className="text-sm text-[var(--text-muted)]">Weights add up to <b className="text-[var(--text)] tabular-nums">{total}</b>. They don&rsquo;t need to make 100: each column counts by its share of the total.{removed.length > 0 && <span className="mt-1 block text-[var(--danger)]">Removing {removed.map((c) => c.label).join(', ')} deletes the marks typed in {removed.length === 1 ? 'it' : 'them'}.</span>}</p>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button onClick={() => onSave({ ...f, columns: f.columns.map((c) => ({ ...c, label: c.label.trim(), group: c.group.trim() })) })} disabled={busy || !valid} data-testid="marks-save-columns">{busy ? 'Saving…' : 'Save columns'}</Button>
      </div>
    </div>
  );
}

