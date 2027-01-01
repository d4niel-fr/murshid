import { useState } from 'react';
import { Mascot, type MascotMood, type MascotVariant } from '../Mascot';
import { ClaySwitch } from '../controls';
import { Check } from '../glyphs';

const poses: [MascotMood, string, string][] = [
  ['idle', 'Ready', 'A slow blink while you decide what to ask.'],
  ['reading', 'Reading', 'His eyes drop toward the assignment as it opens.'],
  ['checking', 'Checking', 'His gaze shifts between the task and your calendar.'],
  ['thinking', 'Thinking', 'A small tilt while he looks for a fit.'],
  ['question', 'Asking', 'A raised look when a detail is missing.'],
  ['speaking', 'Speaking', 'Small movements accompany a reply.'],
  ['saved', 'Saved', 'One nod after you approve a change.'],
  ['resting', 'Resting', 'Eyes at rest when you pause.'],
];
export function Character() {
  const [variant, pick] = useState<MascotVariant>('peach');
  const [still, hold] = useState(false);
  const [selected, show] = useState(0);
  const [mood, title, caption] = poses[selected];
  return (
    <div className="pose-plate">
      <section className="portrait" data-accent={variant} aria-label="Current expression">
        <div className="coat-options" role="group" aria-label="Headphone color">
          {(['peach', 'lime'] as const).map((x) => (
            <button
              key={x}
              onClick={() => pick(x)}
              title={x === 'peach' ? 'Peach' : 'Lime'}
              aria-label={x === 'peach' ? 'Peach' : 'Lime'}
              aria-pressed={x === variant}
              data-tint={x}
            >
              <i />
              {x === variant && <Check data-glyph-tone="graphite" size={17} />}
            </button>
          ))}
        </div>
        <div className="studio-head">
          <Mascot variant={variant} size={248} mood={mood} still={still} />
        </div>
        <div className="pose-caption" aria-live="polite">
          <h1>{title}</h1>
          <p>{caption}</p>
        </div>
      </section>
      <section className="pose-list">
        <div className="studio-label">
          <h2>Expressions</h2>
          <label>
            Still <ClaySwitch label="Still pose" checked={still} onCheckedChange={hold} />
          </label>
        </div>
        <div className="pose-options" role="group" aria-label="Expression">
          {poses.map(([pose, label], i) => (
            <button key={pose} aria-pressed={i === selected} onClick={() => show(i)}>
              <Mascot variant={variant} size={65} still mood={pose} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <p>
          Rendered from the original Murshid model in Blender at 24 frames per second. Your device’s reduced
          motion setting takes priority.
        </p>
      </section>
    </div>
  );
}
