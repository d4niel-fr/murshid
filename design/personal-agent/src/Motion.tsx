// The phone is an inert replay. Only the review controls accept input.
import { createRoot } from 'react-dom/client';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { dayLabel, now } from '@/components/judges/week';
import './clay/foundation.css';
import { formatDay } from './plan';
import { Invitation } from './Invitation';
import { Murshid } from './Presence';
import { Welcome, Starters } from './clay/history/Opening';
import { Response } from './clay/Response';
import { Composer } from './clay/composer';
import { ClayButton, ClayIconButton, ClaySwitch } from './clay/controls';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Info,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
} from './clay/glyphs';
import { ClayIcon } from './clay/icons';
import { english, frameAt, stories, type Step } from './clay/replay/stories';
import './motion.css';

const noop = () => {};
const preferences = new URLSearchParams(location.search);
const variant = preferences.get('headphones') === 'lime' ? 'lime' : 'peach';
const locale = { ar: false, l: english };
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const offline = location.protocol === 'file:' ? './Murshid%20offline.html' : '/offline';
const date = dayLabel(now.day, false) + ', ' + formatDay(now.day, false);

type SceneProps = Omit<ReturnType<typeof frameAt>, 'index'>;
const Scene = memo(function Scene({ step, mood, checks, field, reveal, pressing }: SceneProps) {
  const reader = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const { turn, proposal, saved, greeting } = step;
  const composer = (
    <Composer
      {...locale}
      role="student"
      value={field}
      pending={!!turn.pending}
      online={false}
      inputRef={input}
      read={greeting ? '' : turn.messages.join(' ')}
      onChange={noop}
      onSend={noop}
      onStop={noop}
      onTools={noop}
      onGuide={noop}
    />
  );

  // Start with the question. On short displays bring the decision or chart
  // into view after the reply. Leave the scroll area usable while paused.
  useLayoutEffect(() => {
    const area = reader.current!;
    const chart = area.querySelector<HTMLElement>('.answer-chart');
    const top = !reveal
      ? 0
      : chart
        ? chart.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop - 8
        : area.scrollHeight;
    const smooth = reveal && !area.closest('[data-paused="true"], [data-reduced="true"]');
    area.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  }, [step, reveal]);

  return (
    <section
      className="phone"
      aria-label="Conversation preview"
      data-pressing={!!pressing}
      data-typing={!!step.draft}
      data-greeting={!!greeting}
    >
      <div className="motion-heading" inert>
        {greeting ? (
          <strong>New chat</strong>
        ) : (
          <>
            <Murshid variant={variant} mood={mood} size={46} />
            <strong>Murshid</strong>
          </>
        )}
        <span>{date}</span>
      </div>
      <div
        className="motion-reader"
        role="region"
        tabIndex={0}
        ref={reader}
        aria-label="Scroll the sample conversation"
      >
        <div className="motion-thread" inert>
          {greeting ? (
            <div className="motion-greeting">
              <Welcome role="student" {...locale} variant={variant} mood={mood} />
              {composer}
              <Starters
                {...locale}
                role="student"
                report
                hasJobs={false}
                send={noop}
                open={noop}
                planning={noop}
                free={noop}
              />
            </div>
          ) : (
            <Response
              {...locale}
              standalone={false}
              turn={turn.pending ? { ...turn, steps: turn.steps?.slice(0, checks) } : turn}
              first={false}
              recent
              arrival={false}
              draft={false}
              teams
              role="student"
              mood={mood}
              variant={variant}
              onRetry={noop}
              open={noop}
              stop={noop}
              reply={noop}
              expand={noop}
            />
          )}
          {proposal && (
            <Invitation
              {...locale}
              offer={proposal}
              saved={!!saved}
              onEdit={proposal.physicsOnly ? noop : undefined}
              onSave={noop}
              onMore={noop}
              onOther={noop}
              onCancel={noop}
              onUndo={noop}
              showUndo
            />
          )}
        </div>
      </div>
      {!greeting && (
        <div className="motion-composer" inert>
          {composer}
        </div>
      )}
    </section>
  );
});

