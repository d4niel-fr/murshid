'use client';
import { useEffect, useId, useRef } from 'react';
import './companion.css';

export type Mood = 'idle' | 'reading' | 'checking' | 'happy' | 'quiet';

export function Companion({
  size = 36,
  mood = 'idle',
  watch = true,
}: {
  size?: number;
  mood?: Mood;
  watch?: boolean;
}) {
  const seed = 'face' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const face = ref.current;
    if (!face || !watch) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let x = 0,
      y = 0,
      targetX = 0,
      targetY = 0;
    function draw() {
      frame = 0;
      if (!face || motion.matches) return;
      x += (targetX - x) * 0.18;
      y += (targetY - y) * 0.18;
      face.style.setProperty('--look-x', x.toFixed(2) + 'px');
      face.style.setProperty('--look-y', y.toFixed(2) + 'px');
      face.style.setProperty('--tilt', (x * 0.96).toFixed(2) + 'deg');
      if (Math.abs(x - targetX) + Math.abs(y - targetY) > 0.03) frame = requestAnimationFrame(draw);
    }
    function look(e: PointerEvent) {
      if (!face || motion.matches) return;
      const b = face.getBoundingClientRect();
      if (!b.width) return;
      const dx = e.clientX - (b.left + b.width * 0.5),
        dy = e.clientY - (b.top + b.height * 0.5);
      const k = Math.max(120, Math.hypot(dx, dy));
      targetX = (dx / k) * 6;
      targetY = (dy / k) * 4.5;
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function reset() {
      targetX = targetY = 0;
      if (!frame) frame = requestAnimationFrame(draw);
    }
    window.addEventListener('pointermove', look, { passive: true });
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('pointermove', look);
      window.removeEventListener('blur', reset);
      cancelAnimationFrame(frame);
    };
  }, [watch]);
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className="murshid-face"
      data-mood={mood}
      ref={ref}
    >
      <defs>
        <linearGradient id={seed + '-band'} x2=".2" y2="1">
          <stop stopColor="#ffd297" />
          <stop offset=".44" stopColor="#f3a068" />
          <stop offset="1" stopColor="#be5933" />
        </linearGradient>
        <radialGradient id={seed + '-shell'} cx=".37" cy=".23" r=".82">
          <stop stopColor="#4f5053" />
          <stop offset=".52" stopColor="#262629" />
          <stop offset="1" stopColor="#101012" />
        </radialGradient>
      </defs>
      <g className="mf-tilt">
        <path
          d="M9 43C9 22 20 8 40 8C60 8 71 22 71 43"
          stroke={'url(#' + seed + '-band)'}
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
        />
        <g className="mf-body">
          <path
            d="M11 45C11 24 24 16 40 16S69 25 69 45C69 62 58 70 40 70S11 61 11 45Z"
            fill={'url(#' + seed + '-shell)'}
            stroke="#77767c"
            strokeWidth="1.5"
          />
          <path d="M18 45C18 32 25 28 40 28S62 33 62 45C62 57 54 61 40 61S18 57 18 45" fill="#101013" />
          <path
            d="M21 29Q25 22 34 21"
            stroke="#ffffff"
            opacity=".28"
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <g className="mf-gaze" fill="#ffdda4" stroke="#ffdda4" strokeLinecap="round">
            <g className="mf-eyes" stroke="none">
              <rect x="29.5" y="37.5" width="5.8" height="13" rx="2.9" />
              <rect x="44.7" y="37.5" width="5.8" height="13" rx="2.9" />
            </g>
            <path className="mf-joy" d="M27 46q5-9 10 0m6 0q5-9 10 0" fill="none" strokeWidth="4.4" />
            <g className="mf-scan" stroke="none">
              {[0, 1, 2].map((i) => (
                <circle key={i} cx={31 + i * 9} cy={44} r="2.8" />
              ))}
            </g>
          </g>
        </g>
        <g fill={'url(#' + seed + '-band)'}>
          <rect x="3" y="33" width="12" height="24" rx="6" />
          <rect x="65" y="33" width="12" height="24" rx="6" />
        </g>
        <g stroke="#7e3c2b" strokeLinecap="round" strokeWidth="2" opacity=".6">
          <path d="M11 40v10" />
          <path d="M69 40v10" />
        </g>
      </g>
    </svg>
  );
}
