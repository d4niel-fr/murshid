import { useState } from 'react';
import { ClayIcon, ICON_NAMES } from '../icons';
import { GLYPHS, Search, X } from '../glyphs';

const objects = ICON_NAMES.map((name) => ({
  name,
  miniature: true,
  render: (size: number) => <ClayIcon name={name} size={size} />,
}));
const controls = GLYPHS.map(({ name, Glyph }) => ({
  name,
  miniature: false,
  render: (size: number) => <Glyph size={size} />,
}));
const all = [...objects, ...controls];
const words = (s: string) =>
  s[0].toUpperCase() +
  s
    .slice(1)
    .replace(/([A-Z]|\d)/g, ' $1')
    .toLowerCase();

export function Objects() {
  const [selected, pick] = useState(all[0]);
  const [filter, write] = useState('');
  const [type, select] = useState<'All' | 'Objects' | 'Controls'>('All');
  const list = (type === 'All' ? all : type === 'Objects' ? objects : controls).filter((x) =>
    words(x.name).replaceAll(' ', '').toLowerCase().includes(filter.toLowerCase().replaceAll(' ', '')),
  );
  return (
    <div className="object-plate">
      <section className="icon-focus">
        <div className="icon-loupe">{selected.render(selected.miniature ? 126 : 92)}</div>
        <div aria-live="polite">
          <h1>{words(selected.name)}</h1>
          <p>{selected.miniature ? 'Classroom miniatures' : 'Interface controls'} · Blender</p>
        </div>
        <div className="icon-sizes">
          {(selected.miniature ? [24, 32, 56] : [14, 18, 24]).map((s) => (
            <div key={s}>
              <span>{selected.render(s)}</span>
              {s} px
            </div>
          ))}
        </div>
      </section>
      <section className="object-tray">
        <div className="studio-label">
          <div role="group" className="studio-toggle" aria-label="Icon sets">
            {(['All', 'Objects', 'Controls'] as const).map((x, i) => (
              <button key={x} aria-pressed={x === type} onClick={() => select(x)}>
                {x} <span>{[all, objects, controls][i].length}</span>
              </button>
            ))}
          </div>
          <label className="studio-find">
            <Search size={17} />
            <input
              type="text"
              value={filter}
              placeholder="Find an icon"
              aria-label="Find an icon"
              onChange={(e) => write(e.target.value)}
            />
            {filter && (
              <button aria-label="Clear search" onClick={() => write('')}>
                <X size={15} />
              </button>
            )}
          </label>
        </div>
        <div className="object-grid" role="group" aria-label="Inspect an icon">
          {list.map((icon) => (
            <button
              key={icon.name}
              title={words(icon.name)}
              aria-label={words(icon.name)}
              aria-pressed={icon.name === selected.name}
              onClick={() => pick(icon)}
            >
              {icon.render(icon.miniature ? 48 : 27)}
            </button>
          ))}
        </div>
        {!list.length && <p role="status">No matches here. Try a shorter name or another set.</p>}
      </section>
    </div>
  );
}
