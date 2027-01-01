import { useId, type CSSProperties } from 'react';
import { Check, ChevronRight, RotateCcw, CalendarDays, FileText, Users, ShieldCheck } from 'lucide-react';
import { adviceLabel, type Advice } from '@/components/judges/cloud';

export type Mood = 'reading' | 'thinking' | 'listening' | 'happy' | 'idle';
export type Localise = (en: string, arabic: string) => string;
export type Role = 'student' | 'teacher' | 'admin';

// A vector version of the Murshid mark in the Subframe file. Its position never
// follows a pointer. Only the expression changes as a consequence of the task.
export function Murshid({ mood, length }: { mood: Mood; length: number }) {
  const id = 'm' + useId().replace(/[^a-z0-9]/gi, '');
  const tokens = { '--gaze': Math.min(2, (length % 44) / 9 - 2.3) + 'px' } as CSSProperties;
  return (
    <svg
      aria-hidden="true"
      className="mark"
      data-mood={mood}
      style={tokens}
      viewBox="0 0 88 80"
      width="68"
      height="62"
    >
      <defs>
        <radialGradient id={id + 'body'} cx=".40" cy=".26" r=".78">
          <stop stopColor="#ffe197" />
          <stop offset=".51" stopColor="#ffcf66" />
          <stop offset=".87" stopColor="#f7af3f" />
          <stop offset="1" stopColor="#de8426" />
        </radialGradient>
        <linearGradient id={id + 'ear'} x1="0" x2="0.7" y1="0" y2="1">
          <stop stopColor="#6e6658" />
          <stop offset=".28" stopColor="#403c36" />
          <stop offset=".7" stopColor="#24211e" />
          <stop offset="1" stopColor="#171613" />
        </linearGradient>
        <radialGradient id={id + 'shine'}>
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="44" cy="75.5" rx="22" ry="2.1" fill="currentColor" opacity=".11" />
      <path
        d="M10 46C8 20 23 5 44 5C65 5 80 20 78 46"
        fill="none"
        stroke="#38332c"
        strokeLinecap="round"
        strokeWidth="5.5"
      />
      <path
        d="M11 34C14 18 26 4 44 4C62 4 74 18 77 34"
        stroke="#787268"
        strokeLinecap="round"
        strokeWidth="1.7"
        fill="none"
      />
      <path
        d="M44 12C61 12 76 30 76 50C76 66 64 72 44 72C24 72 12 66 12 50C12 30 27 12 44 12Z"
        fill={'url(#' + id + 'body)'}
      />
      <ellipse
        cx="34"
        cy="22"
        rx="12"
        ry="6.5"
        transform="rotate(-39 34 22)"
        fill={'url(#' + id + 'shine)'}
        opacity=".66"
      />
      <path
        d="M22 35C25 24 34 16 43 15"
        stroke="#fff2c4"
        strokeOpacity=".75"
        fill="none"
        strokeLinecap="round"
        strokeWidth="2.8"
      />
      {[false, true].map((r) => (
        <g key={+r} transform={r ? 'translate(88 0) scale(-1 1)' : undefined}>
          <rect x="6" y="33" width="12" height="26" rx="6" fill="#231f1a" />
          <rect x="3" y="34" width="12" height="24" rx="6" fill={'url(#' + id + 'ear)'} />
          <path
            d="M7 37Q5 38 5 41V49"
            fill="none"
            stroke="#a59b8d"
            strokeWidth="1.7"
            opacity=".65"
            strokeLinecap="round"
          />
          <rect className="ear-led" x="8.8" y="43" width="2" height="6" rx="1" />
          <ellipse cx="27" cy="52" rx="5" ry="2.8" fill="#f49843" opacity=".74" />
        </g>
      ))}
      <g className="eyes" fill="#312615">
        <g className="gaze">
          <g className="blink">
            <rect x="31" y="38" width="5.7" height="11.5" rx="2.85" />
            <rect x="51.3" y="38" width="5.7" height="11.5" rx="2.85" />
          </g>
        </g>
        <path
          className="smile"
          d="M29 46Q34 37 39 46M49 46Q54 37 59 46"
          strokeWidth="4"
          stroke="#342718"
          fill="none"
          strokeLinecap="round"
        />
        <g className="pulses">
          {[33, 44, 55].map((x) => (
            <circle key={x} cx={x} cy="45" r="3" />
          ))}
        </g>
      </g>
    </svg>
  );
}