function timestamp(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function Transcript({ step }: { step: Step }) {
  const { turn, draft } = step;
  return (
    <span className="visually-hidden">
      {[turn.question, ...turn.messages, draft].filter(Boolean).join(' ')}
    </span>
  );
}

function Replay() {
  const [story, choose] = useState(stories[0]);
  const [systemReduced, system] = useState(preference.matches);
  const [manualReduced, reduce] = useState(false);
  const [dark, setDark] = useState(preferences.get('theme') === 'dark');
  const [caption, showCaption] = useState(false);
  const [running, play] = useState(!systemReduced && !document.hidden);
  const [position, seek] = useState(0);
  const reduced = systemReduced || manualReduced;
  const { steps, duration } = story;
  const { index, ...frame } = frameAt(story, position, reduced);
  const { step } = frame;
  const ended = position >= duration;
  const playing = running && !ended;
  const action = playing ? 'Pause' : ended ? 'Replay' : 'Play';

  // One monotonic playhead for every scene. Keep the phone out of the frame
  // loop except at a transition, a new check, or a change in the draft text.
  useEffect(() => {
    if (!playing) return;
    let request: number;
    let last = performance.now();
    function tick(now: number) {
      const elapsed = now - last;
      if (elapsed >= 1000 / 30) {
        seek((ms) => Math.min(ms + elapsed, duration));
        last = now;
      }
      request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [playing, story, duration]);

  useEffect(() => {
    function suspend() {
      if (document.hidden) play(false);
    }
    function changed() {
      system(preference.matches);
      if (preference.matches) play(false);
    }
    preference.addEventListener('change', changed);
    document.addEventListener('visibilitychange', suspend);
    return () => {
      preference.removeEventListener('change', changed);
      document.removeEventListener('visibilitychange', suspend);
    };
  }, []);

  function toggle() {
    if (ended) seek(0);
    play(!playing);
  }
  function jump(next: number) {
    const target = steps[next];
    if (!target) return;
    play(false);
    // A manual step should show a legible message, even with no autoplay.
    seek(target.draft || target.turn.pending ? target.end - 550 : target.start);
  }
  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented) return;
      const target = event.target as HTMLElement;
      if (target.matches('input') && event.key !== ' ') return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        jump(index + (event.key === 'ArrowLeft' ? -1 : 1));
      } else if (event.key === ' ' && !target.closest('button, a')) {
        event.preventDefault();
        if (!event.repeat) toggle();
      }
    }
    document.addEventListener('keydown', navigate);
    return () => document.removeEventListener('keydown', navigate);
  }, [index, story, playing, ended]);

  return (
    <div
      className="clay-app replay"
      data-theme={dark ? 'dark' : 'light'}
      data-paused={!playing}
      data-reduced={reduced}
      dir="ltr"
    >
      <header className="motion-bar">
        <ClayIcon name="chat" size={32} />
        <strong>Murshid</strong>
        <h1>Motion study</h1>
        <ClayIconButton
          compact
          tone="quiet"
          aria-label={dark ? 'Light mode' : 'Dark mode'}
          onClick={() => setDark(!dark)}
          icon={dark ? <Sun size={20} /> : <Moon size={20} />}
        />
        <a href={offline}>
          Try it yourself <ArrowUpRight size={17} />
        </a>
      </header>
      <main className="motion-stage">
        <nav aria-label="Choose a story" className="motion-paths">
          {stories.map((path) => (
            <button
              key={path.name}
              aria-pressed={story === path}
              onClick={() => {
                choose(path);
                seek(0);
                play(!reduced);
              }}
            >
              <ClayIcon name={path.icon} size={31} />
              {path.name}
            </button>
          ))}
        </nav>
        <section className="motion-caption" aria-label="Current scene" aria-live="polite" aria-atomic="true">
          <div className="motion-index">
            Scene {index + 1} of {steps.length}
            <button
              type="button"
              aria-label="Scene description"
              aria-expanded={caption}
              aria-controls="scene-note"
              onClick={() => showCaption(!caption)}
            >
              <Info size={17} />
            </button>
          </div>
          <div key={step.title} className="motion-copy">
            <h2>{step.title}</h2>
            <p id="scene-note" data-open={caption}>
              {step.copy}
            </p>
            <Transcript step={step} />
          </div>
        </section>
        <section className="motion-transport" aria-label="Playback">
          <div className="motion-seek">
            <div className="motion-track" aria-hidden="true">
              {steps.map((s) => (
                <span key={s.start} style={{ flex: s.ms }}>
                  <i
                    style={{
                      transform: 'scaleX(' + Math.max(0, Math.min(1, (position - s.start) / s.ms)) + ')',
                    }}
                  />
                </span>
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={duration}
              step={50}
              value={position}
              aria-label="Seek in story"
              aria-valuetext={timestamp(position) + ' of ' + timestamp(duration) + ', ' + step.title}
              onPointerDown={() => play(false)}
              onChange={(e) => {
                play(false);
                seek(e.currentTarget.valueAsNumber);
              }}
            />
          </div>
          <div className="motion-actions">
            <ClayButton
              className="motion-play"
              onClick={toggle}
              aria-label={action}
              aria-keyshortcuts="Space"
              icon={playing ? <Pause size={19} /> : ended ? <RotateCcw size={18} /> : <Play size={19} />}
            >
              {action}
            </ClayButton>
            <ClayIconButton
              aria-label="Previous"
              title="Previous scene"
              aria-keyshortcuts="ArrowLeft"
              disabled={!index}
              onClick={() => jump(index - 1)}
              icon={<ChevronLeft size={22} />}
            />
            <ClayIconButton
              aria-label="Next"
              title="Next scene"
              aria-keyshortcuts="ArrowRight"
              disabled={index === steps.length - 1}
              onClick={() => jump(index + 1)}
              icon={<ChevronRight size={22} />}
            />
            <ClayIconButton
              tone="quiet"
              aria-label="Restart story"
              title="Restart story"
              onClick={() => {
                seek(0);
                play(!reduced);
              }}
              icon={<RotateCcw size={19} />}
            />
            <span className="motion-time">
              {timestamp(position)} <span>/ {timestamp(duration)}</span>
            </span>
          </div>
          <div className="motion-details">
            <span>Offline replay · Sample week</span>
            <label>
              Reduce motion
              <ClaySwitch
                label="Reduce motion"
                checked={reduced}
                disabled={systemReduced}
                onCheckedChange={(value) => {
                  reduce(value);
                  play(false);
                }}
              />
            </label>
          </div>
        </section>
        <Scene {...frame} />
      </main>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<Replay />);
