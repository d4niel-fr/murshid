import { useEffect, useRef, useState } from 'react';
import { AudioLines, Mic, Square, X } from 'lucide-react';
import { requestAI, voiceBytes } from '@/lib/manager-ai';
import { useDesk } from './workspace-kit';

function Wave({ stream }: { stream: MediaStream }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!window.AudioContext) return;
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    const source = ctx.createMediaStreamSource(stream);
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const context = canvas.current?.getContext('2d');
    let frame = 0;
    const draw = () => {
      if (!context || !canvas.current) return;
      analyser.getByteTimeDomainData(data);
      context.clearRect(0, 0, 144, 60);
      context.fillStyle = getComputedStyle(canvas.current).color;
      for (let i = 0; i < 24; i++) {
        let level = 0;
        for (let j = 0; j < 40; j++) level = Math.max(level, Math.abs(data[i * 40 + j] - 128));
        const height = Math.min(58, 4 + level * 1.6);
        context.fillRect(i * 6, 30 - height / 2, 4, height);
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      void ctx.close();
    };
  }, [stream]);
  return <canvas aria-hidden="true" ref={canvas} width={144} height={60} />;
}

export default function VoiceTyping({
  code,
  disabled,
  onText,
  onBusy,
  onError,
}: {
  code: string;
  disabled: boolean;
  onText: (text: string) => void;
  onBusy: (value: boolean) => void;
  onError: (reason: string) => void;
}) {
  const { l } = useDesk();
  const [state, set] = useState<'idle' | 'starting' | 'recording' | 'transcribing'>('idle');
  const mic = useRef<MediaStream | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);
  function cancel() {
    active.current?.abort();
    active.current = null;
    mic.current = null;
    set('idle');
    onBusy(false);
  }
  function start() {
    const controller = new AbortController();
    active.current = controller;
    onError('');
    onBusy(true);
    return controller.signal;
  }
  async function transcribe(blob: Blob, signal: AbortSignal) {
    set('transcribing');
    try {
      const pcm = await voiceBytes(blob);
      if (signal.aborted) return;
      const { text } = await requestAI(code, pcm, signal);
      if (!signal.aborted) onText(text);
    } catch (e) {
      if (!signal.aborted) onError(e instanceof Error ? e.message : 'audio');
    } finally {
      if (!signal.aborted) cancel();
    }
  }
  const stop = useRef<() => void>(() => {});
  async function record() {
    const signal = start();
    set('starting');
    try {
      if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) throw Error();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (signal.aborted) return release();
      signal.addEventListener('abort', release, { once: true });
      const recorder = new MediaRecorder(stream);
      const pieces: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) pieces.push(e.data);
      };
      recorder.onerror = () => {
        if (!signal.aborted) {
          cancel();
          onError('mic');
        }
      };
      stop.current = () => {
        if (recorder.state === 'recording') recorder.stop();
      };
      recorder.onstop = () => {
        clearTimeout(timer);
        release();
        if (!signal.aborted) void transcribe(new Blob(pieces, { type: recorder.mimeType }), signal);
      };
      recorder.start();
      const timer = window.setTimeout(stop.current, 44000);
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          stop.current();
        },
        { once: true },
      );
      mic.current = stream;
      set('recording');
    } catch {
      if (!signal.aborted) {
        cancel();
        onError('mic');
      }
    }
  }
  if (state !== 'idle')
    return (
      <div className="voice-tools">
        {state === 'recording' && mic.current && <Wave stream={mic.current} />}
        <span role="status">
          {state === 'recording'
            ? l('Recording…', 'جارٍ التسجيل…')
            : state === 'starting'
              ? l('Waiting for microphone…', 'بانتظار الميكروفون…')
              : l('Transcribing…', 'جارٍ تحويل الصوت…')}
        </span>
        {state === 'recording' && (
          <button type="button" onClick={() => stop.current()}>
            <Square size={14} />
            {l('Stop and transcribe', 'أوقف وحوّل إلى نص')}
          </button>
        )}
        <button
          type="button"
          className="icon"
          onClick={cancel}
          aria-label={l('Cancel voice typing', 'إلغاء الإملاء')}
        >
          <X />
        </button>
      </div>
    );
  return (
    <div className="voice-tools">
      <button
        type="button"
        className="icon"
        aria-label={l('Voice typing', 'إملاء صوتي')}
        title={l('Voice typing', 'إملاء صوتي')}
        disabled={disabled}
        onClick={record}
      >
        <Mic size={16} />
      </button>
      <button
        type="button"
        className="icon"
        title={l('Audio file', 'ملف صوتي')}
        aria-label={l('Audio file', 'ملف صوتي')}
        disabled={disabled}
        onClick={() => upload.current?.click()}
      >
        <AudioLines size={16} />
      </button>
      <input
        ref={upload}
        type="file"
        hidden
        accept="audio/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file && !disabled) void transcribe(file, start());
        }}
      />
    </div>
  );
}
