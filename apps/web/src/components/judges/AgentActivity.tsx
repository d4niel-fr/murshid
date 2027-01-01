import { useState } from 'react';
import { Check, ChevronDown, Clock3, LoaderCircle, Sparkles } from 'lucide-react';
import { Companion, type Mood } from '../agent/Companion';
import type { Localise } from '../agent/Studio';
import type { Advice } from './cloud';
import { adviceLabel } from './cloud';

export function Banner({
  asset,
  title,
  subtitle,
}: {
  asset?: (id: string) => string;
  title: string;
  subtitle: string;
}) {
  return (
    <header className="mj-banner">
      {asset && <img alt="" src={asset('creek')} fetchPriority="high" />}
      <div>
        <p>{subtitle}</p>
        <h2>
          {title.includes(', ') ? (
            <>
              {title.split(', ')[0]},<br />
              {title.split(', ')[1]}
            </>
          ) : (
            title
          )}
        </h2>
      </div>
    </header>
  );
}
export function Presence({ mood, small = false }: { mood: Mood; small?: boolean }) {
  return (
    <div className="mj-presence" aria-hidden="true" data-mood={mood} data-small={small}>
      <div className="mj-orbit">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ transform: 'rotate(' + i * 20 + 'deg)' }} />
        ))}
      </div>
      <Companion size={small ? 34 : 52} mood={mood} watch={!small && mood === 'idle'} />
    </div>
  );
}
export function Activity({
  steps,
  summary,
  headline,
  l,
  mood = 'idle',
  live,
  ar,
  advice,
  stop,
}: {
  steps: string[];
  summary?: string[];
  headline: string;
  l: Localise;
  mood?: Mood;
  live?: string;
  ar: boolean;
  advice?: Advice | 'pending';
  stop?: () => void;
}) {
  const [open, expand] = useState(false);
  return (
    <div data-busy={!!live} className="mj-activity">
      <Presence mood={live ? 'checking' : mood} small={!!advice} />
      <div className="mj-log">
        <button type="button" disabled={!!live} aria-expanded={open || !!live} onClick={() => expand(!open)}>
          <span className="mj-status" role="status">
            {live || headline}
          </span>
          {live && (
            <span className="mj-typing" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          )}
          {!live && <ChevronDown size={14} />}
        </button>
        {summary && !open && (
          <div className="mj-steps" key={summary.join(' ')}>
            {summary.map((label, i) => (
              <span key={label} style={{ animationDelay: 120 + i * 310 + 'ms' }}>
                <Check size={12} />
                {label}
              </span>
            ))}
          </div>
        )}
        {advice && advice !== 'pending' && <small className="ma-ai-source">{adviceLabel(advice, ar)}</small>}
        {(open || live) && (
          <ol>
            {steps.map((s, i) => (
              <li key={i}>
                <Check size={13} />
                {s}
              </li>
            ))}
            {live && (
              <li>
                <LoaderCircle size={14} />
                {l('Waiting for GPT-6 Luna', 'بانتظار GPT-6 Luna')}
              </li>
            )}
          </ol>
        )}
      </div>
      {stop && live && (
        <button type="button" className="mj-stop" onClick={stop}>
          {l('Stop', 'توقف')}
        </button>
      )}
    </div>
  );
}
export function Followups({ items, ask }: { items: string[]; ask: (q: string) => void }) {
  return (
    <div className="mj-suggest">
      {items.map((item, i) => (
        <button type="button" onClick={() => ask(item)} key={item}>
          {i ? <Clock3 size={14} /> : <Sparkles size={14} />}
          {item}
        </button>
      ))}
    </div>
  );
}
