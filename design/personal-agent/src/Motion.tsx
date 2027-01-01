// A self-contained, scrub-friendly review of the two Subframe paths.
// Uses the same schedule calculations, SVG, message states and approval controls
// as the prototype. This entry never sends chat or loads a remote service.
import { createRoot } from 'react-dom/client';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Mail,
  Menu,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { openWeek } from '@/components/judges/week';
import { accept, clubOffer, reportOffer, simpleShift, undo, time, type Offer } from './plan';
import { Murshid, Receipt, Activity, IntroActivity, type Localise, type Mood } from './Presence';
import { Invitation } from './Invitation';
import './style.css';
import './motion.css';

const l: Localise = (en) => en;
const nothing = () => {};
const reply = 'I’ve got pottery until 7 tonight. Can we start after that?';
const w = openWeek(),
  initial = reportOffer(w)!;
const later = simpleShift(w, reply, 90, initial)!;
const approved = accept(w, initial);
const together = clubOffer(approved)!;
const restored = reportOffer(undo(accept(w, later)))!;
const receipt = <Receipt l={l} ar={false} teams role="student" onOpen={nothing} />;
const source = (
  <div className="receipt">
    <div className="source">
      <Mail size={17} />
      New invite · School calendar
      <ChevronRight size={13} />
    </div>
  </div>
);
type Step = {
  ms: number;
  title: string;
  copy: string;
  text?: string[];
  question?: string;
  mark?: Mood;
  typing?: boolean;
  loading?: boolean;
  thinking?: boolean;
  proposal?: Offer;
  saved?: boolean;
  news?: boolean;
};
const arrival: Step = {
  ms: 1450,
  title: 'School’s out.',
  copy: 'A physics assignment arrived while Sam was in class. Murshid checks the deadline and his study hours.',
  mark: 'reading',
  loading: true,
};
const first: Step = {
  ms: 4250,
  title: 'A free evening.',
  copy: 'Three half-hour sessions tonight leave Tuesday evening free. Sam can check the source before deciding.',
  text: [
    'Hey Sam, your physics lab report just came in. It’s due Wednesday at 9 am.',
    'I can fit it in tonight, after family time. That keeps tomorrow evening free.',
  ],
  proposal: initial,
};
const words: Step[] = [
  arrival,
  first,
  {
    ...first,
    ms: 3150,
    title: 'One small snag.',
    copy: 'Sam already has pottery. He can explain it in his own words, without repeating the assignment.',
    mark: 'listening',
    typing: true,
  },
  {
    ms: 2150,
    title: 'A later start?',
    copy: 'The proposed time stays out of the calendar while Murshid checks the change.',
    question: reply,
    mark: 'thinking',
    thinking: true,
  },
  {
    ms: 3850,
    title: 'Home by seven.',
    copy: 'The new plan keeps both five-minute breaks. The lab report still fits before 9 pm.',
    question: reply,
    text: ['You can start tonight at 7:00 and finish by ' + time(later.changes[0].end) + '. Does that work?'],
    proposal: later,
  },
  {
    ms: 3400,
    title: 'Sam decides.',
    copy: 'Only the approved sessions enter his week. He can still undo the change.',
    question: 'Add to calendar',
    mark: 'happy',
    text: ['Done, Sam. Your first session starts at 7:00 pm. You’ll finish by 8:40 pm.'],
    proposal: later,
    saved: true,
  },
  {
    ms: 3000,
    title: 'Back to the start.',
    copy: 'Undo restores the original calendar. The 6 pm plan is a suggestion again.',
    question: 'Undo',
    text: ['I restored your previous calendar.'],
    proposal: restored,
  },
];
const invite: Step[] = [
  arrival,
  first,
  {
    ms: 3350,
    title: 'Six o’clock it is.',
    copy: 'In this version of the afternoon, Sam chooses the original plan.',
    question: 'Add to calendar',
    mark: 'happy',
    text: ['Done, Sam. Your first session starts at 6:00 pm. You’ll finish by 7:40 pm.'],
    proposal: initial,
    saved: true,
  },
  {
    ms: 4750,
    title: 'One more invite.',
    copy: 'A sample robotics invite overlaps the first hour. The calendar stays as it was while Sam reviews both commitments.',
    mark: 'reading',
    news: true,
    text: [
      'Sam, robotics club just invited you for 5:30. That overlaps your first hour of physics.',
      'If we move physics to 7, you can do both and finish by 8:40.',
    ],
    proposal: together,
  },
  {
    ms: 3300,
    title: 'Room for both.',
    copy: 'One approval adds the club meeting and moves physics. Nothing is sent to the school.',
    mark: 'happy',
    news: true,
    question: 'Update my week',
    text: ['You’re set for both. Your lab report is still due Wednesday at 9 am.'],
    proposal: together,
    saved: true,
  },
];
const Screen = memo(function Screen({ step, playing }: { step: Step; playing: boolean }) {
  const [written, write] = useState(() => (!playing && step.typing ? reply.length : 0));
  const main = useRef<HTMLElement>(null);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (!step.typing || !playing || reduced) return;
    const timer = setInterval(() => write((n) => Math.min(n + 1, reply.length)), 38);
    return () => clearInterval(timer);
  }, [step, playing, reduced]);
  useLayoutEffect(() => {
    const scroll = main.current;
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
  }, [step, written]);
  const field = step.typing ? (reduced ? reply : reply.slice(0, written)) : '';
  return (
    <div className="after" data-light="true" inert>
      <header className="bar">
        <div className="bar-side">
          <div className="menu-button">
            <Menu size={18} />
          </div>
        </div>
        <div className="identity">
          <Murshid mood={step.mark || 'idle'} length={field.length} />
          <span className="wordmark">Murshid</span>
        </div>
        <div className="bar-side end">
          <CalendarDays size={19} />
          <div className="profile">S</div>
        </div>
      </header>
      <main ref={main}>
        <div className="thread">
          <div className="stream">
            <div className="timestamp">{step.news ? 'Today, 3:05 pm' : 'Today, 3:00 pm'}</div>
            <div className="turn latest">
              {step.question && <div className="bubble student">{step.question}</div>}
              {step.loading ? <IntroActivity l={l} teams /> : step.news && !step.saved ? source : receipt}
              {step.thinking && (
                <Activity
                  steps={['Found the 90 min lab report', 'Checked your study hours']}
                  label="Murshid is thinking…"
                />
              )}
              {step.text?.map((line) => (
                <div className="bubble agent" key={line}>
                  {line}
                </div>
              ))}
            </div>
            {step.proposal && (
              <Invitation
                l={l}
                ar={false}
                offer={step.proposal}
                saved={!!step.saved}
                onSave={nothing}
                onOther={nothing}
                showUndo
                onMore={nothing}
                onUndo={nothing}
              />
            )}
          </div>
        </div>
      </main>
      <footer className="dock">
        <div className="composer">
          <span className="tool">
            <Plus size={22} />
          </span>
          <div className={'script-input' + (step.typing ? ' live' : '')}>
            {field || (step.thinking ? 'Checking…' : step.typing ? '' : 'Message Murshid…')}
          </div>
          <span className="send">{step.thinking ? <span className="stop" /> : <ArrowUp size={21} />}</span>
        </div>
        <span className="privacy-note">Fictional week · Scripted replay</span>
      </footer>
    </div>
  );
});
function Replay() {
  const [sequence, set] = useState(0),
    [index, select] = useState(0);
  const [running, play] = useState(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [elapsed, at] = useState(0);
  const [generation, refresh] = useState(0);
  const steps = sequence ? invite : words,
    step = steps[index];
  const ended = index === steps.length - 1 && elapsed >= step.ms;
  function jump(n: number) {
    select(Math.max(0, Math.min(n, steps.length - 1)));
    at(0);
    refresh((g) => g + 1);
  }
  function toggle() {
    if (ended) jump(0);
    play(!running);
  }
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const begin = performance.now() - elapsed;
    function tick(now: number) {
      const progress = Math.min(step.ms, now - begin);
      at(progress);
      if (progress >= step.ms) {
        if (index === steps.length - 1) play(false);
        else jump(index + 1);
      } else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, index, sequence, generation]);
  useEffect(() => {
    function navigate(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jump(index - 1);
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        jump(index + 1);
      }
      if (e.key === ' ' && e.target === document.body) {
        e.preventDefault();
        toggle();
      }
    }
    function suspend() {
      if (document.hidden) play(false);
    }
    document.addEventListener('keydown', navigate);
    document.addEventListener('visibilitychange', suspend);
    return () => {
      document.removeEventListener('keydown', navigate);
      document.removeEventListener('visibilitychange', suspend);
    };
  });
  const link = location.protocol === 'file:' ? './Murshid%20offline.html' : '/';
  return (
    <div className="replay" data-paused={!running}>
      <div className="topline">
        <strong>Murshid</strong>
        <span>Motion study</span>
        <a href={link}>
          Try it yourself
          <ArrowUpRight size={17} />
        </a>
      </div>
      <div className="stage">
        <section className="description" aria-label="Replay">
          <nav aria-label="Choose a story">
            {['After pottery', 'Robotics invite'].map((label, i) => (
              <button
                key={label}
                aria-pressed={i === sequence}
                onClick={() => {
                  set(i);
                  jump(0);
                  play(true);
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="words" key={sequence + '-' + index} aria-live="polite">
            <h2>{step.title}</h2>
            <p>{step.copy}</p>
          </div>
          <div className="transport">
            <div className="scrub">
              {steps.map((s, i) => (
                <button
                  type="button"
                  onClick={() => jump(i)}
                  key={i}
                  aria-label={s.title}
                  aria-current={index === i ? 'step' : undefined}
                >
                  <span>
                    <i
                      style={{
                        transform: 'scaleX(' + (index === i ? elapsed / step.ms : index > i ? 1 : 0) + ')',
                      }}
                    />
                  </span>
                </button>
              ))}
            </div>
            <div className="transport-row">
              <button
                className="play"
                aria-label={running ? 'Pause' : ended ? 'Replay' : 'Play'}
                onClick={toggle}
              >
                {running ? (
                  <Pause fill="currentColor" size={16} />
                ) : ended ? (
                  <RotateCcw size={18} />
                ) : (
                  <Play fill="currentColor" size={16} />
                )}
              </button>
              <button aria-label="Previous" disabled={!index} onClick={() => jump(index - 1)}>
                <ChevronLeft size={22} />
              </button>
              <button aria-label="Next" disabled={index === steps.length - 1} onClick={() => jump(index + 1)}>
                <ChevronRight size={22} />
              </button>
              <span className="counter">
                {index + 1} / {steps.length}
              </span>
            </div>
          </div>
        </section>
        <div className="phone" aria-hidden="true">
          <Screen key={sequence + '-' + index + '-' + generation} step={step} playing={running} />
        </div>
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<Replay />);
