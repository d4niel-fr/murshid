'use client';

import { useMemo, useRef, useState } from 'react';
import { Avatar, Check } from './avatars';
import D from './data.json';
import T from './teacher.json';
import { Bot } from './bot';

/* Small, live product pieces built from the seeded demo student (Ahamed Mehta, Grade 11).
   Everything is HTML/SVG, so it reflows on a phone instead of shrinking a desktop screenshot. */

export const WEEK = [
  { d: 'Mon', n: 12, items: [['Deep revision', 'Economics', 'lime'], ['English homework', '16:30', ''], ['Football', '17:30', 'ink']] },
  { d: 'Tue', n: 13, items: [['Deep revision', 'Economics', 'lime'], ['Swimming', '06:00', 'teal']] },
  { d: 'Wed', n: 14, items: [['Exam', 'Economics mid-term', 'exam'], ['Match prep', 'lights out 22:00', '']] },
  { d: 'Thu', n: 15, items: [['Match', 'vs Test British School', 'ink'], ['Swimming', '06:00', 'teal']] },
  { d: 'Fri', n: 16, items: [['Finish my essay', '17:00 · 45 min', 'new'], ['Rest evening', 'no screens after 21:30', '']] },
  { d: 'Sat', n: 17, items: [['Tideline block', 'orders + design', 'gold'], ['Swimming', '07:00', 'teal']] },
  { d: 'Sun', n: 18, items: [['Weekly review', '20 min', '']] },
];

export function WeekStrip({ today = 0 }) {
  return (
    <div className="week" role="table" aria-label="Ahamed's week, 12 to 18 October">
      {WEEK.map((day, i) => (
        <div className={`week__day${i === today ? ' is-today' : ''}`} role="row" key={day.d}>
          <p className="week__h" role="rowheader"><span>{day.d}</span><b>{day.n}</b></p>
          <div className="week__items">
            {day.items.map(([t, s, k]) => <p className={`blk blk--${k || 'plain'}`} role="cell" key={t + s}><b>{t}</b><span>{s}</span></p>)}
          </div>
        </div>
      ))}
    </div>
  );
}

const SUBJ_SHORT = { maths: 'Maths', economics: 'Economics', business: 'Business', physics: 'Physics', english: 'English' };

