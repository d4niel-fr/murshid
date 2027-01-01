import { useEffect, useRef, useState } from 'react';
import type { Localise } from '../../Presence';
import { Pause, Play } from '../glyphs';
import poster from '../../../../../apps/web/public/classroom/poster.webp';

type Engine = ReturnType<typeof import('@/components/classroom/machine').buildMachine>;

// The original classroom machine and its matching, pre-rendered still share one footprint.
// A browser without WebGL can take the same tour and use all of the chat controls.
export function SchoolScene({ l, light, tour }: { l: Localise; light: boolean; tour: () => void }) {
  const surface = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [available, setAvailable] = useState(true);
  const [ready, setReady] = useState(false);
  const settings = useRef({ paused, light });
  useEffect(() => {
    settings.current = { paused, light };
    engine.current?.night(!light);
    engine.current?.pause(paused || document.hidden);
  }, [paused, light]);
  useEffect(() => {
    const node = surface.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const prefer = () => pause(motion.matches);
    const visibility = () => engine.current?.pause(settings.current.paused || document.hidden);
    const fallback = () => {
      setReady(false);
      setAvailable(false);
      engine.current?.dispose();
      engine.current = null;
    };
    let closed = false;
    const start = window.setTimeout(async () => {
      try {
        if (!node.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })) {
          fallback();
          return;
        }
        const { buildMachine } = await import('@/components/classroom/machine');
        if (closed) return;
        const machine = buildMachine(node, settings.current.paused);
        engine.current = machine;
        machine.night(!settings.current.light);
        visibility();
        setReady(true);
      } catch {
        if (!closed) fallback();
      }
    }, 150);
    motion.addEventListener('change', prefer);
    document.addEventListener('visibilitychange', visibility);
    node.addEventListener('webglcontextlost', fallback);
    return () => {
      closed = true;
      window.clearTimeout(start);
      motion.removeEventListener('change', prefer);
      document.removeEventListener('visibilitychange', visibility);
      node.removeEventListener('webglcontextlost', fallback);
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);
  const control = paused ? l('Play animation', 'تشغيل الحركة') : l('Pause animation', 'إيقاف الحركة');
  return (
    <div className="school-scene" dir="ltr">
      <div
        className="school-world"
        onPointerMove={(e) => {
          const bounds = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - bounds.left) / bounds.width) * 2 - 1;
          const y = ((e.clientY - bounds.top) / bounds.height) * 2 - 1;
          engine.current?.aim(x, y, x < -0.29 ? 0 : 1);
        }}
        onPointerLeave={() => engine.current?.leave()}
      >
        {!ready && <img src={poster} alt="" fetchPriority="high" />}
        <canvas ref={surface} aria-hidden="true" />
        <button
          className="school-meet"
          aria-label={l('Meet Murshid on the guided tour', 'تعرّف على مرشد في جولة')}
          onPointerEnter={() => engine.current?.greet()}
          onFocus={() => engine.current?.greet()}
          onClick={tour}
        />
      </div>
      {available && ready && (
        <button className="scene-control" aria-label={control} title={control} onClick={() => pause(!paused)}>
          {paused ? <Play tone="ivory" size={18} /> : <Pause tone="ivory" size={18} />}
        </button>
      )}
    </div>
  );
}
