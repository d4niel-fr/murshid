// The Murshid bot, ported from apps/web/src/components/mascot/bot-face.ts (same geometry, plain JS):
// one solid head and two capsule eyes laid out on a 3D sphere, so a head turn slides and foreshortens the eyes.

const rotY = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
const rotX = ([x, y, z], a) => [x, y * Math.cos(a) + z * Math.sin(a), -y * Math.sin(a) + z * Math.cos(a)];
const rotZ = ([x, y, z], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];

function capsule(e, open) {
  const L = e.len * open; const w = e.thick / 2; const half = L / 2;
  if (L < 1e-4) return Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [Math.cos(a) * w, Math.sin(a) * w]; });
  const S = 10; const spine = []; const tang = [];
  for (let i = 0; i <= S; i++) {
    const t = -1 + (2 * i) / S;
    spine.push([e.bend * half * (1 - t * t), t * half]);
    const dx = e.bend * half * (-2 * t); const dy = half; const n = Math.hypot(dx, dy) || 1;
    tang.push([dx / n, dy / n]);
  }
  const left = []; const right = [];
  for (let i = 0; i <= S; i++) { const [sx, sy] = spine[i]; const [tx, ty] = tang[i]; left.push([sx - ty * w, sy + tx * w]); right.push([sx + ty * w, sy - tx * w]); }
  const cap = (c, t, from) => { const out = []; const base = Math.atan2(t[1], t[0]); for (let k = 1; k < 8; k++) { const a = base + from - (k / 8) * Math.PI; out.push([c[0] + Math.cos(a) * w, c[1] + Math.sin(a) * w]); } return out; };
  return [...left, ...cap(spine[S], tang[S], Math.PI / 2), ...right.reverse(), ...cap(spine[0], [-tang[0][0], -tang[0][1]], Math.PI / 2)];
}

function eyePoints(e, p, cx, cy, r) {
  const ct = Math.cos(e.tilt); const st = Math.sin(e.tilt);
  return capsule(e, p.open).map(([x, y]) => {
    const a = x * ct - y * st; const b = x * st + y * ct; const d = Math.hypot(a, b);
    let q = d < 1e-6 ? [0, 0, 1] : [(a / d) * Math.sin(d), (b / d) * Math.sin(d), Math.cos(d)];
    q = rotY(rotX(q, e.v), e.u);
    q = rotZ(rotX(rotY(q, p.yaw), p.pitch), p.roll);
    return [cx + q[0] * r, cy - q[1] * r];
  });
}

