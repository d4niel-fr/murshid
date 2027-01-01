import { voiceBytes } from '@/lib/manager-ai';

export const seconds = 20;
const maxBytes = seconds * 16000 * 2;
export const limit = 260;

export function combineDraft(value: string, words: string) {
  const draft = [value.trimEnd(), words.trim()].filter(Boolean).join(' ');
  // A clipped instruction could change a time or drop a constraint. Make a
  // long transcript editable and block sending until the user shortens it.
  return draft;
}

export async function transcribe(pcm: ArrayBuffer, signal: AbortSignal, send = fetch) {
  if (pcm.byteLength > maxBytes) throw Error('size');
  if (pcm.byteLength < 6400 || pcm.byteLength % 2) throw Error('empty');
  const response = await send('/api/judge', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/octet-stream' },
    cache: 'no-store',
    redirect: 'error',
    body: pcm,
    signal,
  });
  if (!response.ok)
    throw Error(response.status === 429 ? 'limit' : response.status === 400 ? 'empty' : 'service');
  const result = await response.json();
  if (
    result?.source !== 'transcript' ||
    typeof result.text !== 'string' ||
    !result.text.trim() ||
    result.text.length > 2048
  )
    throw Error('service');
  return result.text.trim();
}

export async function transcribeClip(clip: Blob, signal: AbortSignal, recorded: boolean) {
  const pcm = await voiceBytes(clip);
  signal.throwIfAborted();
  // Browser recording containers sometimes include encoder padding.
  return transcribe(recorded ? pcm.slice(0, maxBytes) : pcm, signal);
}

export async function capture(signal: AbortSignal, ready: (stream: MediaStream, finish: () => void) => void) {
  if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) throw Error('microphone');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 }, video: false });
  const release = () => stream.getTracks().forEach((track) => track.stop());
  try {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    return await new Promise<Blob>((resolve, reject) => {
      const stop = () => {
        if (recorder.state === 'recording') recorder.stop();
      };
      const abort = () => {
        stop();
        release();
        reject(Error('cancelled'));
      };
      const timer = window.setTimeout(stop, seconds * 1000);
      const cleanup = () => {
        window.clearTimeout(timer);
        signal.removeEventListener('abort', abort);
      };
      signal.addEventListener('abort', abort, { once: true });
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => {
        cleanup();
        reject(Error('microphone'));
      };
      recorder.onstop = () => {
        cleanup();
        resolve(new Blob(chunks, { type: recorder.mimeType }));
      };
      try {
        recorder.start();
        ready(stream, stop);
      } catch (e) {
        cleanup();
        reject(e);
      }
    });
  } finally {
    release();
  }
}
