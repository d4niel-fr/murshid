'use client';

import { gsap } from 'gsap';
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
/** Things it bumps into while the page is still. */
const BUMPS = '.btn, .seg, .plan, .faq details, .ex__panel, .also li, .guards li, .how__steps li.is-on, .schools__table, .help, .hc > .card, .statement__t';
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

/* scroll speed (px/s) above which the bot stops choosing new places and just holds on */
const FAST = 700;
/* how long the page has to be still before it starts playing */
const STILL_MS = 1300;
/* one head-butt: run in, hit, bounce back */
const HIT_MS = 560;

/**
 * The guide: the logo bot leaves the nav when you scroll and flies down the page in arcs, landing on
 * "perches" ([data-perch]) section by section. Wherever it overlaps something black it turns neon, exactly
 * on the overlapping part (a clip of rects in the bot's own frame).
 *
 * Calm by design: while the page scrolls fast it holds its place on screen and picks a new perch only once
 * the scroll settles, so there is one flight per stop, never a burst. When the page is still it wanders to a
 * nearby button or card and head-butts it a few times (the thing it hits gives a little), then goes back.
 * It hops onto buttons you point at and jumps when you click. It never talks. Transforms only, one rAF loop.
 */
export function Traveller() {
  const el = useRef(null); const svg = useRef(null); const a = useRef(null); const b = useRef(null);
  const clip = useRef(null);
  useEffect(() => {
    const node = el.current; const reduce = reduceMotion(); const root = document.documentElement;
    const face = createFace(a.current, b.current, { reduce });
    let perches = []; let inks = []; let last = 0; let clipKey = '';
    const st = {
      x: -200, y: -200, vx: 0, vy: 0, s: 34, mood: 'idle', init: false,
      key: null, cand: null, candAt: 0, fl: null, flAt: 0, land: 0, landAxis: 'y', jump: 0, jumpP: 1, rot: null,
      hover: null, hoverUntil: 0, sy: scrollY, ss: 0, scrolledAt: performance.now(), movedAt: 0,
      play: null, nextPlay: performance.now() + 2600, lastBumped: null, hold: null,
    };
    const collect = () => {
      perches = [...document.querySelectorAll('[data-perch]')];
      inks = [...document.querySelectorAll(INK)].map((e) => ({ e, r: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0 }));
    };
    collect();
    const ro = new ResizeObserver(collect); ro.observe(document.body);
    // rescan when the page changes, but not for the bot's own neon clip (it rewrites itself while moving)
    let mt = 0; const mo = new MutationObserver((ms) => { if (ms.every((m) => node.contains(m.target))) return; clearTimeout(mt); mt = setTimeout(collect, 120); });
    mo.observe(document.body, { childList: true, subtree: true });

    const hop = (power = 1, spin = false) => {
      if (reduce) return;
      const now = performance.now();
      st.jump = now; st.jumpP = power;
      if (spin && !st.rot) st.rot = { t0: now, dur: 700, dir: Math.random() < 0.5 ? -1 : 1 };
    };
    const quiet = (now) => st.ss < 40 && now - st.scrolledAt > 250;

    // pointing at a button: fly over and sit on it (fine pointers only, and only when the pointer really moved;
    // a button sliding under a resting pointer while the page scrolls doesn't count)
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    // a real move only: browsers also send pointer events when the page scrolls under a still pointer
    let lpx = -1; let lpy = -1;
    const moved = (e) => { if (Math.abs(e.clientX - lpx) + Math.abs(e.clientY - lpy) > 2) st.movedAt = performance.now(); lpx = e.clientX; lpy = e.clientY; };
    const over = (e) => {
      const now = performance.now();
      if (now - st.movedAt > 200 || !quiet(now) || root.classList.contains('menu-open')) return;
      const t = e.target.closest?.(HOPS); if (!t || !node.parentElement?.contains(t) || t.closest('.sheet')) return;
      st.hover = t; st.hoverUntil = Infinity; st.play = null;
    };
    const out = (e) => { const t = e.target.closest?.(HOPS); if (t && t === st.hover) st.hoverUntil = performance.now() + 450; };
    const click = (e) => {
      const r = node.getBoundingClientRect();
      const inside = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < r.width * 0.5;
      if (inside) { hop(1.3, true); return; }
      if (e.target.closest?.(HOPS)) hop(1, false);
    };
    if (fine) { addEventListener('pointermove', moved, { passive: true }); document.addEventListener('pointerover', over); document.addEventListener('pointerout', out); }
    document.addEventListener('pointerdown', click);

    // the thing it hit gives a little, away from the bot
    const bump = (t, dx, dy) => {
      t.style.setProperty('--bx', String(dx)); t.style.setProperty('--by', String(dy));
      t.classList.remove('is-bumped'); void t.offsetWidth; t.classList.add('is-bumped');
      clearTimeout(t._bumpT); t._bumpT = setTimeout(() => t.classList.remove('is-bumped'), 460);
    };

    const perchTarget = (vw, vh, mobile) => {
      const home = document.querySelector('[data-home]');
      if (scrollY < vh * 0.18 && home) {
        const r = home.getBoundingClientRect();
        return { key: home, x: r.left + r.width / 2, y: r.top + r.height / 2, size: mobile ? 30 : 34, mood: 'idle', home: true };
      }
      // nearest perch to the middle of the screen; one that is actually on screen always wins over one that isn't,
      // so the bot never sits pinned to the top edge waiting for a perch that has scrolled away
      let best = null; let bd = Infinity;
      for (const p of perches) {
        const r = p.getBoundingClientRect(); if (!r.width && !r.height && !r.top) continue;
        const cy = r.top + r.height / 2;
        const d = Math.abs(cy - vh * 0.48) + (cy < 70 || cy > vh - 20 ? 5000 : 0);
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) return null;
      const r = best.getBoundingClientRect();
      const size = Math.min(150, Number((mobile && best.dataset.sizeM) || best.dataset.size || 56) * (mobile ? 1.15 : 1.4));
      const m = size / 2 + 8;
      return {
        key: best, size, mood: best.dataset.mood || 'idle', look: best.dataset.look,
        x: clamp(r.left + r.width / 2, m, vw - m), y: clamp(r.top + r.height / 2, m + 70, vh - m - 8),
      };
    };
    const hoverTarget = (now, vh, mobile) => {
      if (st.hover && now > st.hoverUntil) st.hover = null;
      if (!st.hover) return null;
      const r = st.hover.getBoundingClientRect();
      if (r.bottom < 80 || r.top > vh || !r.width) { st.hover = null; return null; }
      const size = mobile ? 48 : 58;
      return { key: st.hover, x: r.left + clamp(r.width * 0.78, size * 0.4, r.width - size * 0.4), y: r.top - size * 0.22, size, mood: 'happy', look: 'down', sit: true };
    };

    // pick something near the bot that it can reach and hit from a side (or from above)
    const choosePlay = (vw, vh, mobile, home) => {
      const s = mobile ? 54 : 68; const top = 92; const pad = 10;
      const opts = [];
      for (const t of document.querySelectorAll(BUMPS)) {
        if (t.closest('.nav, .sheet, .traveller')) continue;
        const r = t.getBoundingClientRect();
        if (r.width < 40 || r.height < 28 || r.left < 0 || r.right > vw || r.bottom < top + s || r.top > vh - s) continue;
        if (t.checkVisibility && !t.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        // the part of it that is on screen
        const vt = Math.max(r.top, top); const vb = Math.min(r.bottom, vh - 16);
        if (vb - vt < 28) continue;
        const cy = clamp(r.top + r.height / 2, vt + Math.min((vb - vt) / 2, s * 0.5), vb - Math.min((vb - vt) / 2, s * 0.5));
        const sides = [];
        if (r.left - s * 1.1 > pad) sides.push({ mode: 'side', dx: -1, dy: 0, cx: r.left - s * 0.44, cy });
        if (r.right + s * 1.1 < vw - pad) sides.push({ mode: 'side', dx: 1, dy: 0, cx: r.right + s * 0.44, cy });
        // from above: anywhere along the top edge, so wide cards on a phone still count
        if (r.top - s * 1.2 > top && r.top < vh - 40) sides.push({ mode: 'top', dx: 0, dy: -1, cx: clamp(r.left + r.width * rand(0.25, 0.75), s, vw - s), cy: r.top - s * 0.44 });
        const reach = home ? 1000 : mobile ? 520 : 680;
        for (const o of sides) {
          const d = Math.hypot(o.cx - st.x, o.cy - st.y);
          // prefer something new, but the same thing again is fine when nothing else is in reach
          if (d < reach) opts.push({ t, ...o, d: d + rand(0, 160) + (mobile && o.mode === 'side' ? 120 : 0) + (t === st.lastBumped ? 500 : 0) });
        }
      }
      if (!opts.length) return null;
      opts.sort((p, q) => p.d - q.d);
      const o = opts[0];
      return { el: o.t, mode: o.mode, dx: o.dx, dy: o.dy, fx: (o.cx - o.t.getBoundingClientRect().left), cyOff: o.cy - o.t.getBoundingClientRect().top, s, phase: 'go', hits: 2 + (Math.random() < 0.5 ? 1 : 0), t0: 0, lastF: 0 };
    };
    // where the play target is right now (the element may move a little)
    const playPoint = (p) => {
      const r = p.el.getBoundingClientRect();
      return { x: r.left + p.fx, y: r.top + p.cyOff, r };
    };

    const startFlight = (now, tx, ty, opts = {}) => {
      const d = Math.hypot(tx - st.x, ty - st.y);
      if (reduce || d < 24) { st.fl = null; return; }
      const arc = Math.min(opts.arcMax ?? 170, 30 + d * 0.28) * (opts.arcK ?? 1);
      st.fl = { x0: st.x, y0: st.y, t0: now, dur: clamp(380 + d * 0.8, 420, 1000), arc };
      st.flAt = now;
      // a flip only on a long flight that starts from a still page, and never twice in a row
      if (opts.flip && d > 420 && !st.rot && Math.random() < 0.4) st.rot = { t0: now, dur: st.fl.dur, dir: tx >= st.x ? 1 : -1 };
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      const vw = innerWidth; const vh = innerHeight; const mobile = vw < 760;
      const menu = root.classList.contains('menu-open');

      // scroll speed, smoothed
      const y = scrollY; const sp = Math.abs(y - st.sy) / Math.max(dt, 1e-3); st.sy = y;
      st.ss += (sp - st.ss) * Math.min(1, dt * 12);
      if (sp > 30) st.scrolledAt = now;
      const fast = st.ss > FAST;

      if (fast) st.hover = null;
      let t = hoverTarget(now, vh, mobile);
      if (t) st.play = null;

      // play: when the page has been still for a while, go and head-butt something nearby
      if (st.play && (!quiet(now) || menu || !st.play.el.isConnected)) { st.play = null; st.key = null; }
      if (!t && !reduce && !menu && !st.play && st.init && !st.fl && now - st.scrolledAt > STILL_MS && now > st.nextPlay) {
        st.play = choosePlay(vw, vh, mobile, scrollY < vh * 0.18);
        st.nextPlay = now + (st.play ? 0 : 1500);
      }
      let direct = null;
      if (!t && st.play) {
        const p = st.play; const c = playPoint(p); const D = p.s * 0.62;
        if (c.r.bottom < 80 || c.r.top > vh) { st.play = null; st.key = null; }
        else if (p.phase === 'go') {
          t = { key: p, x: c.x + p.dx * D, y: c.y + p.dy * D, size: p.s, mood: 'listening' };
          if (st.key === p && !st.fl) { p.phase = 'hit'; p.t0 = now; p.lastF = 0; }
        } else {
          const ct = (now - p.t0) / HIT_MS; const i = Math.floor(ct); const f = ct - i;
          if (i >= p.hits) {
            st.lastBumped = p.el; st.play = null; st.key = null; st.nextPlay = now + rand(1800, 3600);
          } else {
            if (f >= 0.38 && (p.lastF < 0.38 || i !== p.lastI)) {
              bump(p.el, -p.dx, -p.dy); st.land = now; st.landAxis = p.mode === 'top' ? 'y' : 'x';
            }
            p.lastF = f; p.lastI = i;
            const k = f < 0.38 ? 1 - (f / 0.38) * (f / 0.38) : outCubic((f - 0.38) / 0.62) * (i === p.hits - 1 ? 1.25 : 1);
            direct = { x: c.x + p.dx * D * k, y: c.y + p.dy * D * k };
            t = { key: p, x: direct.x, y: direct.y, size: p.s, mood: 'happy', look: p.mode === 'top' ? 'down' : p.dx < 0 ? 'right' : 'left', sit: true };
          }
        }
      }

      if (!t) {
        const c = perchTarget(vw, vh, mobile); if (!c) return;
        if (!st.init) { st.x = c.x; st.y = c.y; st.s = c.size; st.init = true; st.key = c.key; st.cand = c.key; }
        // commit to a new perch only once the choice has stayed the same for a moment and the scroll is calm
        if (c.key !== st.cand) { st.cand = c.key; st.candAt = now; }
        const settled = st.ss < 350 && now - st.candAt > 160;
        if (!fast && (c.key === st.key || settled || st.key === null)) t = c;
        else {
          // hold on: stay where it is on screen until the scroll settles
          // leaving the logo seat: drop out of the nav right away instead of waiting there for the scroll to stop
          if (!st.hold) st.hold = st.wasHome ? { x: mobile ? vw - 52 : Math.min(vw - 70, 140), y: Math.min(vh * 0.32, 230), size: mobile ? 44 : 54 }
            : { x: clamp(st.x, 40, vw - 40), y: clamp(st.y, 110, vh - 50), size: st.s };
          t = { key: st.key, x: st.hold.x, y: st.hold.y, size: st.hold.size, mood: 'listening', holding: true };
        }
      }
      if (!t.holding) st.hold = null;
      st.wasHome = !!t.home || (st.wasHome && !!t.holding);

      // a new target starts one flight; a target that changes mid-flight just bends the same flight
      if (t.key !== st.key) {
        st.key = t.key;
        if (!direct) {
          if (st.fl && now - st.flAt < 360) { st.fl.retarget = true; }
          else startFlight(now, t.x, t.y, { arcK: t.home ? 0.3 : t.sit ? 0.6 : 1, flip: !t.home && !t.sit && !st.play && st.ss < 20 });
        }
      }
      const px = st.x; const py = st.y;
      let hopY = 0; let angle = 0;
      if (direct) { st.fl = null; st.x = direct.x; st.y = direct.y; }
      else if (st.fl) {
        const f = st.fl; const p = Math.min(1, (now - f.t0) / f.dur); const e = ease(p);
        // the arc is part of the path, so cutting a flight short never makes the bot jump
        st.x = f.x0 + (t.x - f.x0) * e; st.y = f.y0 + (t.y - f.y0) * e - Math.sin(Math.PI * p) * f.arc;
        if (p >= 1) { st.fl = null; st.land = now; st.landAxis = 'y'; }
      } else {
        const k = reduce ? 1 : 1 - Math.exp(-dt * (t.home ? 16 : t.holding ? 5 : 9));
        st.x += (t.x - st.x) * k; st.y += (t.y - st.y) * k;
      }
      const ivx = (st.x - px) / Math.max(dt, 1e-3); const ivy = (st.y - py) / Math.max(dt, 1e-3);
      st.vx += (ivx - st.vx) * Math.min(1, dt * 14); st.vy += (ivy - st.vy) * Math.min(1, dt * 14);
      st.s += (t.size - st.s) * (reduce ? 1 : 1 - Math.exp(-dt * 6));
      const s = st.s; const speed = Math.hypot(st.vx, st.vy);

      // jump (click or poke), landing / impact squash, idle bob; a spin always runs to the end
      let sx = 1; let sy = 1;
      if (!reduce) {
        const jt = (now - st.jump) / 620;
        if (jt >= 0 && jt < 1) hopY -= Math.sin(Math.PI * jt) * s * 0.7 * st.jumpP;
        if (st.rot) { const q = (now - st.rot.t0) / st.rot.dur; if (q >= 1) st.rot = null; else angle += st.rot.dir * 360 * ease(q); }
        const lt = (now - st.land) / 380;
        if (lt >= 0 && lt < 1) { const q = Math.sin(Math.PI * lt) * (1 - lt) * 0.3; if (st.landAxis === 'x') { sx = 1 - q; sy = 1 + q; } else { sx = 1 + q; sy = 1 - q; } }
        if (!st.fl && !t.home && !t.sit && speed < 60) { hopY += Math.sin(now / 420) * Math.max(2, s * 0.035); angle += Math.sin(now / 900) * 3; }
        if (t.holding) angle += clamp((y > st.sy0 ? 1 : -1) * Math.min(1, st.ss / 3000) * 6, -6, 6);
        const stretch = Math.min(0.08, speed / 8000); sx *= 1 - stretch; sy *= 1 + stretch;
      }
      st.sy0 = y;
      const lean = reduce ? 0 : clamp(st.vx * 0.016, -16, 16);
      const rot = lean + angle;
      const X0 = st.x - s / 2; const Y0 = st.y - s / 2 + hopY;
      // read first (where the black things are), write after: no forced layout in the middle of a frame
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
      node.style.transform = `translate3d(${X0.toFixed(2)}px, ${Y0.toFixed(2)}px, 0)`;
      node.style.width = node.style.height = `${s.toFixed(2)}px`;
      svg.current.style.transform = `rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

      if (rects !== clipKey) { clipKey = rects; clip.current.innerHTML = rects; }
      const k = 120 / s; const ox = s * 0.5; const oy = s * 0.62;
      clip.current.setAttribute('transform', `scale(${k}) translate(${ox} ${oy}) scale(${1 / sx} ${1 / sy}) rotate(${-rot}) translate(${-ox} ${-oy})`);
      node.classList.toggle('is-neon', cover > 0.45);
      node.classList.toggle('is-home', !!t.home);
      root.classList.toggle('bot-away', !t.home || Math.hypot(t.x - st.x, t.y - st.y + hopY) > 14);

      // face: look where it flies, at what it is about to hit, where the section points, or at the pointer
      const flying = !!st.fl || speed > 160;
      const jumping = now - st.jump < 900;
      const mood = jumping ? 'happy' : (flying && !direct) || t.holding ? 'listening' : t.mood;
      if (mood !== st.mood) { st.mood = mood; face.setMood(mood); }
      if (flying && !direct) { const d = speed || 1; face.lookAt((st.vx / d) * 0.9, (st.vy / d) * 0.6); st.steered = true; }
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
    // one loop with the smooth scroll: GSAP's ticker runs Lenis first (it is added with priority), then the bot,
    // so the bot always measures the page after this frame's scroll, never a frame behind
    gsap.ticker.add(tick);
    // expose a little state for tests
    node._st = st;
    return () => {
      gsap.ticker.remove(tick); ro.disconnect(); mo.disconnect(); stopLook(); face.destroy(); root.classList.remove('bot-away');
      removeEventListener('pointermove', moved); document.removeEventListener('pointerover', over); document.removeEventListener('pointerout', out); document.removeEventListener('pointerdown', click);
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