/** Grade trend: Economics carries the story (ink + lime end dot), the other four sit quietly in grey. Hover for values. */
export function GradeChart({ focus = 'economics', height = 168 }) {
  const W = 320; const H = height; const pad = { l: 26, r: 34, t: 12, b: 22 };
  const lo = 78; const hi = 94;
  const xs = (i) => pad.l + (i * (W - pad.l - pad.r)) / (D.trend.length - 1);
  const ys = (v) => pad.t + ((hi - v) * (H - pad.t - pad.b)) / (hi - lo);
  const keys = Object.keys(SUBJ_SHORT);
  const path = (k) => D.trend.map((r, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)} ${ys(r[k]).toFixed(1)}`).join('');
  const target = D.subjects.find((s) => s.id === focus).target;
  const [hover, setHover] = useState(null);
  const svg = useRef(null);
  const move = (e) => {
    const r = svg.current.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((x - pad.l) / (W - pad.l - pad.r)) * (D.trend.length - 1));
    setHover(Math.max(0, Math.min(D.trend.length - 1, i)));
  };
  const last = D.trend.length - 1; const hv = hover ?? last;
  return (
    <figure className="chart">
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="chart__svg" onPointerMove={move} onPointerLeave={() => setHover(null)} role="img"
        aria-label={`Economics rolling average rose from ${D.trend[0].economics}% to ${D.trend[last].economics}% this term; target ${target}%.`}>
        {[80, 85, 90].map((v) => <g key={v}><line x1={pad.l} x2={W - pad.r} y1={ys(v)} y2={ys(v)} className="chart__grid" /><text x={pad.l - 6} y={ys(v) + 3} className="chart__tick" textAnchor="end">{v}</text></g>)}
        <line x1={pad.l} x2={W - pad.r} y1={ys(target)} y2={ys(target)} className="chart__target" />
        <text x={W - pad.r + 4} y={ys(target) + 3} className="chart__tick">{target}</text>
        {keys.filter((k) => k !== focus).map((k) => <path key={k} d={path(k)} className="chart__line chart__line--muted" />)}
        <path d={path(focus)} className="chart__line chart__line--focus" />
        <line x1={xs(hv)} x2={xs(hv)} y1={pad.t} y2={H - pad.b} className="chart__cross" opacity={hover == null ? 0 : 1} />
        <circle cx={xs(hv)} cy={ys(D.trend[hv][focus])} r="5.5" className="chart__dot" />
        {[0, 3, last].map((i) => <text key={i} x={xs(i)} y={H - 6} className="chart__tick" textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}>{D.trend[i].label}</text>)}
      </svg>
      <figcaption className="chart__tip"><b>{D.trend[hv][focus]}%</b> Economics · {D.trend[hv].label}</figcaption>
    </figure>
  );
}

export function SubjectBars({ limit = 5 }) {
  const rows = [...D.subjects].sort((a, b) => (b.target - b.current) - (a.target - a.current)).slice(0, limit);
  return (
    <ul className="sbars">
      {rows.map((s) => {
        const pos = (v) => `${((v - 70) / 30) * 100}%`;
        return (
          <li key={s.id}>
            <p className="sbars__n">{SUBJ_SHORT[s.id]}<span>{s.current}<i>/ {s.target}</i></span></p>
            <div className="sbars__track" aria-hidden="true"><i style={{ width: pos(s.current) }} /><b style={{ left: pos(s.target) }} /></div>
            <p className={`sbars__d ${s.delta12w >= 2 ? 'up' : ''}`}>{s.delta12w > 0 ? '+' : ''}{s.delta12w} in 12 wks</p>
          </li>
        );
      })}
    </ul>
  );
}

/** Weekly training minutes, football + swimming stacked against the 550-minute weekly target. */
export function TrainingBars() {
  const rows = D.training.slice(1); const target = 550; const max = 760;
  return (
    <figure className="tbars" aria-label="Weekly training minutes for the last seven weeks">
      <div className="tbars__plot">
        <i className="tbars__target" style={{ bottom: `${(target / max) * 100}%` }}><span>target 550 min</span></i>
        {rows.map((r) => (
          <div className="tbars__col" key={r.label} title={`${r.label}: football ${r.football} min, swimming ${r.swimming} min`}>
            <span className="tbars__sw" style={{ height: `${(r.swimming / max) * 100}%` }} />
            <span className="tbars__fb" style={{ height: `${(r.football / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="tbars__x">{rows.map((r) => <span key={r.label}>{r.label.split(' ')[0]}</span>)}</div>
      <figcaption className="legend"><span className="sw sw--ink" />Football<span className="sw sw--teal" />Swimming</figcaption>
    </figure>
  );
}

export function SleepRing({ size = 132 }) {
  const r = 52; const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} className="ring__bg" />
        <circle cx="60" cy="60" r={r} className="ring__fg" strokeDasharray={`${c * (8 / 12)} ${c}`} transform="rotate(-90 60 60)" />
        <circle cx="60" cy="60" r={r} className="ring__fg2" strokeDasharray={`${c * (2 / 12)} ${c}`} strokeDashoffset={-c * (8 / 12)} transform="rotate(-90 60 60)" />
      </svg>
      <p><b>8–10</b><span>hours</span></p>
    </div>
  );
}

export function Streak() {
  const days = 28; const on = D.student.streak;
  return (
    <div className="streak">
      <p className="streak__n"><b>{on}</b><span>day study streak</span></p>
      <div className="streak__grid" aria-hidden="true">{Array.from({ length: days }, (_, i) => <i key={i} className={i >= days - on ? 'on' : ''} />)}</div>
      <p className="muted">Longest: {D.student.longest} days</p>
    </div>
  );
}

const md = (t) => t.split('\n').filter(Boolean);
export function Reply({ text, compact = false }) {
  const lines = md(text);
  return (
    <div className="reply">
      {(compact ? lines.slice(0, 3) : lines).map((l, i) => l.startsWith('**') ? <p className="reply__h" key={i}>{l.replace(/\*\*/g, '')}</p>
        : /^\d\./.test(l) ? <p className="reply__li" key={i}><i>{l[0]}</i>{l.slice(3)}</p> : <p key={i}>{l}</p>)}
    </div>
  );
}

export function Chat({ ask, reply, agents = [], compact, ar = false, bot = true }) {
  return (
    <div className={`chat${ar ? ' chat--ar' : ''}`} dir={ar ? 'rtl' : 'ltr'} lang={ar ? 'ar' : 'en'}>
      <p className="bub bub--me">{ask}</p>
      <div className="chat__bot">
        {bot && <Bot size={28} label="" />}
        <div>
          {agents.length > 0 && <p className="chips">{agents.map((a) => <span key={a}>{a}</span>)}</p>}
          <Reply text={reply} compact={compact} />
        </div>
      </div>
    </div>
  );
}

