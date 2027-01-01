import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import './clay/foundation.css';
import { Character } from './clay/studio/Character';
import { Objects } from './clay/studio/Objects';
import { ActivitySample } from './clay/studio/ActivitySample';
import { NavigationSample } from './clay/studio/NavigationSample';
import { PlanSample } from './clay/studio/PlanSample';
import { ClayIconButton } from './clay/controls';
import { Moon, Sun, ArrowUpRight, Play } from './clay/glyphs';
import type { Localise } from './Presence';
import './clay/studio/studio.css';

const chapters = ['Character', 'Icons', 'Buttons', 'Thinking', 'Composer', 'Charts', 'Navigation'] as const;
type Chapter = (typeof chapters)[number];
const active = () => chapters.find((x) => x.toLowerCase() === location.hash.slice(1)) ?? 'Character';
const motion = location.protocol === 'file:' ? './Murshid motion.html' : '/motion';
const review = location.protocol === 'file:' ? './Murshid offline.html' : '/';
function Studio() {
  const [current, set] = useState<Chapter>(active);
  const [dark, toggle] = useState(false);
  const [arabic, translate] = useState(false);
  const text = current !== 'Character' && current !== 'Icons';
  const ar = text && arabic;
  const l: Localise = (a, b) => (ar ? b : a);
  const selected = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const show = () => set(active());
    window.addEventListener('hashchange', show);
    return () => window.removeEventListener('hashchange', show);
  }, []);
  useEffect(() => {
    document.title = 'Murshid · ' + current + ' · Clay studio';
    selected.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    window.scrollTo({ top: 0 });
  }, [current]);
  return (
    <div className="clay-app studio" data-theme={dark ? 'dark' : 'light'}>
      <div className="studio-width">
        <header className="studio-top">
          <a className="studio-title" href="#character">
            Murshid <span>Clay studio</span>
          </a>
          <div className="studio-options">
            <a href={motion}>
              <Play size={16} />
              <span>Motion</span>
            </a>
            {text && (
              <ClayIconButton
                className="studio-lang"
                tone="quiet"
                aria-label={ar ? 'English' : 'Arabic'}
                compact
                onClick={() => translate(!arabic)}
              >
                {ar ? 'EN' : 'ع'}
              </ClayIconButton>
            )}
            <ClayIconButton
              aria-label={dark ? 'Light mode' : 'Dark mode'}
              compact
              tone="quiet"
              icon={dark ? <Sun size={20} /> : <Moon size={20} />}
              onClick={() => toggle(!dark)}
            />
            <a className="app-link" href={review}>
              Try Murshid <ArrowUpRight size={17} />
            </a>
          </div>
        </header>
        <nav className="studio-index" aria-label="Components">
          {chapters.map((c, i) => (
            <a
              key={c}
              ref={c === current ? selected : undefined}
              href={'#' + c.toLowerCase()}
              aria-current={c === current ? 'page' : undefined}
            >
              <span>0{i + 1}</span> {c}
            </a>
          ))}
        </nav>
        <main
          key={text && ['Buttons', 'Charts', 'Composer'].includes(current) ? 'planner' : current}
          className="studio-body"
          lang={ar ? 'ar' : 'en'}
          dir={ar ? 'rtl' : 'ltr'}
        >
          {current === 'Character' ? (
            <Character />
          ) : current === 'Icons' ? (
            <Objects />
          ) : current === 'Thinking' ? (
            <ActivitySample l={l} ar={ar} />
          ) : current === 'Navigation' ? (
            <NavigationSample l={l} ar={ar} />
          ) : (
            <PlanSample
              l={l}
              ar={ar}
              chapter={current}
              set={(x) => {
                location.hash = x.toLowerCase();
              }}
            />
          )}
        </main>
        <footer className="studio-bottom">
          <span>Murshid · Component study</span>
          <a href={location.protocol === 'file:' ? './LAYOUT.html' : '/layout'}>
            Layout references <ArrowUpRight size={15} />
          </a>
        </footer>
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<Studio />);
