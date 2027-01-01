import { useEffect, useMemo, useRef, useState } from 'react';
import { ClayButton } from '../controls';
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  ChevronLeft,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  X,
} from '../glyphs';
import { Mascot } from '../Mascot';
import { readLocally, type ReadingState } from '../composer/speech';
import { WelcomeBar, type WelcomeProps } from './WelcomeBar';
import { captions } from './captions';
import { tourEstimates, tourPlan } from './sample';
import { TourScenes } from './TourScenes';
import './tour.css';

export function Tour(props: WelcomeProps & { exit: () => void; resume: boolean }) {
  const { l, ar, light, variant, chat, exit, resume } = props;
  const [step, jump] = useState(0);
  const [share, include] = useState(false);
  const [playing, play] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [voice, narrate] = useState(false);
  const [speech, setSpeech] = useState<ReadingState>('idle');
  const heading = useRef<HTMLHeadingElement>(null);
  const plan = useMemo(tourPlan, []);
  const classroom = useMemo(() => tourEstimates(plan.saved, share), [plan, share]);
  const cues = captions(plan, classroom, ar, l);
  const cue = cues[step];
  const last = step === cues.length - 1;
  const saying = cue.title + ' ' + cue.say;
  const part = step < 4 ? l('Student', 'طالب') : step < 7 ? l('Teacher', 'معلمة') : l('Admin', 'مشرفة');
  function seek(to: number) {
    play(false);
    jump(Math.min(cues.length - 1, Math.max(0, to)));
  }
  function restart() {
    include(false);
    jump(0);
    play(true);
  }
  useEffect(() => {
    if (!voice) {
      setSpeech('idle');
      return;
    }
    return readLocally(saying, ar, setSpeech);
  }, [saying, ar, voice]);
  useEffect(() => {
    if (last) {
      play(false);
      return;
    }
    if (!playing || (voice && (speech === 'loading' || speech === 'playing'))) return;
    const duration = voice && speech === 'idle' ? 1800 : Math.max(8400, saying.split(' ').length * 340);
    const timer = window.setTimeout(() => jump(step + 1), duration);
    return () => window.clearTimeout(timer);
  }, [last, playing, step, voice, speech, saying]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('select,input,textarea,[contenteditable]'))
        return;
      if (e.key === 'Escape') {
        e.preventDefault();
        exit();
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        seek(step + ((e.key === 'ArrowRight') !== ar ? 1 : -1));
      }
    }
    function suspend() {
      if (document.hidden) {
        play(false);
        narrate(false);
      }
    }
    window.addEventListener('keydown', keys);
    document.addEventListener('visibilitychange', suspend);
    return () => {
      window.removeEventListener('keydown', keys);
      document.removeEventListener('visibilitychange', suspend);
    };
  });
  useEffect(() => {
    window.scrollTo(0, 0);
    if (!playing) heading.current?.focus({ preventScroll: true });
  }, [step]);
  const pause = () => play(false);
  const narration = l('Voice guide', 'الإرشاد الصوتي');
  return (
    <main className="clay-app murshid-tour" data-theme={light ? 'light' : 'dark'} dir={ar ? 'rtl' : 'ltr'}>
      <WelcomeBar {...props} login={undefined} touring />
      <div className="tour-frame">
        <div className="tour-rail">
          <button className="tour-plain" onClick={exit}>
            {resume ? <ArrowLeft className="next" size={17} /> : <X size={16} />}
            {resume ? l('Back to chat', 'العودة للمحادثة') : l('Exit tour', 'إنهاء الجولة')}
          </button>
          <div className="tour-rail-tools">
            <button
              className="tour-plain"
              aria-pressed={voice}
              aria-label={narration}
              title={narration}
              onClick={() => narrate(!voice)}
            >
              <Volume2 size={19} />
              <span>{voice ? l('Voice on', 'الصوت مفعّل') : narration}</span>
            </button>
            {last ? (
              <button className="tour-plain" onClick={restart}>
                <RotateCcw size={17} />
                {l('Replay', 'إعادة')}
              </button>
            ) : (
              <button
                className="tour-plain"
                onClick={() => {
                  if (playing) narrate(false);
                  play(!playing);
                }}
              >
                {playing ? <Pause size={16} /> : <Play size={16} />}
                {playing ? l('Pause tour', 'إيقاف الجولة') : l('Play tour', 'تشغيل الجولة')}
              </button>
            )}
          </div>
        </div>
        <div className="tour-steps" role="group" aria-label={l('Tour chapters', 'مراحل الجولة')}>
          {cues.map(({ title }, n) => (
            <button
              key={n}
              onClick={() => seek(n)}
              aria-current={step === n ? 'step' : undefined}
              title={title}
              aria-label={String(n + 1) + ' · ' + title}
              data-complete={n <= step}
            >
              <span />
            </button>
          ))}
        </div>
        <div className="tour-story">
          <div className="tour-coach">
            <div className="tour-byline">
              <Mascot variant={variant} size={94} mood={speech === 'playing' ? 'speaking' : cue.mood} />
              <div>
                <strong>{part}</strong>
                <span>
                  {l(
                    'Step ' + (step + 1) + ' of ' + cues.length,
                    'الخطوة ' + (step + 1) + ' من ' + cues.length,
                  )}
                </span>
              </div>
            </div>
            <div aria-live="polite" aria-atomic="true">
              <h1 ref={heading} tabIndex={-1}>
                {cue.title}
              </h1>
              <p>{cue.say}</p>
            </div>
            {voice && speech === 'unavailable' && (
              <small role="status">
                {l(
                  'No local English voice found. Follow the captions.',
                  'لا يتوفر صوت عربي محلي. تابع الشرح المكتوب.',
                )}
              </small>
            )}
          </div>
          <section
            className="tour-stage"
            key={step}
            data-step={step}
            aria-label={l('Interactive example', 'مثال تفاعلي')}
            onPointerDownCapture={pause}
            onFocusCapture={pause}
          >
            <div>
              <TourScenes {...{ step, ar, l, plan, classroom, share }} change={include} stop={pause} />
            </div>
          </section>
          <div className="tour-controls">
            {step > 0 && (
              <button
                className="tour-back"
                aria-label={l('Previous step', 'الخطوة السابقة')}
                onClick={() => seek(step - 1)}
              >
                <ChevronLeft className="next" size={21} />
              </button>
            )}
            <ClayButton
              onClick={() => (last ? chat() : seek(step + 1))}
              icon={step === 2 ? <CalendarPlus size={20} /> : undefined}
            >
              {last && resume ? l('Back to chat', 'العودة للمحادثة') : cue.next}
              {step !== 2 && <ArrowRight className="next" tone="graphite" size={18} />}
            </ClayButton>
          </div>
        </div>
        <footer className="tour-foot">
          {resume
            ? l(
                'Guided example · Your chat and calendar stay as you left them.',
                'مثال تدريبي · تبقى محادثتك ومواعيدك كما هي.',
              )
            : l(
                'Simulation · Try it yourself to start a fresh conversation.',
                'محاكاة · اختر «جرّبه بنفسك» لبدء محادثة جديدة.',
              )}
        </footer>
      </div>
    </main>
  );
}
