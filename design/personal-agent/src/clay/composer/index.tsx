'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ClayIconButton } from '../controls';
import { ArrowUp, Mic, Plus, Square } from '../glyphs';
import type { ComposerProps } from '../ports';
import { Dictation, type VoiceFailure } from './Dictation';
import { combineDraft, limit as LIMIT } from './voice-input';
import './composer.css';

export function Composer({
  ar,
  l,
  role,
  personal = false,
  value,
  onChange,
  inputRef,
  onSend,
  onStop,
  pending,
  onTools,
  online,
  active = true,
  audioFile,
  onGuide,
}: ComposerProps) {
  const helpId = useId();
  const guideId = useId();
  const composing = useRef(false);
  const [voice, setVoice] = useState<true | File | null>(null);
  const [error, setError] = useState<VoiceFailure>();
  const [prior, remember] = useState<string>();
  const localFile = useRef<HTMLInputElement>(null);
  const upload = audioFile ?? localFile;
  const text = value.trim();
  const remaining = LIMIT - value.length;
  const recording = online && !pending && active && !!voice;
  const canSend = !pending && !recording && !!text && remaining >= 0;
  useEffect(() => {
    if (!active || pending) {
      setVoice(null);
      setError(undefined);
      remember(undefined);
    }
  }, [role, active, pending, ar]);
  function focus() {
    window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }
  function discard() {
    setVoice(null);
    focus();
  }
  function listen() {
    setError(undefined);
    setVoice(true);
  }
  function finish(words: string) {
    remember(value);
    onChange(combineDraft(value, words));
    setError(undefined);
    discard();
  }

  function send() {
    if (!canSend || composing.current) return;
    // A local command may finish without ever entering the pending state.
    remember(undefined);
    setError(undefined);
    inputRef.current?.focus({ preventScroll: true });
    onSend(text);
  }

  const mode = pending ? 'stop' : online && !text ? 'mic' : 'send';
  const mic = l('Voice typing', 'إملاء صوتي');
  const action = {
    send: l('Send message', 'إرسال الرسالة'),
    stop: l('Stop response', 'إيقاف الرد'),
    mic,
  }[mode];
  const tools = personal ? l('Add an event', 'إضافة موعد') : l('Open tools', 'فتح الأدوات');
  const message = l('Message Murshid', 'راسل مرشد');
  const warning =
    error &&
    {
      microphone: l(
        'Microphone unavailable. Allow access in your browser or use a short audio file.',
        'الميكروفون غير متاح. اسمح بالوصول إليه أو اختر ملفًا صوتيًا قصيرًا.',
      ),
      limit: l('Voice limit reached. You can still type.', 'بلغت حدّ الإملاء. يمكنك الكتابة.'),
      size: l('Choose a clip up to 20 seconds long.', 'اختر مقطعًا مدته 20 ثانية أو أقل.'),
      empty: l('I couldn’t hear any words. Try again.', 'لم أسمع كلمات واضحة. حاول مجددًا.'),
      service: l(
        'I couldn’t transcribe that. Try again or type your message.',
        'تعذّر تحويل الصوت إلى نص. حاول مجددًا أو اكتب رسالتك.',
      ),
    }[error];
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
      {recording ? (
        <Dictation
          l={l}
          file={voice === true || !voice ? undefined : voice}
          finish={finish}
          cancel={discard}
          fail={(reason) => {
            setError(reason);
            discard();
          }}
        />
      ) : (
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
              onChange={(event) => {
                setError(undefined);
                remember(undefined);
                onChange(event.currentTarget.value);
              }}
              onCompositionStart={() => {
                composing.current = true;
              }}
              onCompositionEnd={() => {
                composing.current = false;
              }}
            />
          </div>
          {online && mode === 'send' && remaining > 1 && (
            <button
              type="button"
              aria-label={mic}
              title={mic}
              className="clay-composer__append"
              onClick={listen}
            >
              <Mic size={21} />
            </button>
          )}
          <ClayIconButton
            className="clay-composer__action"
            type={mode === 'send' ? 'submit' : 'button'}
            tone={mode === 'stop' ? 'ink' : 'primary'}
            aria-label={action}
            title={action}
            disabled={mode === 'send' && !canSend}
            onClick={(event) => {
              if (mode === 'send') return;
              event.preventDefault();
              if (mode === 'stop') onStop();
              else listen();
            }}
            icon={
              mode === 'send' ? (
                <ArrowUp size={24} />
              ) : mode === 'mic' ? (
                <Mic size={24} />
              ) : (
                <Square size={18} />
              )
            }
          />
        </div>
      )}
      <span className="visually-hidden" id={helpId}>
        {l(
          'Enter to send, Shift + Enter for a new line. Limit 260 characters.',
          'اضغط على Enter للإرسال أو Shift + Enter لسطر جديد. الحد الأقصى ٢٦٠ حرفًا.',
        )}
      </span>
      <div className="clay-composer__notes">
        {recording ? (
          <span className="dictation-privacy">
            {l(
              'Up to 20s · Tap ✓ to transcribe with OpenAI. Review before sending.',
              'حتى 20 ثانية · اضغط ✓ للتحويل إلى نص عبر OpenAI. راجع قبل الإرسال.',
            )}
          </span>
        ) : (
          <button
            id={guideId}
            className="clay-composer__guide"
            type="button"
            onClick={onGuide}
            aria-haspopup="dialog"
            title={l('Open guide', 'فتح الدليل')}
          >
            {personal
              ? l(
                  'Chat and dictation use OpenAI · What’s shared?',
                  'المحادثة والإملاء عبر OpenAI · ما الذي يُشارَك؟',
                )
              : online
                ? l(
                    'Use sample data · Chat and dictation use OpenAI',
                    'استخدم بيانات تجريبية · المحادثة والإملاء عبر OpenAI',
                  )
                : l('Sample data · On this device only', 'بيانات تجريبية · على هذا الجهاز فقط')}
            <span className="visually-hidden">{l('. Open guide', '. فتح الدليل')}</span>
          </button>
        )}
        {!recording && warning && (
          <>
            <span role="alert">{warning}</span>
            {error !== 'limit' && (
              <button className="voice-alternative" type="button" onClick={() => upload.current?.click()}>
                {l('Choose audio', 'اختر ملفًا صوتيًا')}
              </button>
            )}
          </>
        )}
        {online && (
          <input
            ref={upload}
            hidden
            type="file"
            accept="audio/*"
            onChange={(e) => {
              const clip = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (!clip) return;
              if (clip.size > 8000000) {
                setError('size');
                return;
              }
              setError(undefined);
              setVoice(clip);
            }}
          />
        )}
        {prior !== undefined && !recording && (
          <button
            type="button"
            className="voice-alternative"
            onClick={() => {
              onChange(prior);
              remember(undefined);
              focus();
            }}
          >
            {l('Undo dictation', 'تراجع عن الإملاء')}
          </button>
        )}
        <span
          className="clay-composer__status"
          role="status"
          aria-live={remaining > 0 && remaining <= 30 ? 'off' : 'polite'}
        >
          {remaining < 0
            ? l('Shorten by ' + -remaining + ' characters', 'اختصر النص بمقدار ' + -remaining + ' حرفًا')
            : remaining <= 30
              ? remaining <= 0
                ? l('260 character limit', 'الحد الأقصى ٢٦٠ حرفًا')
                : l(remaining + ' left', 'المتبقي ' + remaining.toLocaleString('ar'))
              : ''}
        </span>
      </div>
    </form>
  );
}