function smooth(pts) {
  const n = pts.length; const mid = (i) => { const a = pts[i % n]; const b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const m0 = mid(0); let d = `M${m0[0].toFixed(2)} ${m0[1].toFixed(2)}`;
  for (let i = 1; i <= n; i++) { const c = pts[i % n]; const m = mid(i); d += `Q${c[0].toFixed(2)} ${c[1].toFixed(2)} ${m[0].toFixed(2)} ${m[1].toFixed(2)}`; }
  return d + 'Z';
}

export const CX = 60, CY = 60, R = 46;
export const eyePaths = (p) => [smooth(eyePoints(p.eyes[0], p, CX, CY, R)), smooth(eyePoints(p.eyes[1], p, CX, CY, R))];

const BASE = { u: 0.17, v: 0.08, len: 0.28, thick: 0.21, tilt: 0, bend: 0 };
const pair = (e, mirror = true) => [{ ...e, u: -e.u, tilt: mirror ? -e.tilt : e.tilt, bend: mirror ? -e.bend : e.bend }, { ...e }];

export function moodPose(mood) {
  const b = BASE;
  switch (mood) {
    case 'happy': return { yaw: 0, pitch: 0.05, roll: 0, open: 1, eyes: pair({ ...b, u: 0.24, len: 0.29, thick: 0.115, tilt: Math.PI / 2, bend: 0.5, v: b.v + 0.03 }, false) };
    case 'thinking': return { yaw: 0.36, pitch: 0.27, roll: -0.05, open: 1, eyes: pair({ ...b, len: b.len * 0.9, thick: b.thick * 0.94 }) };
    case 'listening': return { yaw: 0, pitch: 0.05, roll: 0.08, open: 1, eyes: pair({ ...b, len: b.len * 1.12, thick: b.thick * 1.08 }) };
    case 'sleepy': return { yaw: 0, pitch: -0.1, roll: 0, open: 1, eyes: pair({ ...b, u: 0.2, len: 0.2, thick: 0.08, tilt: Math.PI / 2, bend: -0.1, v: b.v - 0.03 }, false) };
    default: return { yaw: 0, pitch: 0, roll: 0, open: 1, eyes: pair({ ...b }) };
  }
}

export function mix(a, b, t) {
  const l = (x, y) => x + (y - x) * t;
  const e = (x, y) => ({ u: l(x.u, y.u), v: l(x.v, y.v), len: l(x.len, y.len), thick: l(x.thick, y.thick), tilt: l(x.tilt, y.tilt), bend: l(x.bend, y.bend) });
  return { yaw: l(a.yaw, b.yaw), pitch: l(a.pitch, b.pitch), roll: l(a.roll, b.roll), open: l(a.open, b.open), eyes: [e(a.eyes[0], b.eyes[0]), e(a.eyes[1], b.eyes[1])] };
}

export function dist(a, b) {
  let d = Math.abs(a.yaw - b.yaw) + Math.abs(a.pitch - b.pitch) + Math.abs(a.roll - b.roll) + Math.abs(a.open - b.open);
  for (let i = 0; i < 2; i++) { const x = a.eyes[i]; const y = b.eyes[i]; d += Math.abs(x.len - y.len) + Math.abs(x.thick - y.thick) + Math.abs(x.tilt - y.tilt) + Math.abs(x.bend - y.bend) + Math.abs(x.u - y.u) + Math.abs(x.v - y.v); }
  return d;
}

// A live face: mood, where it looks (-1..1), blinking. Writes the two eye paths only while something changes.
export function createFace(eyeA, eyeB, { reduce = false } = {}) {
  const st = { mood: 'idle', cur: moodPose('idle'), look: { x: 0, y: 0 }, blink: 0, frame: 0, last: 0, alive: true };
  const draw = (p) => { const [a, b] = eyePaths(p); eyeA.setAttribute('d', a); eyeB.setAttribute('d', b); };
  const goal = (now) => {
    const p = moodPose(st.mood);
    const t = { ...p, yaw: p.yaw + st.look.x * 0.6, pitch: p.pitch - st.look.y * 0.42, roll: p.roll + st.look.x * 0.06 };
    if (now < st.blink && st.mood !== 'happy' && st.mood !== 'sleepy') t.open = 0.08;
    return t;
  };
  const step = (now) => {
    st.frame = 0; const dt = Math.min(0.05, (now - (st.last || now)) / 1000); st.last = now;
    const g = goal(now);
    st.cur = mix(st.cur, g, 1 - Math.exp(-dt * (now < st.blink ? 38 : 10)));
    draw(st.cur);
    if (now < st.blink + 160 || dist(st.cur, g) > 0.002) st.frame = requestAnimationFrame(step); else st.last = 0;
  };
  const kick = () => { if (reduce) { st.cur = goal(0); draw(st.cur); return; } if (!st.frame && st.alive) st.frame = requestAnimationFrame(step); };
  draw(st.cur);
  let timer;
  const blinkLoop = () => { timer = setTimeout(() => { st.blink = performance.now() + 120; kick(); blinkLoop(); }, 2400 + Math.random() * 3600); };
  if (!reduce) blinkLoop();
  return {
    setMood(m) { if (m !== st.mood) { st.mood = m; kick(); } },
    lookAt(x, y) { st.look = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) }; kick(); },
    destroy() { st.alive = false; clearTimeout(timer); cancelAnimationFrame(st.frame); },
  };
}
