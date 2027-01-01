'use client';

import { useEffect, useRef } from 'react';
import cues from '../../art/mascot/cues.json';
import peach from '../../art/mascot/peach.webp';
import peachStills from '../../art/mascot/peach-stills.webp';
import lime from '../../art/mascot/lime.webp';
import limeStills from '../../art/mascot/lime-stills.webp';
import './mascot.css';

export type MascotMood = keyof typeof cues.clips;
export type MascotVariant = 'peach' | 'lime';
export type MascotProps = {
  mood?: MascotMood;
  variant?: MascotVariant;
  size?: number;
  className?: string;
  still?: boolean;
};

const atlases = { peach, lime };
const stills = { peach: peachStills, lime: limeStills };
const decoded = new Map<MascotVariant, Promise<HTMLImageElement>>();
const frameMs = 1000 / cues.fps;

// Each look is decoded once, even when the motion study shows several moods.
function atlas(variant: MascotVariant) {
  const existing = decoded.get(variant);
  if (existing) return existing;
  const image = new Image();
  image.src = atlases[variant];
  const ready = image.decode().then(() => image);
  decoded.set(variant, ready);
  return ready;
}

export function Mascot({
  mood = 'idle',
  variant = 'peach',
  size = 104,
  className,
  still = false,
}: MascotProps) {
  const surface = useRef<HTMLCanvasElement>(null);
  const current = useRef<number | null>(null);
  const appeared = useRef(false);
  const poster = Object.keys(cues.clips).indexOf(mood);

  useEffect(() => {
    const canvas = surface.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    if (still) {
      canvas.removeAttribute('data-live');
      current.current = null;
      return;
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const clip = cues.clips[mood];
    let inView = false;
    let timer = 0;
    let request = 0;

    function sync() {
      if (!canvas || !ctx) return;
      window.clearTimeout(timer);
      const ticket = ++request;
      if (!inView || document.hidden || motion.matches) {
        canvas.removeAttribute('data-live');
        current.current = null;
        return;
      }

      atlas(variant)
        .then((image) => {
          if (ticket !== request) return;
          const prior = current.current;
          // A newly mounted confirmation should nod once. Returning to a
          // backgrounded tab should leave the confirmation settled.
          const opening = mood === 'saved' && !appeared.current ? clip.entry : [];
          const intro = prior === null ? opening : [...cues.release[prior], ...clip.entry];
          appeared.current = true;
          const offset = prior === null ? Math.max(0, clip.loop.indexOf(clip.poster)) : 0;
          const started = performance.now();
          const pose = (step: number) =>
            intro[step] ?? clip.loop[(step - intro.length + offset) % clip.loop.length];

          // Draw whole Cycles frames at integer pixel coordinates. Sleep through
          // holds, including the final saved pose. No per-frame React updates.
          function paint() {
            if (request !== ticket || !canvas || !ctx) return;
            const step = Math.floor((performance.now() - started) / frameMs);
            const index = pose(step);
            const { size: tile, columns } = cues;
            ctx.clearRect(0, 0, tile, tile);
            ctx.drawImage(
              image,
              (index % columns) * tile,
              Math.floor(index / columns) * tile,
              tile,
              tile,
              0,
              0,
              tile,
              tile,
            );
            current.current = index;
            canvas.setAttribute('data-live', '');
            let next = step + 1;
            const end = Math.max(step, intro.length) + clip.loop.length;
            while (next <= end && pose(next) === index) next++;
            if (next > end) return;
            timer = window.setTimeout(paint, Math.ceil(started + next * frameMs - performance.now()));
          }
          paint();
        })
        .catch(() => {
          // A static expression stays visible if this browser cannot decode the sheet.
          if (ticket === request) canvas.removeAttribute('data-live');
        });
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      request++;
      window.clearTimeout(timer);
      observer.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [variant, mood, still]);

  return (
    <span
      aria-hidden="true"
      className={['clay-mascot', className].filter(Boolean).join(' ')}
      data-mood={mood}
      data-variant={variant}
      style={{ width: size, height: size }}
    >
      <canvas key={variant} ref={surface} width={cues.size} height={cues.size} />
      <img
        alt=""
        draggable={false}
        src={stills[variant]}
        style={{ left: -(poster % 4) * 100 + '%', top: -Math.floor(poster / 4) * 100 + '%' }}
      />
    </span>
  );
}
