import { useState, type CSSProperties } from 'react';
import { hostedAI } from '@/components/judges/cloud';
import { Activity, Receipt, IntroActivity, type Role } from '../Presence';
import type { Locale } from './places';
import { Mascot, type MascotVariant, type MascotMood } from './Mascot';
import { Copy, Check, Reply, ThumbsUp, ChevronRight } from './glyphs';
import { ClayIcon } from './icons';
import type { Turn, Chart } from './ConversationModel';
import { CalendarReply } from './overview';
import { Insight } from './insights';
import './response.css';

type ResponseProps = Locale & {
  standalone?: boolean;
  activityLabel?: string;
  turn: Turn;
  role: Role;
  first: boolean;
  recent: boolean;
  arrival: boolean;
  draft: boolean;
  teams: boolean;
  mood: MascotMood;
  variant: MascotVariant;
  onRetry: () => void;
  open: () => void;
  stop: () => void;
  reply: () => void;
  expand: (chart: Chart) => void;
};
function markTime(text: string, emphasis?: string) {
  const index = emphasis ? text.indexOf(emphasis) : -1;
  if (index < 0 || !emphasis) return text;
  return (
    <>
      {text.slice(0, index)}
      <em>{emphasis}</em>
      {text.slice(index + emphasis.length)}
    </>
  );
}
export function AnswerTools({ value, l, reply }: { value: string; l: Locale['l']; reply: () => void }) {
  const [copied, copy] = useState(false),
    [liked, like] = useState(false),
    [failed, show] = useState(false);
  return (
    <div className="answer-tools">
      <button title={l('Reply', 'رد')} aria-label={l('Reply', 'رد')} onClick={reply}>
        <Reply size={16} className="next" />
      </button>
      <button
        title={l('Copy reply', 'نسخ الرد')}
        aria-label={copied ? l('Copied', 'تم النسخ') : l('Copy reply', 'نسخ الرد')}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            copy(true);
            show(false);
            setTimeout(() => copy(false), 1800);
          } catch {
            show(true);
          }
        }}
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
      </button>
      <button
        aria-pressed={liked}
        title={l('Mark helpful', 'مفيد')}
        aria-label={l('Mark helpful', 'مفيد')}
        onClick={() => like(!liked)}
      >
        <ThumbsUp size={16} />
      </button>
      {failed && <small role="status">{l('Select the text to copy it.', 'حدد النص لنسخه.')}</small>}
    </div>
  );
}
export function Response({
  standalone = true,
  activityLabel,
  ar,
  l,
  role,
  first,
  recent,
  turn,
  arrival,
  draft,
  teams,
  mood,
  variant,
  onRetry,
  open,
  expand,
  reply,
  stop,
}: ResponseProps) {
  const { question, pending, messages, heading, emphasis, advice, invite, visual, blocked, stopped } = turn;
  const hero = first && !question && !blocked && !stopped;
  const lead =
    hero && standalone
      ? (heading ??
        (role === 'teacher'
          ? l('Will the class have time?', 'هل لدى الصف وقت كافٍ؟')
          : role === 'admin'
            ? l('Who has access?', 'من لديه صلاحية الوصول؟')
            : l('What’s next, Sam?', 'ما التالي يا سام؟')))
      : undefined;
  const showIntro = arrival && hero;
  const copy = [heading, ...messages].filter(Boolean).join('\n\n');
  const showReceipt = !pending && !stopped && !blocked;
  const chart = visual?.calendar ? (
    <CalendarReply chart={visual} ar={ar} l={l} expand={expand} />
  ) : (
    visual && (
      <Insight
        spec={visual.spec}
        week={visual.week}
        offer={visual.offer}
        ar={ar}
        onExpand={(spec, preview) => expand({ ...visual, spec, preview })}
      />
    )
  );
  return (
    <div
      className="response"
      data-recent={recent}
      data-hero={hero && standalone}
      data-inline={!standalone}
      data-visual={!!visual}
    >
      {question && (
        <div className="ask-line">
          <p dir="auto">{question}</p>
        </div>
      )}
      <div className="answer-body">
        {standalone && (
          <div className="face-stand" aria-hidden="true">
            <Mascot variant={variant} mood={recent ? mood : 'resting'} size={hero ? 140 : 50} />
          </div>
        )}
        <div className="answer-text">
          {showIntro ? (
            <IntroActivity l={l} teams={teams} draft={draft} />
          ) : pending ? (
            <Activity
              steps={turn.steps || []}
              ar={ar}
              online={hostedAI}
              onStop={stop}
              label={
                activityLabel ||
                (hostedAI
                  ? l('Murshid is thinking…', 'مرشد يفكّر…')
                  : l('Checking your plan…', 'أراجع خطتك…'))
              }
            />
          ) : (
            <div className="answer-ready">
              {!!turn.steps?.length && turn.elapsed !== undefined && (
                <details className="steps-taken">
                  <summary>
                    <ChevronRight size={14} className="next" />
                    {visual
                      ? l('Built chart', 'أنشأت الرسم')
                      : turn.active
                        ? l('Checked times', 'راجعت الأوقات')
                        : l('Activity', 'النشاط')}{' '}
                    ·{' '}
                    <bdi>
                      {turn.elapsed || '<1'}
                      {l('s', ' ث')}
                    </bdi>
                  </summary>
                  <ul>
                    {turn.steps.map((step) => (
                      <li key={step}>
                        <Check size={14} />
                        {step}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {lead && <h1 dir="auto">{markTime(lead, emphasis)}</h1>}
              {messages.map((m, j) => (
                <p key={j} dir="auto" style={{ '--order': j } as CSSProperties}>
                  {m}
                </p>
              ))}
              {showReceipt && (
                <div className="answer-proof">
                  {invite && !question ? (
                    <button className="invite-source" onClick={open}>
                      <ClayIcon name="mail" size={24} />
                      {l('School calendar invite', 'دعوة تقويم المدرسة')}
                      <ChevronRight size={15} className="next" />
                    </button>
                  ) : (
                    <Receipt
                      l={l}
                      ar={ar}
                      role={role}
                      teams={teams}
                      visual={visual?.origin}
                      advice={advice}
                      onOpen={open}
                      retry={question && recent ? onRetry : undefined}
                    />
                  )}
                  {!hero && <AnswerTools value={copy} l={l} reply={reply} />}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {chart && <div className="answer-chart">{chart}</div>}
    </div>
  );
}
