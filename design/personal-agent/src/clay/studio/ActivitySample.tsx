import { useEffect, useState } from 'react';
import { Activity, IntroActivity } from '../../Presence';
import { Mascot } from '../Mascot';
import { ClayButton } from '../controls';
import { Play, RotateCcw } from '../glyphs';
import { openWeek } from '@/components/judges/week';
import { reportOffer, time } from '../../plan';
import type { Locale } from '../places';

const plan = reportOffer(openWeek())!;
export function ActivitySample({ ar, l }: Locale) {
  const [step, move] = useState(0);
  const [stopped, stop] = useState(false);
  useEffect(() => {
    if (step === 4 || stopped) return;
    const timer = setTimeout(() => move((x) => x + 1), step === 0 ? 1950 : 1560);
    return () => clearTimeout(timer);
  }, [step, stopped]);
  const complete = step === 4;
  const messages = [
    l('Found the 90 min lab report', 'وجدت تقرير المختبر لمدة 90 دقيقة'),
    l('Checked your study hours', 'راجعت ساعات الدراسة'),
  ];
  return (
    <section className="sample-plate">
      <header>
        <h1>{l('Checking the week', 'مراجعة الأسبوع')}</h1>
        <p>
          {l(
            'A slowed-down replay with sample data. The conversation uses the time each request actually takes.',
            'عرض بطيء ببيانات تجريبية. في المحادثة ترى المدة الفعلية لكل طلب.',
          )}
        </p>
      </header>
      <div className="action-sample">
        <Mascot
          mood={
            stopped
              ? 'resting'
              : complete
                ? 'saved'
                : step === 0
                  ? 'reading'
                  : step === 1
                    ? 'checking'
                    : 'thinking'
          }
          size={98}
        />
        {stopped ? (
          <p role="status">{l('Stopped. Your week hasn’t changed.', 'توقفت. لم يتغير أسبوعك.')}</p>
        ) : complete ? (
          <p role="status">
            {l(
              'You could finish physics by ' + time(plan.primary.end, false, false) + ' tonight.',
              'تقدر تنهي الفيزياء الليلة بحلول ' + time(plan.primary.end, true, false) + '.',
            )}
          </p>
        ) : step === 0 ? (
          <IntroActivity l={l} teams />
        ) : (
          <Activity
            steps={messages.slice(0, step - 1)}
            label={
              step === 1
                ? l('Reading the assignment…', 'أقرأ الواجب…')
                : step === 2
                  ? l('Checking your calendar…', 'أراجع تقويمك…')
                  : l('Looking for a time…', 'أبحث عن وقت مناسب…')
            }
            ar={ar}
            onStop={() => stop(true)}
          />
        )}
      </div>
      <div className="studio-line">
        <ClayButton
          tone="secondary"
          icon={stopped ? <Play size={17} /> : <RotateCcw size={17} />}
          onClick={() => {
            if (!stopped) move(0);
            stop(false);
          }}
        >
          {stopped ? l('Resume', 'متابعة') : l('Replay', 'إعادة العرض')}
        </ClayButton>
        <span>{Math.min(step + 1, 5)} / 5</span>
      </div>
    </section>
  );
}
