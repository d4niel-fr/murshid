import { useEffect, useRef, useState } from 'react';
import { AudioLines, Check, X } from '../glyphs';
import { ClayIconButton } from '../controls';
import type { Localise } from '../../Presence';
import { capture, seconds, transcribeClip } from './voice-input';

export type VoiceFailure = 'microphone' | 'size' | 'empty' | 'limit' | 'service';
type Phase = 'starting' | 'recording' | 'ready' | 'working';

function Level({ stream }: { stream: MediaStream }) {
  const wave = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = wave.current;
    const pen = canvas?.getContext('2d');
    if (!canvas || !pen || !window.AudioContext) return;
    const context = new AudioContext();
    const input = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    input.connect(analyser);
    const values = new Uint8Array(analyser.fftSize);
    const bars: number[] = Array(48).fill(0);
    pen.fillStyle = getComputedStyle(canvas).color;
    const timer = window.setInterval(() => {
      analyser.getByteTimeDomainData(values);
      let peak = 0;
      for (const value of values) peak = Math.max(peak, Math.abs(value - 128));
      bars.shift();
      bars.push(peak);
      pen.clearRect(0, 0, 384, 64);
      bars.forEach((v, i) => {
        const h = Math.min(60, 5 + v * 1.8);
        pen.fillRect(i * 8, (64 - h) / 2, 5, h);
      });
    }, 75);
    return () => {
      window.clearInterval(timer);
      input.disconnect();
      void context.close();
    };
  }, [stream]);
  return <canvas className="dictation-level" ref={wave} width={384} height={64} aria-hidden="true" />;
}

export function Dictation({
  l,
  file,
  finish,
  fail,
  cancel,
}: {
  l: Localise;
  file?: File;
  finish: (text: string) => void;
  fail: (why: VoiceFailure) => void;
  cancel: () => void;
}) {
  const [phase, setPhase] = useState<Phase>(file ? 'ready' : 'starting');
  const [stream, setStream] = useState<MediaStream>();
  const [elapsed, setElapsed] = useState(0);
  const input = useRef<Blob | undefined>(file);
  const stop = useRef<() => void>(undefined);
  const controller = useRef<AbortController | null>(null);
  const confirmed = useRef(false);
  const latest = useRef({ cancel, fail, finish });
  latest.current = { cancel, fail, finish };
  async function convert(blob: Blob, signal: AbortSignal) {
    if (signal.aborted) return;
    setPhase('working');
    const deadline = window.setTimeout(() => {
      controller.current?.abort();
      latest.current.fail('service');
    }, 21000);
    const clear = () => window.clearTimeout(deadline);
    signal.addEventListener('abort', clear, { once: true });
    try {
      const words = await transcribeClip(blob, signal, !file);
      if (!signal.aborted) latest.current.finish(words);
    } catch (e) {
      if (signal.aborted) return;
      const reason = e instanceof Error ? e.message : '';
      latest.current.fail(reason === 'empty' || reason === 'limit' || reason === 'size' ? reason : 'service');
    } finally {
      clear();
      signal.removeEventListener('abort', clear);
    }
  }
  useEffect(() => {
    const control = new AbortController();
    controller.current = control;
    const { signal } = control;
    const abort = () => {
      control.abort();
      latest.current.cancel();
    };
    const hide = () => {
      if (document.hidden) abort();
    };
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        abort();
      }
    }
    window.addEventListener('pagehide', abort);
    window.addEventListener('keydown', escape, true);
    document.addEventListener('visibilitychange', hide);
    if (!file)
      void capture(signal, (mic, done) => {
        setStream(mic);
        stop.current = done;
        setPhase('recording');
      })
        .then((blob) => {
          if (signal.aborted) return;
          input.current = blob;
          setStream(undefined);
          // A timeout or disconnected mic must never transmit audio on its own.
          if (confirmed.current) void convert(blob, signal);
          else setPhase('ready');
        })
        .catch(() => {
          if (!signal.aborted) latest.current.fail('microphone');
        });
    return () => {
      control.abort();
      window.removeEventListener('pagehide', abort);
      window.removeEventListener('keydown', escape, true);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [file]);
  useEffect(() => {
    if (phase !== 'recording') return;
    const began = performance.now();
    const timer = window.setInterval(
      () => setElapsed(Math.min(seconds, Math.floor((performance.now() - began) / 1000))),
      250,
    );
    return () => window.clearInterval(timer);
  }, [phase]);
  const caption = {
    starting: l('Waiting for microphone…', 'بانتظار الميكروفون…'),
    recording: l('Listening…', 'أستمع…'),
    ready: l('Audio ready', 'الصوت جاهز'),
    working: l('Transcribing…', 'أحوّل الصوت إلى نص…'),
  }[phase];
  const action =
    phase === 'recording' ? l('Stop and transcribe', 'أوقف وحوّل إلى نص') : l('Transcribe', 'حوّل إلى نص');
  const close = l('Discard dictation', 'إلغاء الإملاء');
  return (
    <div className="clay-composer__shell dictation" data-mode={phase}>
      <ClayIconButton
        tone="secondary"
        aria-label={close}
        title={close}
        onClick={() => {
          controller.current?.abort();
          cancel();
        }}
        icon={<X size={19} />}
      />
      <span className="dictation-caption" role="status">
        {caption}
      </span>
      {phase === 'recording' && stream ? (
        <>
          <Level stream={stream} />
          <bdi dir="ltr">0:{String(elapsed).padStart(2, '0')}</bdi>
        </>
      ) : (
        <AudioLines size={22} className="dictation-audio" />
      )}
      {(phase === 'recording' || phase === 'ready') && (
        <ClayIconButton
          tone="primary"
          aria-label={action}
          title={action}
          onClick={() => {
            if (confirmed.current) return;
            confirmed.current = true;
            if (phase === 'recording') stop.current?.();
            else if (input.current && controller.current)
              void convert(input.current, controller.current.signal);
          }}
          icon={<Check size={24} />}
        />
      )}
    </div>
  );
}
