import { useState } from 'react';
import { Bot } from './Bot';
import { TeacherTable, Approval, D } from './snippets';
import T from './teacher.json';

export default function Teacher() {
  const [posted, setPosted] = useState(false);
  const o = T.overview;
  return (
    <div className="app app--teacher">
      <aside className="side">
        <a href="#/" className="logo"><Bot size={30} label="" /><span className="logo__word">murshid</span><span className="tag tag--s">Schools</span></a>
        <nav>
          {['Overview', 'Students', 'Assignments', 'Wellbeing', 'Reports', 'Audit log'].map((t, i) => <a key={t} href="#/teacher" aria-current={i === 0 ? 'page' : undefined}>{t}</a>)}
        </nav>
        <div className="side__me"><span className="av">RB</span><span><b>Ms. Ritu Bansal</b><i>Economics · Demo school</i></span></div>
        <a href="#/app" className="side__switch">Switch to student view →</a>
      </aside>
      <div className="topbar"><a href="#/" className="logo"><Bot size={26} label="" /><span className="logo__word">murshid</span></a><span className="av">RB</span></div>
      <main className="app__main">
        <div className="pg">
          <header className="pg__h"><p className="muted small">Monday 12 October · demo data</p><h1 className="display pg__t">Good morning, <em>Ms. Bansal.</em></h1></header>
          <div className="kpis">
            {[[o.students, 'students'], [o.overdueTasks, 'overdue tasks'], [o.upcomingAssessments7d, 'assessments in 7 days'], [1, 'approval waiting']].map(([n, l]) => <div className="kpi" key={l}><b>{n}</b><span>{l}</span></div>)}
          </div>
          <div className="app-grid app-grid--t">
            <section className="card t-table"><div className="card__head"><p className="card__k">Students</p><span className="muted small">sorted by name</span></div><TeacherTable /></section>
            <section className="card t-appr"><Approval /></section>
            <section className="card t-post">
              <p className="card__k">Post an assignment</p>
              <label className="field"><span>Title</span><input defaultValue="Elasticity problem set" /></label>
              <label className="field"><span>Due</span><input defaultValue="Thu 22 Oct" /></label>
              <button className="btn btn--ink btn--block" onClick={() => setPosted(true)}>{posted ? 'Posted · 5 weeks replanned' : 'Post and replan every week'}</button>
              <p className="muted small">Each student gets the work as a task, placed on a day that fits their week.</p>
            </section>
            <section className="card t-up">
              <p className="card__k">Ahamed · coming up</p>
              <ul className="up">{D.upcoming.slice(0, 4).map((u) => <li key={u.title}><span className="up__d">{new Date(u.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><b>{u.title}</b></li>)}</ul>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
