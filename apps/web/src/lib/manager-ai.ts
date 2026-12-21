// Same-origin Next development route only.
export const managerEndpoint = '/local-ai';
export type Turn = { role: 'user' | 'assistant'; content: string };

const planning =
  /\b(plan(?:ning)?|schedule|timetable|organize|organise|arrange|prioriti[sz]e|balance|compare|split|divide|rearrange|deadlines?|conflicts?|reschedule|make time|fit in|add (?:a )?task|postpone|replan|organize my|make room|work around|move|priorities)\b|خطة|خطط|جدول|أقسّم|أقسم|قسم|وزع|تعارض|أولوية|رتب|نظم|أضف مهمة/i;
// "Without changing my schedule" is a constraint on the kind of help
// requested. A tiny first step needs no schedule summary or previous draft.
export function isStartHelp(text: string) {
  const q = text.toLowerCase().replace(/[ً-ْ]/g, '');
  if (
    /(?:\b(?:i (?:only )?have|i've got|free for|spare)|عندي|معي)\s+(?:just |only )?[0-9٠-٩]+\s*(?:minutes?|mins?|دقيقة|دقائق)/.test(
      q,
    )
  )
    return false;
  if (
    /\b(?:reschedule|move|postpone|deadline|when is|what(?:'s| is) due|how much time|what time)\b|متى|موعد تسليم|أجل /.test(
      q,
    )
  )
    return false;
  return /\b(?:(?:tiny|small|easy|simple|one|quick) (?:first )?step|first (?:tiny |small |simple )?step|help me (?:get started|begin)|how (?:do|can) i (?:get started|begin)|where (?:do|can|should) i (?:begin|start))\b|خطوة (?:بسيطة|صغيرة|واحدة|أولى)|أول خطوة|كيف أبدأ/.test(
    q,
  );
}
export function routeMessage(text: string, history: Turn[] = []) {
  if (isStartHelp(text)) return 'quick';
  const followUp =
    /\b(instead|actually|make it|what if|shorter|earlier|later|change it|only|more time)\b|بدلا|فقط|أقل|بدل|غيرها|وماذا/i.test(
      text,
    );
  const previous = history.filter((t) => t.role === 'user').at(-1);
  return text.length > 160 || planning.test(text) || (followUp && previous && planning.test(previous.content))
    ? 'plan'
    : 'quick';
}

// The dev proxy builds the request, so the browser cannot force a model or send extra data fields.
export function upstreamMessage(q: Record<string, unknown>) {
  if (q.check === true) return { check: true };
  const { role, message, history, context } = q;
  if (
    typeof role !== 'string' ||
    !['student', 'teacher', 'admin'].includes(role) ||
    typeof message !== 'string' ||
    !message.trim() ||
    message.length > 750 ||
    !Array.isArray(history) ||
    history.length > 4 ||
    history.some(
      (t) =>
        !t ||
        !['user', 'assistant'].includes(t.role) ||
        typeof t.content !== 'string' ||
        t.content.length > 1000,
    )
  )
    return;
  const mode = routeMessage(message, history);
  if (role === 'student' && isStartHelp(message))
    return {
      role,
      mode,
      message,
      history: [
        {
          role: 'user',
          content:
            'The student wants one small way to begin. Give one concrete action in a short sentence in their language. No scheduling, times, changes, answers to homework or control tokens.',
        },
      ],
    };
  const turns = history.slice(-2).map(({ role, content }) => ({ role, content }));
  const fields =
    role === 'student'
      ? ['focusMinutes', 'totalMinutes', 'openCount', 'shortfall', 'deadlines', 'plannedByDay']
      : ['groupSize', 'sharedCount', 'minutes', 'fitsByDay', 'riskCount'];
  const safe = (v: unknown): boolean =>
    (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) ||
    (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) ||
    (Array.isArray(v) && v.length <= 7 && v.every(safe));
  const summary = Object.fromEntries(
    Object.entries(context ?? {}).filter(([k, v]) => fields.includes(k) && safe(v)),
  );
  const brief =
    role === 'student'
      ? 'Anonymous data: deadlines rows are [date,due minute after midnight,minutes left]. plannedByDay starts today. shortfall is unscheduled minutes.'
      : 'Anonymous data: fitsByDay counts shared estimates sufficient for minutes, starting today. Other estimates are unknown. Never infer private availability.';
  const draft =
    role === 'student' && mode === 'plan'
      ? ' If asked to create a NEW personal study plan or split work on named tasks, give a brief suggestion, then append [[PLAN]] and only a JSON array of 1-4 rows [short task title, work minutes (5-600), due days from today (0-30), due minute after midnight]. Example [[PLAN]][["History",20,1,1200]]. Default deadline tomorrow 20:00 GST. Exclude breaks. No duplicates, advice-only drafts or actual changes. The local scheduler verifies times.'
      : '';
  const policy =
    role === 'student'
      ? ' For existing schedule or feasibility questions reply [[DAY]]. Do not claim a change or give calendar times.'
      : '';
  const info = brief + ' ' + JSON.stringify(summary) + draft + policy;
  if (info.length > 1000) return;
  return { role, mode, message, history: [{ role: 'user', content: info }, ...turns] };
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
