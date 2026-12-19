'use client';
import { useEffect, useRef, useState } from 'react';
import { Clay } from '@murshid/design/learning';
import { ArrowUp, Sparkles, SquarePen } from 'lucide-react';
import { api } from '@/lib/api';

type Entry = { role: 'user' | 'assistant'; text: string; source?: 'model' | 'rules' | 'error' };
export function StaffChat({ teacher, org }: { teacher: boolean; org: string }) {
  const [log, setLog] = useState<Entry[]>([]);
  const [draft, edit] = useState('');
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [scope, scopeTo] = useState('');
  const tips = teacher
    ? ['Compare deadlines for this class', 'Draft a feedback starter', 'How do I review a hand-in?']
    : ['Which grade is busiest?', 'How many reminders are planned?', 'How do I add an exam?'];
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [log, busy]);
  async function send(message: string) {
    if (busy || !message.trim()) return;
    const selected =
      document.querySelector<HTMLElement>('[data-class][aria-selected=true]')?.dataset.class ||
      new URLSearchParams(location.search).get('class');
    const minutes =
      Number(document.querySelector('[data-guide=minutes] [aria-pressed=true]')?.textContent?.split(' ')[0]) || 45;
    const context = teacher ? selected || 'first' : org;
    const history = scope === context ? log : [];
    scopeTo(context);
    const next: Entry[] = [...history, { role: 'user', text: message.trim() }];
    setLog(next);
    edit('');
    setBusy(true);
    try {
      const id = teacher
        ? selected || (await api<{ classes: { id: string }[] }>('/teacher/me', { as: 'staff' })).classes[0]?.id
        : org;
      if (!id) throw new Error('Select a class to ask about its workload.');
      const result = await api<{ text: string; source: 'model' | 'rules' }>(
        (teacher ? '/teacher/classes/' : '/orgs/') + encodeURIComponent(id) + '/assistant',
        {
          as: 'staff',
          method: 'POST',
          timeoutMs: 35000,
          body: {
            message: message.trim(),
            minutes,
            history: history
              .filter((m) => m.source !== 'error')
              .slice(-6)
              .map(({ role, text }) => ({ role, text: text.slice(0, 1400) })),
          },
        },
      );
      setLog([...next, { role: 'assistant', ...result }]);
    } catch (error) {
      setLog([...next, { role: 'assistant', source: 'error', text: (error as Error).message }]);
      edit(message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="staff-chat">
      {log.length > 0 && (
        <button
          className="new-thread"
          disabled={busy}
          onClick={() => {
            setLog([]);
            edit('');
            input.current?.focus();
          }}
        >
          <SquarePen size={16} /> New chat
        </button>
      )}
      <div role="log" aria-live="polite" className="staff-messages">
        {!log.length ? (
          <div className="staff-welcome">
            <Clay size={86} />
            <h2>{teacher ? 'What are you teaching today?' : 'How does the week look?'}</h2>
            <p>
              {teacher
                ? 'Compare class deadlines or find the words for feedback.'
                : 'Check grade workloads and school dates.'}
            </p>
            {tips.map((t) => (
              <button key={t} onClick={() => send(t)}>
                {t}
              </button>
            ))}
          </div>
        ) : (
          log.map((entry, i) => (
            <div className={'staff-bubble ' + entry.role} key={i}>
              {entry.role === 'assistant' && <Sparkles size={16} aria-hidden="true"/>}
              <div>
                <p dir="auto">{entry.text}</p>
                {entry.source && (
                  <small>
                    {entry.source === 'model'
                      ? 'AI response · Check before sharing'
                      : entry.source === 'rules'
                        ? 'Built-in guidance · Rules mode'
                        : 'Couldn’t send'}
                  </small>
                )}
              </div>
            </div>
          ))
        )}
        {busy && (
          <div className="staff-bubble">
            <Sparkles size={16} aria-hidden="true"/>
            Checking your question…
          </div>
        )}
        <div ref={bottom} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <textarea
          aria-label="Message Murshid"
          dir="auto"
          rows={1}
          placeholder="Message Murshid"
          value={draft}
          maxLength={1200}
          ref={input}
          disabled={busy}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              !e.nativeEvent.isComposing &&
              !e.shiftKey &&
              !matchMedia('(pointer:coarse)').matches
            ) {
              e.preventDefault();
              void send(draft);
            }
          }}
        />
        <button aria-label="Send" disabled={busy || !draft.trim()}>
          <ArrowUp size={20} />
        </button>
      </form>
      <small>Use class totals. Leave names and personal details out.</small>
    </div>
  );
}
