// Public endpoint only. The OpenAI credential stays inside Supabase.
export const managerEndpoint = 'https://npunoxlmsdmrvdqtonjp.supabase.co/functions/v1/manager-ai';
export type Mode = 'auto' | 'quick' | 'plan';
export type Turn = { role: 'user' | 'assistant'; content: string };

export function routeMessage(mode: Mode, text: string) {
  if (mode !== 'auto') return mode;
  return text.length > 160 ||
    /\b(plan|schedule|balance|prioriti[sz]e|compare|split|rearrange|deadlines?|conflicts?)\b|خطة|جدول|أقسّم|أقسم|وزع|تعارض|أولوية|رتب|أرتب/i.test(
      text,
    )
    ? 'plan'
    : 'quick';
}

// Local commands must not capture open-ended questions merely because they mention a plan.
export function isPlanLookup(text: string) {
  return /^(?:what[’']?s next|what is next|next|(?:show (?:me )?)?(?:my |today[’']s )?(?:plan|schedule|next session)|when is my next session|ما التالي|التالي|خطتي|جدولي|متى جلستي التالية)[?.!؟]*$/i.test(
    text.trim(),
  );
}

export async function requestAI(code: string, data: object | ArrayBuffer, signal?: AbortSignal) {
  const voice = data instanceof ArrayBuffer;
  const deadline = AbortSignal.timeout(32000);
  const res = await fetch(managerEndpoint, {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + code,
      'Content-Type': voice ? 'application/octet-stream' : 'application/json',
    },
    body: voice ? data : JSON.stringify(data),
    signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
  });
  const out = await res.json();
  if (!res.ok) throw Error(out.error || 'unavailable');
  return out;
}

// Decode on-device. Only 16 kHz mono PCM goes over the network, without file metadata.
export async function voiceBytes(clip: Blob) {
  if (!clip.size || clip.size > 8_000_000) throw Error('size');
  const context = new OfflineAudioContext(1, 1, 16000);
  const decoded = await context.decodeAudioData(await clip.arrayBuffer());
  if (decoded.duration > 45) throw Error('size');
  if (decoded.duration < 0.2) throw Error('empty');
  const pcm = new ArrayBuffer(decoded.length * 2);
  const view = new DataView(pcm);
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
  let peak = 0;
  for (let i = 0; i < decoded.length; i++) {
    let value = 0;
    for (const samples of channels) value += samples[i];
    value = Math.max(-1, Math.min(1, value / channels.length));
    peak = Math.max(peak, Math.abs(value));
    view.setInt16(i * 2, value * 32767, true);
  }
  if (peak < 0.001) throw Error('empty');
  return pcm;
}
