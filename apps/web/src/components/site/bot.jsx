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

const LOOK = { left: [-0.8, 0.1], right: [0.8, 0.1], down: [0, 0.8], up: [0, -0.7], 'down-left': [-0.7, 0.6], 'down-right': [0.7, 0.6] };
/** Black things on the page. Where the bot overlaps one, that part of it turns neon. */
const INK = '.is-ink, .card--ink, .btn--ink, .bub--me, .burger';
/** Things it hops onto when you point at them. */
const HOPS = '.btn, .seg button, .faq summary, .nav__in';
const SAY_HOVER = ['Ooh, this one', 'Click me!', 'Good pick', 'Go on…', 'Yes, that'];
const SAY_POKE = ['Hi, I’m Murshid!', 'Hehe, that tickles', 'Plan your week?', '37/37 safety checks ✓', 'Try the demo!', 'مرحبا!'];
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

/**
 * The guide: the logo bot leaves the nav when you scroll and flies down the page in arcs, landing on
 * "perches" ([data-perch]) section by section. Wherever it overlaps something black it turns neon, exactly
 * on the overlapping part (a clip of rects in the bot's own frame). It hops onto buttons you point at,
 * jumps when you click one, talks when you tap it, and leaves a spinning guide star in the logo seat.
 * Transforms only, one rAF loop.
 */
