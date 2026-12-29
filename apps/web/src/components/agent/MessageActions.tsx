import { useEffect, useState } from 'react';
import { AudioLines, Check, Copy, Reply, Square, ThumbsUp } from 'lucide-react';
import type { Localise } from './Studio';

export function MessageActions({ l, value, focus }: { l: Localise; value: string; focus: () => void }) {
  const [liked, like] = useState(false),
    [copied, show] = useState(false),
    [fail, error] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => show(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      show(true);
      error(false);
    } catch {
      error(true);
    }
  }
  return (
    <div className="ms-reactions">
      <button aria-label={l('Mark helpful', 'مفيد')} aria-pressed={liked} onClick={() => like(!liked)}>
        <ThumbsUp size={14} />
      </button>
      <button aria-label={l('Reply', 'رد')} onClick={focus}>
        <Reply size={14} />
      </button>
      <button aria-label={l('Copy reply', 'انسخ الرد')} onClick={copy}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
      {fail && <small role="status">{l('Select the reply to copy it.', 'حدد الرد لنسخه.')}</small>}
    </div>
  );
}

export function ReadAloud({
  ar,
  content,
  error,
}: {
  ar: boolean;
  content: () => string;
  error: (v: string) => void;
}) {
  const [speaking, playing] = useState(false);
  useEffect(
    () => () => {
      if (speaking && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    },
    [speaking],
  );
  async function play() {
    if (speaking) {
      window.speechSynthesis.cancel();
      playing(false);
      return;
    }
    const missing = ar
      ? 'لا يوجد صوت محلي بهذه اللغة.'
      : 'No on-device voice is available for this language.';
    if (!('speechSynthesis' in window)) return error(missing);
    const synth = window.speechSynthesis;
    const voice = synth.getVoices().find((v) => v.localService && v.lang.startsWith(ar ? 'ar' : 'en'));
    if (!voice) return error(missing);
    const speech = new SpeechSynthesisUtterance(content().trim().slice(0, 2000));
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.onend = () => playing(false);
    speech.onerror = () => playing(false);
    playing(true);
    synth.speak(speech);
  }
  const title = speaking
    ? ar
      ? 'أوقف القراءة'
      : 'Stop reading'
    : ar
      ? 'اقرأ على الجهاز'
      : 'Read aloud on this device';
  return (
    <button
      type="button"
      onClick={play}
      onPointerEnter={() => {
        if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
      }}
      aria-label={title}
      title={title}
    >
      {speaking ? <Square size={15} /> : <AudioLines size={18} />}
    </button>
  );
}
