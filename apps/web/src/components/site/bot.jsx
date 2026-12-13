'use client';

import { useEffect, useRef } from 'react';
import { createFace, CX, CY, R } from './mascot';

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* one pointer listener for every bot on the page */
const lookers = new Set();
let pointer = null; let raf = 0; let lastMove = 0;
function flush() {
  raf = 0; if (!pointer) return;
  for (const f of lookers) f(pointer);
}
function onMove(e) { pointer = { x: e.clientX, y: e.clientY }; lastMove = performance.now(); if (!raf) raf = requestAnimationFrame(flush); }
export const pointerIdle = () => performance.now() - lastMove > 2200;
function follow(fn) {
  lookers.add(fn);
  if (lookers.size === 1) window.addEventListener('pointermove', onMove, { passive: true });
  return () => { lookers.delete(fn); if (!lookers.size) window.removeEventListener('pointermove', onMove); };
}

/** The bot: a solid ink head and two lime capsule eyes. Nothing else. */
export function Bot({ size = 40, mood = 'idle', track = true, label = 'Murshid', className = '', faceRef, body = 'var(--bot-body)', eyes = 'var(--bot-eyes)' }) {
  const svg = useRef(null); const a = useRef(null); const b = useRef(null); const face = useRef(null);
  useEffect(() => {
    face.current = createFace(a.current, b.current, { reduce: reduceMotion() });
    if (faceRef) faceRef.current = face.current;
    const stop = track ? follow((p) => {
      if (faceRef?.current?.steered) return;
      const r = svg.current.getBoundingClientRect();
      const dx = p.x - (r.left + r.width / 2); const dy = p.y - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1; const k = Math.min(1, d / 420);
      face.current.lookAt((dx / d) * k, (dy / d) * k);
    }) : null;
    return () => { stop?.(); face.current.destroy(); };
  }, [track]);
  useEffect(() => { face.current?.setMood(mood); }, [mood]);
  return (
    <svg ref={svg} viewBox="0 0 120 120" width={size} height={size} className={`bot ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <circle cx={CX} cy={CY} r={R} fill={body} />
      <circle cx={CX} cy={CY} r={R - 0.5} fill="none" className="bot-rim" />
      <g fill={eyes}><path ref={a} /><path ref={b} /></g>
    </svg>
  );
}

/**
 * The guide: the logo bot leaves the nav when you scroll and travels down the page, landing on "perches"
 * ([data-perch] elements) section by section. It leans into the direction it flies, looks at what the
 * section points it to (data-look) and changes mood per perch (data-mood). Transforms only, one rAF loop.
 */
export function Traveller() {
  const el = useRef(null); const tilt = useRef(null); const face = useRef(null);
  useEffect(() => {
    const node = el.current; const reduce = reduceMotion();
    let perches = []; let raf = 0; let last = 0;
    const st = { x: -200, y: -200, vx: 0, vy: 0, s: 32, mood: 'idle', init: false };
    const collect = () => { perches = [...document.querySelectorAll('[data-perch]')]; };
    collect();
    const ro = new ResizeObserver(collect); ro.observe(document.body);
    const mo = new MutationObserver(collect); mo.observe(document.body, { childList: true, subtree: true });

    const pick = () => {
      const vh = innerHeight; const vw = innerWidth; const mobile = vw < 760;
      const home = document.querySelector('[data-home]');
      if (scrollY < vh * 0.18 && home) return { el: home, size: mobile ? 30 : 34, mood: 'idle', home: true };
      let best = null; let bd = Infinity;
      for (const p of perches) {
        const r = p.getBoundingClientRect(); if (!r.width && !r.height && !r.top) continue;
        const cy = r.top + r.height / 2; const d = Math.abs(cy - vh * 0.48);
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) return null;
      const size = Number((mobile && best.dataset.sizeM) || best.dataset.size || 56) * (mobile ? 0.82 : 1);
      return { el: best, size, mood: best.dataset.mood || 'idle', look: best.dataset.look };
    };

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      const t = pick(); if (!t) return;
      const r = t.el.getBoundingClientRect(); const vw = innerWidth; const vh = innerHeight;
      const m = t.size / 2 + 8;
      let tx = r.left + r.width / 2; let ty = r.top + r.height / 2;
      if (!t.home) { tx = Math.max(m, Math.min(vw - m, tx)); ty = Math.max(m + 56, Math.min(vh - m - 8, ty)); }
      if (!st.init) { st.x = tx; st.y = ty; st.s = t.size; st.init = true; }
      const k = reduce ? 1 : 1 - Math.exp(-dt * (t.home ? 14 : 5.2));
      const nx = st.x + (tx - st.x) * k; const ny = st.y + (ty - st.y) * k;
      st.vx = (nx - st.x) / Math.max(dt, 1e-3); st.vy = (ny - st.y) / Math.max(dt, 1e-3);
      st.x = nx; st.y = ny; st.s += (t.size - st.s) * (reduce ? 1 : 1 - Math.exp(-dt * 6));
      const speed = Math.hypot(st.vx, st.vy);
      const lean = reduce ? 0 : Math.max(-18, Math.min(18, st.vx * 0.02));
      const squash = reduce ? 1 : 1 + Math.min(0.08, speed / 9000);
      node.style.transform = `translate3d(${st.x - st.s / 2}px, ${st.y - st.s / 2}px, 0)`;
      node.style.width = node.style.height = `${st.s}px`;
      tilt.current.style.transform = `rotate(${lean}deg) scale(${1 / squash}, ${squash})`;
      node.classList.toggle('is-home', !!t.home);
      node.classList.toggle('on-dark', !t.home && !!t.el.closest('.is-ink'));
      const f = face.current; if (!f) return;
      const moving = speed > 140;
      const mood = moving ? 'listening' : t.mood;
      if (mood !== st.mood) { st.mood = mood; f.setMood(mood); }
      if (moving) { f.steered = true; const d = speed || 1; f.lookAt(st.vx / d * 0.9, st.vy / d * 0.6); }
      else if (t.look && pointerIdle()) { f.steered = true; const L = { left: [-0.8, 0.1], right: [0.8, 0.1], down: [0, 0.8], up: [0, -0.7], 'down-left': [-0.7, 0.6], 'down-right': [0.7, 0.6] }[t.look] || [0, 0]; f.lookAt(L[0], L[1]); }
      else f.steered = false;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); };
  }, []);
  return (
    <div ref={el} className="traveller" aria-hidden="true">
      <div ref={tilt} className="traveller__tilt"><Bot size="100%" label="" faceRef={face} /></div>
    </div>
  );
}