export const R = D.replies;

export function TaskAdded() {
  return (
    <div className="added">
      <p className="bub bub--me">I need to finish my essay by Friday, add it to my plan</p>
      <div className="added__card"><span className="tick" aria-hidden="true"><Check /></span><div><b>Added “Finish my essay”</b><span>Fri 16 Oct · 17:00 · 45 min</span></div></div>
      <p className="muted small">Added as one task. The rest of the plan stays put.</p>
    </div>
  );
}

export function Opps({ limit = 3 }) {
  return (
    <ul className="opps">
      {D.opps.slice(0, limit).map((o) => (
        <li key={o.title}>
          <div><p className="opps__t">{o.title.replace(' (Demo)', '')}</p><p className="muted small">{o.typeLabel} · {o.costAed ? `AED ${o.costAed.toLocaleString()}` : 'Free'} · {o.daysLeft} days left</p></div>
          <span className="opps__m" title="Match">{o.matchScore}</span>
        </li>
      ))}
    </ul>
  );
}

export function CV() {
  return (
    <div className="cv">
      <p className="cv__name">Ahamed Mehta</p>
      <p className="muted small">Grade 11 · Founder, Tideline · Vice-captain U18 football · Competitive swimmer</p>
      <div className="cv__row"><b>AED 19,144</b><span>Tideline revenue · 119 orders · 76 customers</span></div>
      <div className="cv__row"><b>4.17 s</b><span>30m sprint, personal best</span></div>
      <div className="cv__row"><b>55.46 s</b><span>100m freestyle, goal under 55.0</span></div>
    </div>
  );
}

export const GUARDS = [
  ['Consent', 'Parents opt in before anything runs.'],
  ['School separation', 'Each school is its own tenant.'],
  ['Human approval', 'A teacher signs off every wellbeing flag.'],
  ['Audit log', 'Every staff action is recorded.'],
  ['Data minimised', 'Only what planning needs, and none of it is sold.'],
  ['Wellbeing', 'Crisis words route to a person and 800-HOPE.'],
  ['Academic integrity', 'Explains and gives feedback. The work stays the student’s.'],
  ['Prompt injection', 'Text in uploads can’t give orders.'],
];

export function Helpline() {
  return (
    <div className="help">
      <p className="eyebrow">If it ever feels like too much</p>
      <p className="help__n">800-HOPE</p>
      <p className="muted small">UAE Mental Support Line · 800 4673</p>
      <p className="help__row"><span><b>999</b> emergency</span><span><b>116111</b> child helpline</span></p>
    </div>
  );
}

export function TeacherTable({ limit = 5 }) {
  const rows = T.students.slice(0, limit);
  return (
    <table className="tt">
      <thead><tr><th>Student</th><th>Average</th><th className="hide-s">Goals</th><th>Overdue</th></tr></thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.name}>
            <td><Avatar name={s.name} size={34} /><span><b>{s.name}</b><i>{s.classLabel}</i></span></td>
            <td className="num">{s.average}%</td>
            <td className="hide-s"><span className="bar"><i style={{ width: `${s.goalsProgress}%` }} /></span></td>
            <td>{s.overdue ? <span className="flag">{s.overdue} overdue</span> : <span className="ok">On track</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Approval() {
  return (
    <div className="appr">
      <p className="eyebrow">Needs a teacher · Wellbeing</p>
      <p className="appr__t">A Grade 11 student mentioned exam stress.</p>
      <p className="muted small">Murshid replied with a lighter week and the 800-HOPE line. Suggested: a check-in after Wednesday’s mid-term.</p>
      <div className="appr__b"><button className="btn btn--ink btn--s">Approve check-in</button><button className="btn btn--ghost btn--s">Edit</button></div>
    </div>
  );
}

export function Today() {
  return (
    <ul className="today">
      {D.today.map((t) => (
        <li key={t.title} className={t.overdue ? 'is-late' : ''}>
          <span className="today__t">{t.time}</span>
          <div><b>{t.title.replace(': School 1st XI football (U18)', '')}</b><span>{t.durationMinutes} min{t.overdue ? ' · overdue from Fri' : ''}</span></div>
        </li>
      ))}
    </ul>
  );
}

export { D };