export function SourceIcons() {
  return (
    <svg width="39" height="23" aria-hidden="true" viewBox="0 0 40 23">
      <circle cx="15" cy="5" r="3.8" fill="#686bc4" />
      <rect x="10" y="9.5" width="11" height="10.5" rx="4" fill="#767bd3" />
      <rect x=".5" y="5" width="13" height="13" rx="2.6" fill="#5558b9" />
      <path d="M4 8.5h6m-3 0V15" stroke="white" strokeWidth="1.7" />
      <rect x="19" y="2" width="20" height="20" rx="5" fill="#fff" />
      <rect x="20" y="3" width="18" height="18" rx="4" fill="#fcfcfa" stroke="#DBDBD6" />
      <path d="M20 8V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v1Z" fill="#e66046" />
      <text
        x="29"
        y="18"
        fill="#272724"
        fontFamily="DM Sans, sans-serif"
        fontSize="10"
        fontWeight="700"
        textAnchor="middle"
      >
        28
      </text>
    </svg>
  );
}

export function Receipt({
  onOpen,
  advice,
  role,
  l,
  teams,
  ar,
  retry,
}: {
  onOpen: () => void;
  advice?: Advice;
  role: Role;
  l: Localise;
  teams: boolean;
  ar: boolean;
  retry?: () => void;
}) {
  const title =
    role === 'teacher'
      ? l('Checked class availability', 'راجعت وقت الصف')
      : role === 'admin'
        ? l('School permissions', 'صلاحيات المدرسة')
        : teams
          ? l('Checked Teams and calendar', 'راجعت تيمز والتقويم')
          : l('Checked your calendar', 'راجعت تقويمك');
  const fallback = advice && (advice.source === 'offline' || advice.source === 'limit');
  return (
    <div className="receipt">
      <button className="source" onClick={onOpen}>
        {role === 'teacher' ? (
          <Users size={17} />
        ) : role === 'admin' ? (
          <ShieldCheck size={17} />
        ) : teams ? (
          <SourceIcons />
        ) : (
          <CalendarDays size={16} />
        )}
        <span>{title}</span>
        <ChevronRight size={13} className="next" />
      </button>
      {advice?.source === 'model' && <span className="model">{adviceLabel(advice, ar)}</span>}
      {fallback && (
        <div className="retry">
          <span>
            {advice.source === 'limit'
              ? l('AI limit reached. Using the local planner.', 'وصلت إلى حد التجربة. التخطيط محلي.')
              : l('AI unavailable. Using the local planner.', 'الذكاء الاصطناعي غير متاح. التخطيط محلي.')}
          </span>
          {retry && (
            <button onClick={retry}>
              <RotateCcw size={13} />
              {l('Retry', 'أعد المحاولة')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export function Dots() {
  return (
    <span className="pending-dots" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
export function Activity({ steps, label }: { steps: string[]; label: string }) {
  return (
    <div className="activity" role="status" aria-live="polite">
      {steps.map((s, j) => (
        <div className="checked" key={s} style={{ '--i': j } as CSSProperties}>
          <Check size={17} />
          {s}
        </div>
      ))}
      <div className="finding">
        <Dots />
        <span>{label}</span>
      </div>
    </div>
  );
}
export function IntroActivity({ l, teams, draft = false }: { l: Localise; teams: boolean; draft?: boolean }) {
  return (
    <div className="arrival" role="status">
      {teams && (
        <div>
          <FileText size={18} />
          <span>
            {draft
              ? l('Found Ms Ali’s draft', 'وجدت مسودة الأستاذة علي')
              : l('Found a new Teams assignment', 'وجدت تكليفًا جديدًا في تيمز')}
          </span>
          <Check size={16} />
        </div>
      )}
      <div>
        <CalendarDays size={18} />
        <span>{l('Checked your study hours', 'راجعت ساعات دراستك')}</span>
        <Check size={16} />
      </div>
    </div>
  );
}
