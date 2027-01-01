import { useEffect, useState, type CSSProperties } from 'react';
import { Square, Check } from '../glyphs';
import { Dots } from './Dots';
import './activity.css';

type ActivityProps = {
  steps: string[];
  label: string;
  ar?: boolean;
  onStop?: () => void;
  online?: boolean;
};

function Elapsed({ ar }: { ar: boolean }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    // Read the clock after each wake-up, including after a background tab resumes.
    const timer = window.setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span
      className="clay-activity__time"
      role="timer"
      aria-live="off"
      aria-label={ar ? 'الوقت المنقضي' : 'Elapsed time'}
    >
      {ar ? seconds.toLocaleString('ar-EG') + ' ث' : seconds + 's'}
    </span>
  );
}

export function Activity({ steps, label, ar = false, onStop, online }: ActivityProps) {
  const en = online === undefined ? 'Working' : online ? 'Waiting for AI' : 'Planning locally';
  const arabic =
    online === undefined ? 'جارٍ العمل' : online ? 'بانتظار رد الذكاء الاصطناعي' : 'أرتّب الخطة محليًا';
  const current = label.trim() || (ar ? arabic : en);

  return (
    <div className="clay-activity" dir={ar ? 'rtl' : 'ltr'}>
      {steps.length > 0 && (
        <div className="clay-activity__log" aria-live="polite">
          {steps.map((step, i) => (
            <div
              className="clay-activity__step"
              key={i + step}
              style={{ '--step-delay': Math.min(i, 4) * 95 + 'ms' } as CSSProperties}
            >
              <span className="clay-activity__check" aria-hidden="true">
                <Check size={14} />
              </span>
              <span dir="auto">{step}</span>
            </div>
          ))}
        </div>
      )}
      <div className="clay-activity__current">
        <span className="clay-activity__pulse">
          <Dots />
        </span>
        <span role="status" aria-live="polite">
          <span key={current} dir="auto">
            {current}
          </span>
        </span>
        <Elapsed ar={ar} />
        {onStop && (
          <button className="clay-activity__stop" type="button" onClick={onStop}>
            <Square size={13} />
            {ar ? 'إيقاف' : 'Stop'}
          </button>
        )}
      </div>
    </div>
  );
}
