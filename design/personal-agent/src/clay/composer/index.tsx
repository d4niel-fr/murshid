'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ClayIconButton } from '../controls';
import { ArrowUp, Plus, Square, Volume2 } from '../glyphs';
import type { ComposerProps } from '../ports';
import { readLocally, type ReadingState } from './speech';
import './composer.css';

const LIMIT = 260;

export function Composer({
  ar,
  l,
  role,
  value,
  onChange,
  inputRef,
  onSend,
  onStop,
  pending,
  onTools,
  online,
  read,
  onGuide,
}: ComposerProps) {
  const helpId = useId();
  const guideId = useId();
  const composing = useRef(false);
  const cancel = useRef<(() => void) | undefined>(undefined);
  const [reading, setReading] = useState<ReadingState>('idle');
  const text = value.trim();
  const remaining = LIMIT - value.length;
  const reply = !pending && !value ? read.trim() : '';
  const playing = reading === 'loading' || reading === 'playing';
  const canSend = !pending && !!text && remaining >= 0;

  useEffect(() => {
    setReading('idle');
    return () => {
      cancel.current?.();
      cancel.current = undefined;
    };
  }, [reply, role, ar]);

  function stopReading() {
    cancel.current?.();
    cancel.current = undefined;
    setReading('idle');
  }

  function send() {
    if (!canSend || composing.current) return;
    inputRef.current?.focus({ preventScroll: true });
    onSend(text);
  }

  const mode = pending ? 'stop' : !reply ? 'send' : playing ? 'silence' : 'read';
  const action = {
    send: l('Send message', 'إرسال الرسالة'),
    stop: l('Stop response', 'إيقاف الرد'),
    read: l('Read the latest reply aloud', 'قراءة آخر رد بصوت عالٍ'),
    silence: l('Stop reading aloud', 'إيقاف القراءة الصوتية'),
  }[mode];
  const tools = l('Open tools', 'فتح الأدوات');
  const message = l('Message Murshid', 'راسل مرشد');
  const status = {
    idle: '',
    loading: l('Looking for a voice on this device…', 'جارٍ البحث عن صوت على هذا الجهاز…'),
    playing: l('Reading aloud on this device', 'جارٍ القراءة بصوت عالٍ على هذا الجهاز'),
    unavailable: l(
      'Reading aloud is unavailable on this device.',
      'القراءة الصوتية غير متاحة على هذا الجهاز.',
    ),
  }[reading];

  return (
    <form
      className="clay-composer"
      aria-label={l('Conversation controls', 'عناصر التحكم في المحادثة')}
      dir={ar ? 'rtl' : 'ltr'}
      lang={ar ? 'ar' : 'en'}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      onKeyDown={(event) => {
        if (composing.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
        if (event.key === 'Escape' && playing) {
          event.preventDefault();
          stopReading();
        }
        if (event.key !== 'Enter' || event.shiftKey) return;
        if (event.target === inputRef.current) {
          event.preventDefault();
          if (!event.repeat) send();
        } else if (event.repeat) {
          // Holding Enter on Send must never activate the Stop button that replaces it.
          event.preventDefault();
        }
      }}
    >
      <div className="clay-composer__shell" data-mode={mode}>
        <ClayIconButton
          className="clay-composer__tools"
          aria-label={tools}
          title={tools}
          aria-haspopup="dialog"
          disabled={pending}
          onClick={onTools}
          icon={<Plus size={21} />}
        />
        <div className="clay-composer__field" dir={text ? 'auto' : undefined}>
          {/* Mirror the line breaks as the available width and font metrics change. */}
          <span aria-hidden="true" className="clay-composer__measure">
            {value}
            {'\u200b'}
          </span>
          <textarea
            ref={inputRef}
            rows={1}
            dir={text ? 'auto' : undefined}
            enterKeyHint={pending ? undefined : 'send'}
            aria-label={message}
            aria-describedby={helpId + ' ' + guideId}
            placeholder={pending ? l('Write a follow-up…', 'اكتب رسالة أخرى…') : message + '…'}
            maxLength={LIMIT}
            value={value}
            onChange={(event) => onChange(event.currentTarget.value)}
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={() => {
              composing.current = false;
            }}
          />
        </div>
        <ClayIconButton
          className="clay-composer__action"
          type={mode === 'send' ? 'submit' : 'button'}
          tone={mode === 'stop' || mode === 'silence' ? 'ink' : 'primary'}
          aria-label={action}
          title={action}
          disabled={mode === 'send' && !canSend}
          onClick={(event) => {
            if (mode === 'send') return;
            // A stop can restore a draft and turn this same button into Submit.
            event.preventDefault();
            if (mode === 'stop') onStop();
            else if (mode === 'silence') stopReading();
            else cancel.current = readLocally(reply, ar, setReading);
          }}
          icon={
            mode === 'send' ? (
              <ArrowUp size={24} />
            ) : mode === 'read' ? (
              <Volume2 size={24} />
            ) : (
              <Square size={18} />
            )
          }
        />
      </div>
      <span className="visually-hidden" id={helpId}>
        {l(
          'Enter to send, Shift + Enter for a new line. Limit 260 characters.',
          'اضغط على Enter للإرسال أو Shift + Enter لسطر جديد. الحد الأقصى ٢٦٠ حرفًا.',
        )}
      </span>
      <div className="clay-composer__notes">
        <button
          id={guideId}
          className="clay-composer__guide"
          type="button"
          onClick={onGuide}
          aria-haspopup="dialog"
          title={l('Open guide', 'فتح الدليل')}
        >
          {online
            ? l(
                'Use sample data · Messages may go to OpenAI',
                'استخدم بيانات تجريبية · قد تُرسَل الرسائل إلى OpenAI',
              )
            : l('Sample data · On this device only', 'بيانات تجريبية · على هذا الجهاز فقط')}
          <span className="visually-hidden">{l('. Open guide', '. فتح الدليل')}</span>
        </button>
        <span
          className="clay-composer__status"
          role="status"
          aria-live={remaining > 0 && remaining <= 30 ? 'off' : 'polite'}
        >
          {remaining <= 30
            ? remaining <= 0
              ? l('260 character limit', 'الحد الأقصى ٢٦٠ حرفًا')
              : l(remaining + ' left', 'المتبقي ' + remaining.toLocaleString('ar'))
            : reply && status}
        </span>
      </div>
    </form>
  );
}
