import { Avatar } from './avatars';
import { Bot } from './bot';

/* Product panels for the "What it does" rows. Synthetic demo data, shaped like the real teacher portal and student record. */

const CLASS = [
  { n: 'Mariam Khalil', i: 'MK', load: 64, s: 'ahead' },
  { n: 'Omar Siddiqui', i: 'OS', load: 71, s: 'on' },
  { n: 'Yusuf Al Amiri', i: 'YA', load: 95, s: 'time' },
  { n: 'Sara Nasser', i: 'SN', load: 58, s: 'on' },
  { n: 'Ahmed Rashid', i: 'AR', load: 88, s: 'support' },
];
const STATUS = {
  ahead: ['Ready for extension', 'st--ahead'],
  on: ['On track', 'st--on'],
  time: ['Same task, more time', 'st--time'],
  support: ['Needs support', 'st--support'],
};

/** Teacher view: every student's readiness for the next task, and how full their week already is. */
export function Readiness() {
  return (
    <div className="rd">
      <div className="rd__head"><span>Grade 11 Economics</span><span className="muted">26 students</span></div>
      <ul>
        {CLASS.map((c) => (
          <li key={c.n}>
            <Avatar name={c.n} size={34} />
            <b>{c.n}</b>
            <span className="rd__load" title={`Week ${c.load}% full`}><i style={{ width: `${c.load}%` }} className={c.load >= 85 ? 'hot' : ''} /></span>
            <span className={`st ${STATUS[c.s][1]}`}>{STATUS[c.s][0]}</span>
          </li>
        ))}
      </ul>
      <p className="rd__sum">2 need support · 3 need more time · 4 ready for extension</p>
    </div>
  );
}

const DAYS = [['Mon', 71], ['Tue', 92], ['Wed', 64], ['Thu', 48]];
/** Teacher view: the day to set homework so the most students hand it in on time. */
export function HomeworkDay() {
  return (
    <div className="hw">
      <p className="hw__k">Essay, 45 min · due within 3 school days</p>
      <div className="hw__bars">
        {DAYS.map(([d, v]) => (
          <div key={d} className={v === 92 ? 'is-best' : ''}>
            <span className="hw__v">{v}%</span>
            <i style={{ height: `${v}%` }} />
            <span className="hw__d">Set {d}</span>
          </div>
        ))}
      </div>
      <div className="hw__best">
        <p><b>Set Tuesday, due Thursday</b></p>
        <p className="small">24 of 26 likely on time · 2 at risk, give them the scaffolded version</p>
      </div>
    </div>
  );
}

const FILES = [
  ['Certificate', 'Volunteering award, Bronze', 'Mar 2026'],
  ['Award', 'Robotics regional, 2nd place', 'Feb 2026'],
  ['Report', 'Term 1 report card', 'Dec 2025'],
  ['Certificate', 'First aid course', 'Nov 2025'],
  ['Project', 'School newsletter, editor', 'Sep 2025'],
];
/** Student record: certificates, awards and reports, kept in one place from the first year. */
export function Record() {
  return (
    <div className="rec">
      <ul>
        {FILES.map(([k, t, d]) => (
          <li key={t}>
            <span className="rec__ic" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 1.5h5.5L13 5v9.5H4z M9.5 1.5V5H13" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg></span>
            <span className="rec__t"><b>{t}</b><i>{k} · {d}</i></span>
            <span className="rec__ok">In CV</span>
          </li>
        ))}
      </ul>
      <p className="rec__foot muted small">38 items since Grade 7, all feeding the CV</p>
    </div>
  );
}

const DONE = [
  ['in', 'Added “Robotics regional, 2nd place” to your LinkedIn draft'],
  ['cal', 'Museum trip permission form due Thursday. Reminder set for tonight'],
  ['list', 'Summer programme application: checklist made, deadline in your calendar'],
  ['move', 'Essay draft moved to Saturday. You have 3 tests this week'],
];
const Ic = ({ k }) => {
  if (k === 'in') return <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="2.5" fill="currentColor" /><path d="M4.6 6.6v4.8M4.6 4.6v.01M7.4 11.4V6.6M7.4 8.6c0-1.2 3.6-2.4 3.6.6v2.2" stroke="var(--card)" strokeWidth="1.4" strokeLinecap="round" fill="none" /></svg>;
  if (k === 'cal') return <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>;
  if (k === 'list') return <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M6 4h8M6 8h8M6 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
  return <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2 8h10M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
};
/** The small stuff, handled: LinkedIn kept current, forms and deadlines tracked. */
export function SmallStuff() {
  return (
    <div className="done">
      <p className="done__k">Handled this week</p>
      <ul>{DONE.map(([k, t]) => <li key={t}><span className="done__ic"><Ic k={k} /></span><span>{t}</span></li>)}</ul>
    </div>
  );
}

/** One heavy week, seen from both sides. */
export function BothSides() {
  return (
    <div className="both">
      <div className="both__card">
        <p className="both__k"><Avatar name="Yusuf Al Amiri" size={22} />Yusuf sees</p>
        <p className="both__t">Heavy week: 3 tests and a match on Thursday.</p>
        <p className="small muted">Essay draft moved to Saturday morning, 45 min. Revision split into three short blocks.</p>
      </div>
      <div className="both__card both__card--ink">
        <p className="both__k"><Avatar name="Ms Huda Saleh" size={22} />His teacher sees</p>
        <p className="both__t">Yusuf · week 95% full</p>
        <p className="small dim">Up to date in Economics. Suggested: same task, due 2 school days later.</p>
      </div>
    </div>
  );
}

const PLAN = [['Mon', 'Physics revision', '45 min'], ['Tue', 'Swim training, light homework', '20 min'], ['Wed', 'Mid-term, then a rest evening', ''], ['Thu', 'Match day, no study block', ''], ['Fri', 'English essay draft', '40 min']];
/** Ask Murshid planning a week: the request, the plan it saved and how it got there. */
export function PlanChat() {
  return (
    <div className="pc">
      <p className="pc__q"><span className="bub">Plan my week around my mid-term and both sports</span></p>
      <div className="pc__a">
        <Bot size={30} label="" track={false} />
        <div className="pc__body">
          <p className="reply__h">Your week</p>
          <p className="pc__t">Saved a 7-day plan around Wednesday’s physics mid-term, Tuesday’s swim training and Thursday’s match.</p>
          <ul className="pc__plan">{PLAN.map(([d, t, m]) => <li key={d}><b>{d}</b><span>{t}</span><em>{m}</em></li>)}</ul>
          <p className="pc__how"><span>How Murshid worked this out</span><span>4 steps · 3 tools · 5 changes</span></p>
        </div>
      </div>
    </div>
  );
}