export function Traveller() {
  const el = useRef(null); const svg = useRef(null); const a = useRef(null); const b = useRef(null);
  const clip = useRef(null); const say = useRef(null);
  useEffect(() => {
    const node = el.current; const reduce = reduceMotion(); const root = document.documentElement;
    const face = createFace(a.current, b.current, { reduce });
    let perches = []; let inks = []; let raf = 0; let last = 0; let clipKey = '';
    const st = {
      x: -200, y: -200, vx: 0, vy: 0, s: 34, mood: 'idle', init: false,
      key: null, fl: null, land: 0, jump: 0, spin: 0, spinT: 0, hover: null, hoverUntil: 0, sayUntil: 0,
    };
    const collect = () => {
      perches = [...document.querySelectorAll('[data-perch]')];
      inks = [...document.querySelectorAll(INK)].map((e) => ({ e, r: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0 }));
    };
    collect();
    const ro = new ResizeObserver(collect); ro.observe(document.body);
    let mt = 0; const mo = new MutationObserver(() => { clearTimeout(mt); mt = setTimeout(collect, 120); });
    mo.observe(document.body, { childList: true, subtree: true });

    const talk = (text, ms = 1600) => { const n = say.current; if (!n) return; n.textContent = text; n.classList.add('is-on'); st.sayUntil = performance.now() + ms; };
    const hop = (power = 1, spin = false) => {
      if (reduce) return;
      st.jump = performance.now(); st.jumpP = power;
      if (spin) { st.spinT = performance.now(); }
      face.setMood('happy'); st.mood = 'happy';
    };

    // pointing at a button: fly over and sit on it (fine pointers only)
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const over = (e) => {
      const t = e.target.closest?.(HOPS); if (!t || !node.parentElement?.contains(t)) return;
      if (st.hover !== t) { st.hover = t; talk(t.dataset.say || pickOne(SAY_HOVER), 1400); }
      st.hoverUntil = Infinity;
    };
    const out = (e) => { const t = e.target.closest?.(HOPS); if (t && t === st.hover) st.hoverUntil = performance.now() + 500; };
    const click = (e) => {
      const r = node.getBoundingClientRect();
      const inside = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < r.width * 0.5;
      if (inside) { hop(1.3, true); talk(pickOne(SAY_POKE)); return; }
      if (e.target.closest?.(HOPS)) hop(1, Math.random() < 0.4);
    };
    if (fine) { document.addEventListener('pointerover', over); document.addEventListener('pointerout', out); }
    document.addEventListener('pointerdown', click);

    const pick = (vw, vh, mobile) => {
      const now = performance.now();
      if (st.hover && now > st.hoverUntil) st.hover = null;
      if (st.hover) {
        const r = st.hover.getBoundingClientRect();
        if (r.bottom > 60 && r.top < vh && r.width) {
          const size = mobile ? 48 : 58;
          return { key: st.hover, x: r.left + Math.min(r.width - size * 0.4, Math.max(size * 0.4, r.width * 0.78)), y: r.top - size * 0.22, size, mood: 'happy', look: 'down', sit: true };
        }
        st.hover = null;
      }
      const home = document.querySelector('[data-home]');
      if (scrollY < vh * 0.18 && home) {
        const r = home.getBoundingClientRect();
        return { key: home, x: r.left + r.width / 2, y: r.top + r.height / 2, size: mobile ? 30 : 34, mood: 'idle', home: true };
      }
      let best = null; let bd = Infinity;
      for (const p of perches) {
        const r = p.getBoundingClientRect(); if (!r.width && !r.height && !r.top) continue;
        const d = Math.abs(r.top + r.height / 2 - vh * 0.48);
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) return null;
      const r = best.getBoundingClientRect();
      const size = Math.min(170, Number((mobile && best.dataset.sizeM) || best.dataset.size || 56) * (mobile ? 1.18 : 1.5));
      const m = size / 2 + 8;
      return {
        key: best, size, mood: best.dataset.mood || 'idle', look: best.dataset.look,
        x: Math.max(m, Math.min(vw - m, r.left + r.width / 2)), y: Math.max(m + 64, Math.min(vh - m - 8, r.top + r.height / 2)),
      };
    };

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      const vw = innerWidth; const vh = innerHeight; const mobile = vw < 760;
      const t = pick(vw, vh, mobile); if (!t) return;
      if (!st.init) { st.x = t.x; st.y = t.y; st.s = t.size; st.init = true; st.key = t.key; }

      // a new target starts a flight: an arc from where it is now, sometimes with a flip
      if (t.key !== st.key) {
        const d = Math.hypot(t.x - st.x, t.y - st.y);
        st.key = t.key;
        if (!reduce && d > 24) {
          st.fl = { x0: st.x, y0: st.y, t0: now, dur: Math.min(1100, 420 + d * 0.9), arc: Math.min(200, 40 + d * 0.32) * (t.home ? 0.3 : 1), flip: !t.home && !t.sit && d > 380 && Math.random() < 0.55 };
        }
      }
      const px = st.x; const py = st.y;
      let hopY = 0; let angle = 0;
      if (st.fl) {
        const f = st.fl; const p = Math.min(1, (now - f.t0) / f.dur); const e = ease(p);
        st.x = f.x0 + (t.x - f.x0) * e; st.y = f.y0 + (t.y - f.y0) * e;
        hopY = -Math.sin(Math.PI * p) * f.arc;
        if (f.flip) angle = (t.x >= f.x0 ? 1 : -1) * 360 * ease(p);
        if (p >= 1) { st.fl = null; st.land = now; }
      } else {
        const k = reduce ? 1 : 1 - Math.exp(-dt * (t.home ? 16 : 9));
        st.x += (t.x - st.x) * k; st.y += (t.y - st.y) * k;
      }
      st.vx = (st.x - px) / Math.max(dt, 1e-3); st.vy = (st.y - py) / Math.max(dt, 1e-3);
      st.s += (t.size - st.s) * (reduce ? 1 : 1 - Math.exp(-dt * 7));
      const s = st.s; const speed = Math.hypot(st.vx, st.vy);

      // jump (click or poke), landing squash, idle bob
      let sx = 1; let sy = 1;
      if (!reduce) {
        const jt = (now - st.jump) / 620;
        if (jt >= 0 && jt < 1) { hopY -= Math.sin(Math.PI * jt) * s * 0.75 * (st.jumpP || 1); }
        const spT = (now - st.spinT) / 700; if (spT >= 0 && spT < 1) angle += 360 * ease(spT);
        const lt = (now - st.land) / 420;
        if (lt >= 0 && lt < 1) { const q = Math.sin(Math.PI * lt) * (1 - lt) * 0.28; sx = 1 + q; sy = 1 - q; }
        if (!st.fl && !t.home && speed < 60) { if (!t.sit) hopY += Math.sin(now / 420) * Math.max(2, s * 0.035); angle += Math.sin(now / (t.sit ? 260 : 900)) * (t.sit ? 5 : 3); }
        const stretch = Math.min(0.1, speed / 7000); sx *= 1 - stretch; sy *= 1 + stretch;
      }
      const lean = reduce ? 0 : Math.max(-20, Math.min(20, st.vx * 0.018));
      const rot = lean + angle;
      const X0 = st.x - s / 2; const Y0 = st.y - s / 2 + hopY;
      node.style.transform = `translate3d(${X0}px, ${Y0}px, 0)`;
      node.style.width = node.style.height = `${s}px`;
      svg.current.style.transform = `rotate(${rot}deg) scale(${sx}, ${sy})`;

      // neon: clip the lime copy to the black things it overlaps, drawn in the bot's own (un-rotated) frame
      let cover = 0; let rects = '';
      if (!t.home) {
        const pad = s * 0.2;
        for (const { e, r: rad } of inks) {
          const r = e.getBoundingClientRect();
          if (r.right < X0 - pad || r.left > X0 + s + pad || r.bottom < Y0 - pad || r.top > Y0 + s + pad || !r.width) continue;
          rects += `<rect x="${(r.left - X0).toFixed(1)}" y="${(r.top - Y0).toFixed(1)}" width="${r.width.toFixed(1)}" height="${r.height.toFixed(1)}" rx="${Math.min(rad, r.height / 2).toFixed(1)}"/>`;
          const ix = Math.max(0, Math.min(r.right, X0 + s) - Math.max(r.left, X0)); const iy = Math.max(0, Math.min(r.bottom, Y0 + s) - Math.max(r.top, Y0));
          cover += (ix * iy) / (s * s);
        }
      }
      if (rects !== clipKey) { clipKey = rects; clip.current.innerHTML = rects; }
      const k = 120 / s; const ox = s * 0.5; const oy = s * 0.62;
      clip.current.setAttribute('transform', `scale(${k}) translate(${ox} ${oy}) scale(${1 / sx} ${1 / sy}) rotate(${-rot}) translate(${-ox} ${-oy})`);
      node.classList.toggle('is-neon', cover > 0.45);
      node.classList.toggle('is-home', !!t.home);
      node.classList.toggle('say-l', st.x > vw - 110); node.classList.toggle('say-r', st.x < 110);
      root.classList.toggle('bot-away', !t.home || Math.hypot(t.x - st.x, t.y - st.y + hopY) > 14);
      if (st.sayUntil && now > st.sayUntil) { st.sayUntil = 0; say.current?.classList.remove('is-on'); }

      // face: look where it flies, or where the section points, or at the pointer
      const flying = !!st.fl || speed > 160;
      const jumping = now - st.jump < 900 || now - st.spinT < 900;
      const mood = jumping ? 'happy' : flying ? 'listening' : t.mood;
      if (mood !== st.mood) { st.mood = mood; face.setMood(mood); }
      if (flying) { const d = speed || 1; face.lookAt((st.vx / d) * 0.9, (st.vy / d) * 0.6); st.steered = true; }
      else if (t.look && (t.sit || pointerIdle())) { const L = LOOK[t.look] || [0, 0]; face.lookAt(L[0], L[1]); st.steered = true; }
      else st.steered = false;
    };
    const stopLook = follow((p) => {
      if (st.steered) return;
      const r = node.getBoundingClientRect();
      const dx = p.x - (r.left + r.width / 2); const dy = p.y - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1; const k = Math.min(1, d / 420);
      face.lookAt((dx / d) * k, (dy / d) * k);
    });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); stopLook(); face.destroy(); root.classList.remove('bot-away');
      document.removeEventListener('pointerover', over); document.removeEventListener('pointerout', out); document.removeEventListener('pointerdown', click);
    };
  }, []);
  return (
    <div ref={el} className="traveller" aria-hidden="true">
      <svg ref={svg} viewBox="0 0 120 120" className="traveller__bot">
        <defs>
          <path id="tv-eye-a" ref={a} /><path id="tv-eye-b" ref={b} />
          <clipPath id="tv-ink" ref={clip} clipPathUnits="userSpaceOnUse" />
        </defs>
        <g className="tv-base">
          <circle cx={CX} cy={CY} r={R} /><use href="#tv-eye-a" /><use href="#tv-eye-b" />
        </g>
        <g className="tv-neon" clipPath="url(#tv-ink)">
          <circle cx={CX} cy={CY} r={R} /><use href="#tv-eye-a" /><use href="#tv-eye-b" />
        </g>
      </svg>
      <span ref={say} className="traveller__say" />
    </div>
  );
}

/** The guide star: Murshid's first mark, an eight-point star. It spins in the logo seat while the bot is out flying. */
export function SeatStar() {
  return (
    <svg viewBox="0 0 24 24" className="seat-star" aria-hidden="true">
      <g className="seat-star__spin">
        <path d="M12.00 1.80 L13.76 7.75 L19.21 4.79 L16.25 10.24 L22.20 12.00 L16.25 13.76 L19.21 19.21 L13.76 16.25 L12.00 22.20 L10.24 16.25 L4.79 19.21 L7.75 13.76 L1.80 12.00 L7.75 10.24 L4.79 4.79 L10.24 7.75Z" />
        <circle cx="12" cy="12" r="2.1" />
      </g>
    </svg>
  );
}
