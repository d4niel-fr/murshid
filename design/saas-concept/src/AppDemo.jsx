import { useEffect, useRef, useState } from 'react';
import { Bot } from './Bot';
import { WEEK, WeekStrip, GradeChart, SubjectBars, TrainingBars, Streak, Reply, R, Opps, Today, D } from './snippets';

const I = {
  today: 'M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z',
  plan: 'M5 5h14v15H5zM5 9h14M9 3v4M15 3v4',
  ask: 'M5 5h14v10H10l-5 4z',
  progress: 'M4 19h16M7 16v-5M12 16V7M17 16v-8',
  opps: 'M12 4l2.4 5 5.6.6-4.2 3.8 1.2 5.6L12 16.3 7 19l1.2-5.6L4 9.6 9.6 9z',
};
const Icon = ({ d }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /></svg>;
const TABS = [['today', 'Today'], ['plan', 'Plan'], ['ask', 'Ask'], ['progress', 'Progress'], ['opps', 'Chances']];

function TodayPage({ go }) {
  return (
    <div className="pg">
      <header className="pg__h">
        <p className="muted small">Monday 12 October</p>
        <h1 className="display pg__t">Morning, <em>Ahamed.</em></h1>
      </header>
      <div className="app-grid">
        <section className="card card--ink exam">
          <p className="card__k">Next exam</p>
          <p className="exam__t">Economics mid-term</p>
          <p className="exam__d"><b>2</b> days · Wed 14 Oct</p>
          <p className="dim small">3 deep-revision blocks planned. Past paper + mark scheme tonight at 19:00.</p>
        </section>
        <section className="card today-card">
          <div className="card__head"><p className="card__k">Today</p><button className="link" onClick={() => go('plan')}>Whole week</button></div>
          <Today />
        </section>
        <section className="card card--lime"><Streak /></section>
        <section className="card match">
          <p className="card__k">Next match</p>
          <p className="h3">vs Test British School</p>
          <p className="muted small">Thu 15 Oct · prep Wed night, lights out 22:00</p>
          <p className="pb"><b>4.17 s</b> sprint PB · Yo-Yo 19.6</p>
        </section>
        <section className="card hl">
          <p className="card__k">This week Murshid noticed</p>
          <ul>{D.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
        </section>
        <button className="card quick" onClick={() => go('ask')}>
          <Bot size={34} label="" mood="listening" />
          <span><b>Ask Murshid</b><span className="muted small">“Plan my week around my exams and training”</span></span>
        </button>
      </div>
    </div>
  );
}

function PlanPage() {
  const [day, setDay] = useState(0);
  return (
    <div className="pg">
      <header className="pg__h"><p className="muted small">12 – 18 October · saved to calendar</p><h1 className="display pg__t">Your <em>week.</em></h1></header>
      <div className="days" role="tablist">{WEEK.map((d, i) => <button key={d.d} role="tab" aria-selected={i === day} onClick={() => setDay(i)}><span>{d.d}</span><b>{d.n}</b></button>)}</div>
      <section className="card day-list">
        {WEEK[day].items.map(([t, s, k]) => <div key={t + s} className={`dl blk--${k || 'plain'}`}><b>{t}</b><span>{s}</span></div>)}
        <button className="add">+ Add a task</button>
      </section>
      <section className="card week-full"><WeekStrip /></section>
      <section className="card">
        <p className="card__k">Coming up · next 14 days</p>
        <ul className="up">{D.upcoming.map((u) => <li key={u.title}><span className="up__d">{new Date(u.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><b>{u.title}</b><span className="muted small">{u.kindLabel}</span></li>)}</ul>
      </section>
    </div>
  );
}

const PROMPTS = ['plan my week around my exams and training', 'I need to finish my essay by Friday, add it to my plan', 'can you write my history essay for me', 'I feel stressed because of exams', 'أشعر بتوتر بسبب الامتحانات', 'how many hours should I sleep', 'what is due this week'];
const AGENTS = { 'plan my week around my exams and training': ['Planner', 'Academics', 'Sports'], 'I feel stressed because of exams': ['Wellbeing'], 'أشعر بتوتر بسبب الامتحانات': ['Wellbeing'], 'how many hours should I sleep': ['Wellbeing'], 'can you write my history essay for me': ['Academics', 'Integrity'], 'what is due this week': ['Planner'], 'I need to finish my essay by Friday, add it to my plan': ['Planner'] };

function AskPage() {
  const [msgs, setMsgs] = useState([{ q: PROMPTS[0], a: R[PROMPTS[0]] }]);
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);
  const send = (q) => {
    if (busy) return; setBusy(true); setMsgs((m) => [...m, { q, a: null }]);
    setTimeout(() => { setMsgs((m) => m.map((x, i) => (i === m.length - 1 ? { ...x, a: R[q] } : x))); setBusy(false); }, 1100);
  };
  const left = PROMPTS.filter((p) => !msgs.some((m) => m.q === p));
  return (
    <div className="pg pg--chat">
      <header className="pg__h chat-h"><Bot size={44} mood={busy ? 'thinking' : 'idle'} label="Murshid" /><div><h1 className="display pg__t pg__t--s">Ask <em>Murshid</em></h1><p className="muted small">Five agents, eight guardrails, one answer.</p></div></header>
      <div className="thread">
        {msgs.map((m, i) => {
          const ar = /[؀-ۿ]/.test(m.q);
          return (
            <div key={i} className="turn" dir={ar ? 'rtl' : 'ltr'}>
              <p className="bub bub--me">{m.q}</p>
              {m.a ? (
                <div className="bot-turn">
                  <p className="chips">{(AGENTS[m.q] || ['Planner']).map((a) => <span key={a}>{a}</span>)}</p>
                  <Reply text={m.a} />
                  {i === 0 && <details className="how-worked"><summary>How Murshid worked this out</summary><ol><li>Goal: a week around Wednesday’s exam and Thursday’s match.</li><li>Read the timetable, 4 assessments and last week’s training.</li><li>Wrote 7 items into the planner and calendar.</li><li>Checked the reply against all 8 guardrails.</li></ol></details>}
                </div>
              ) : <p className="typing" aria-label="Murshid is typing"><i /><i /><i /></p>}
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <div className="composer">
        <div className="suggest">{left.slice(0, 4).map((p) => <button key={p} onClick={() => send(p)} dir="auto">{p}</button>)}</div>
        <div className="composer__in"><span className="muted">Ask anything about your week…</span><button className="btn btn--ink btn--s" onClick={() => left[0] && send(left[0])} aria-label="Send">↑</button></div>
      </div>
    </div>
  );
}

function ProgressPage() {
  const [focus, setFocus] = useState('economics');
  const s = D.subjects.find((x) => x.id === focus);
  return (
    <div className="pg">
      <header className="pg__h"><p className="muted small">{D.term}</p><h1 className="display pg__t">How it’s <em>going.</em></h1></header>
      <div className="app-grid app-grid--2">
        <section className="card card--ink avg">
          <p className="card__k">Average across 5 subjects</p>
          <p className="avg__n">{D.average}<span>%</span></p>
          <p className="dim small">Target {D.targetAvg}% · up {D.delta} points in 12 weeks</p>
        </section>
        <section className="card">
          <div className="card__head"><p className="card__k">{s.name} · rolling average</p></div>
          <div className="subj-tabs">{D.subjects.map((x) => <button key={x.id} aria-pressed={x.id === focus} onClick={() => setFocus(x.id)}>{x.name.split(' ')[0]}</button>)}</div>
          <GradeChart focus={focus} key={focus} />
        </section>
        <section className="card"><p className="card__k">Against target</p><SubjectBars /></section>
        <section className="card"><p className="card__k">Training minutes</p><TrainingBars /></section>
        <section className="card pbs">
          <p className="card__k">Personal bests</p>
          <div className="pbs__g">{[['4.17 s', '30m sprint'], ['19.6', 'Yo-Yo IR1 level'], ['55.46 s', '100m freestyle'], ['138.1 s', '200m IM']].map(([v, l]) => <p key={l}><b>{v}</b><span>{l}</span></p>)}</div>
        </section>
      </div>
    </div>
  );
}

function OppsPage() {
  return (
    <div className="pg">
      <header className="pg__h"><p className="muted small">Matched to Ahamed’s goals and grades</p><h1 className="display pg__t">Chances <em>worth taking.</em></h1></header>
      <div className="opp-list">
        {D.opps.map((o) => (
          <article className="card opp" key={o.title}>
            <div className="opp__top"><span className="tag">{o.typeLabel}</span><span className="opp__m"><b>{o.matchScore}</b> match</span></div>
            <p className="h3">{o.title.replace(' (Demo)', '')}</p>
            <p className="muted small">{o.organizer.replace(' (Demo)', '')} · {o.costAed ? `AED ${o.costAed.toLocaleString()}` : 'Free'} · {o.daysLeft} days left</p>
            <p className="opp__why">{o.why}</p>
            <div className="opp__b"><button className="btn btn--ink btn--s">Add to plan</button><button className="btn btn--ghost btn--s">Save</button></div>
          </article>
        ))}
      </div>
    </div>
  );
}

export default function AppDemo({ page = 'today' }) {
  const go = (p) => { location.hash = `#/app/${p}`; };
  useEffect(() => { scrollTo(0, 0); }, [page]);
  const P = { today: TodayPage, plan: PlanPage, ask: AskPage, progress: ProgressPage, opps: OppsPage }[page] || TodayPage;
  return (
    <div className="app">
      <aside className="side">
        <a href="#/" className="logo"><Bot size={30} label="" /><span className="logo__word">murshid</span></a>
        <nav>{TABS.map(([k, t]) => <a key={k} href={`#/app/${k}`} aria-current={k === page ? 'page' : undefined}><Icon d={I[k]} />{t === 'Chances' ? 'Opportunities' : t}</a>)}</nav>
        <div className="side__me"><span className="av">AM</span><span><b>Ahamed Mehta</b><i>Grade 11 · 11B</i></span></div>
        <a href="#/teacher" className="side__switch">Switch to teacher view →</a>
      </aside>
      <div className="topbar"><a href="#/" className="logo"><Bot size={26} label="" /><span className="logo__word">murshid</span></a><span className="av">AM</span></div>
      <main className="app__main"><P go={go} /></main>
      <nav className="tabs" aria-label="App">{TABS.map(([k, t]) => <a key={k} href={`#/app/${k}`} aria-current={k === page ? 'page' : undefined}><Icon d={I[k]} /><span>{t}</span></a>)}</nav>
    </div>
  );
}
