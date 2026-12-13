import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/readex-pro';
import './styles.css';
import Landing from './Landing';
import AppDemo from './AppDemo';
import Teacher from './Teacher';
import { Traveller } from './Bot';

gsap.registerPlugin(ScrollTrigger);

const route = () => {
  const h = location.hash.replace(/^#/, '');
  if (h.startsWith('/app')) return { view: 'app', page: h.split('/')[2] || 'today' };
  if (h.startsWith('/teacher')) return { view: 'teacher' };
  return { view: 'landing' };
};

function useLenis(on) {
  useEffect(() => {
    if (!on || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis.destroy(); };
  }, [on]);
}

function App() {
  const [r, setR] = useState(route);
  useEffect(() => { const f = () => { const n = route(); setR((o) => { if (n.view === 'landing' && !location.hash.startsWith('#/') && o.view === 'landing') return o; return n; }); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { document.documentElement.dataset.view = r.view; if (r.view !== 'landing') scrollTo(0, 0); }, [r.view]);
  useLenis(r.view === 'landing');
  return (
    <>
      {r.view === 'landing' && <><Landing /><Traveller /></>}
      {r.view === 'app' && <AppDemo page={r.page} />}
      {r.view === 'teacher' && <Teacher />}
    </>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
