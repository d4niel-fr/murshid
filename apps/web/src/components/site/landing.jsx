'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { openStudent, TEACHER_DEMO_URL } from '@/lib/demo';
import ScrollVelocity from './rb/ScrollVelocity';
import ScrollReveal from './rb/ScrollReveal';
import Counter from './rb/Counter';
import Magnet from './rb/Magnet';
import '@fontsource-variable/newsreader';
import './site.css';
import { Bot, Traveller, SeatStar } from './bot';
import T from './teacher.json';
const T_OVER = T.overview;
import { Chat, R, GUARDS, Helpline, TeacherTable, Approval } from './snippets';
import { Readiness, HomeworkDay, Record, SmallStuff, BothSides } from './product';
import { Avatar, Check } from './avatars';
import { landingMotion } from './motion';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

/** Open the no-sign-up student demo (Ahamed, Grade 11). */
const demo = (e) => { e.preventDefault(); openStudent(); };

const Arrow = () => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8h9M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function Logo({ home = false }) {
  return (
    <a href="/" className="logo" aria-label="Murshid home">
      {home ? <span className="logo__seat" data-home aria-hidden="true"><SeatStar /></span> : <Bot size={30} label="" />}
      <span className="logo__word">Murshid<span className="logo__sq" aria-hidden="true"><i /><i /><i /></span></span>
    </a>
  );
}

function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const f = () => setScrolled(scrollY > 12); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('menu-open', open);
    if (open) lenis?.stop(); else lenis?.start();
    if (!open) return;
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    const wide = () => { if (innerWidth >= 1040) setOpen(false); };
    addEventListener('keydown', esc); addEventListener('resize', wide);
    return () => { removeEventListener('keydown', esc); removeEventListener('resize', wide); };
  }, [open]);
  const links = [['Product', '#product'], ['How it works', '#how'], ['Safety', '#safety'], ['Schools', '#schools'], ['Pricing', '#pricing']];
  const go = (e, h) => {
    e.preventDefault(); setOpen(false);
    const t = document.querySelector(h); if (!t) return;
    // wait a frame so the menu has let go of the page before scrolling
    requestAnimationFrame(() => { if (lenis) { lenis.start(); lenis.scrollTo(t, { offset: -72, duration: 1.2 }); } else t.scrollIntoView({ behavior: 'smooth' }); });
  };
  return (
    <header className={`nav${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
      <Logo home />
      <nav className="nav__links" aria-label="Main">{links.map(([t, h]) => <a key={h} href={h} onClick={(e) => go(e, h)}>{t}</a>)}</nav>
      <div className="nav__cta">
        <a href="/sign-in" className="nav__in">Sign in</a>
        <a href="/app" onClick={demo} className="btn btn--ink btn--s">Try the demo <Arrow /></a>
        <button className="burger" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}><i /><i /></button>
      </div>
      <div className="sheet" aria-hidden={!open}>
        <nav aria-label="Mobile">{links.map(([t, h], i) => <a key={h} href={h} onClick={(e) => go(e, h)} style={{ '--i': i }}>{t}</a>)}</nav>
        <div className="sheet__foot">
          <a href="/app" onClick={demo} className="btn btn--lime">Try the student demo <Arrow /></a>
          <a href={TEACHER_DEMO_URL} className="btn btn--ghost-l">See the teacher portal</a>
        </div>
      </div>
    </header>
  );
}

const HERO_LINES = [['Where'], ['Students', true], ['Find their'], ['Way']];

function Hero() {
  const ref = useRef(null);
  useEffect(() => {
    const hero = ref.current;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const desk = matchMedia('(min-width: 1040px)').matches;
    const ctx = gsap.context(() => {
      gsap.from('.hero__h .line > span', { yPercent: 108, duration: 1.15, ease: 'power3.out', stagger: 0.07, delay: 0.1 });
      gsap.from('.hero__foot > *', { y: 18, opacity: 0, duration: 0.8, ease: 'power2.out', stagger: 0.08, delay: 0.55 });
      const stack = hero.querySelector('.hero__stack');
      const sb = stack.getBoundingClientRect();
      const cx = desk ? hero.getBoundingClientRect().left + hero.offsetWidth / 2 : sb.left + sb.width / 2;
      const cy = desk ? hero.getBoundingClientRect().top + hero.offsetHeight / 2 : sb.top + sb.height / 2;
      gsap.utils.toArray('.hc', hero).forEach((c, i) => {
        const inner = c.firstElementChild;
        const r = c.getBoundingClientRect();
        const dx = cx - (r.left + r.width / 2); const dy = cy - (r.top + r.height / 2);
        gsap.from(inner, {
          x: dx * 0.9, y: dy * 0.9, scale: 0.35, opacity: 0, rotation: 0, duration: 1.25, ease: 'back.out(1.25)', delay: desk ? 0.45 + i * 0.06 : i * 0.06,
          scrollTrigger: desk ? undefined : { trigger: stack, start: 'top 88%', once: true },
        });
        if (desk) gsap.to(c, { x: -dx * 0.55, y: -dy * 0.35 - 140, rotation: i % 2 ? 7 : -7, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 } });
      });
      if (desk) gsap.to('.hero__h', { scale: 0.92, yPercent: -6, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 } });
    }, hero);
    return () => ctx.revert();
  }, []);
  return (
    <section className="hero" id="top" ref={ref}>
      <h1 className="display hero__h" aria-label="Where students find their way">
        {HERO_LINES.map(([t, it]) => <span className="line" key={t}><span>{it ? <em>{t}</em> : t}</span></span>)}
      </h1>
      <div className="hero__foot">
        <p className="lede">The AI study guide for UAE schools. Murshid plans each student’s week around tests, training and rest, in English and <span lang="ar">العربية</span>.</p>
        <div className="hero__cta">
          <i className="perch perch--hero" data-perch data-size="52" data-size-m="44" data-mood="happy" data-look="right" />
          <Magnet padding={50} magnetStrength={5}><a href="/app" onClick={demo} className="btn btn--ink btn--l"><span className="hide-s-inline">Try the student demo</span><span className="show-s-inline">Student demo</span> <Arrow /></a></Magnet>
          <a href={TEACHER_DEMO_URL} className="btn btn--ghost btn--l">Teacher portal</a>
        </div>
      </div>
      <div className="hero__stack" aria-hidden="true">
        <div className="hc hc--avg"><div className="card card--lime">
          <p className="card__k">Best day for homework</p>
          <p className="hc__big">92<small>%</small></p>
          <div className="hc__bar"><i style={{ width: '92%' }} /></div>
          <p className="small">Set Tuesday, due Thursday · 24 of 26 on time</p>
        </div></div>
        <div className="hc hc--eval"><div className="card card--ink">
          <p className="card__k">Safety evaluation</p>
          <p className="hc__big hc__big--l">37<em>of</em>37</p>
          <p className="small dim">Checks passed across 16 kinds of student request.</p>
        </div></div>
        <div className="hc hc--streak"><div className="card card--lime"><p className="hc__big">38</p><p className="small">certificates kept</p></div></div>
        <div className="hc hc--help"><div className="card card--ink">
          <p className="card__k dim">If it feels like too much</p>
          <p className="hc__big hc__big--l">800-HOPE</p>
          <p className="small dim">UAE Mental Support Line · 800 4673</p>
        </div></div>
        <div className="hc hc--week"><div className="card card--ink">
          <p className="hc__row"><b>Grade 11</b><span>Readiness · next task</span></p>
          <ul className="hc__class">
            {[['Mariam Khalil', 'Ready for extension', 'ahead'], ['Omar Siddiqui', 'On track', 'on'], ['Yusuf Al Amiri', 'More time', 'time'], ['Ahmed Rashid', 'Needs support', 'support']].map(([n, t, k]) => <li key={n}><Avatar name={n} size={22} /><b>{n.split(' ')[0]} {n.split(' ').slice(-1)[0][0]}.</b><span className={`st st--${k}`}>{t}</span></li>)}
          </ul>
        </div></div>
        <div className="hc hc--chat"><div className="card">
          <p className="hc__row"><span>Ask Murshid</span><span className="chips"><span>Planner</span><span>Academics</span><span>Sports</span></span></p>
          <p className="bub bub--me">Plan my week around my exams and training</p>
          <div className="hc__reply"><Bot size={22} label="" /><div><p className="reply__h">Your week</p><p>Saved a 7-day plan: <mark>3 revision blocks</mark>, a rest evening and a weekly review, around Wednesday’s mid-term and Thursday’s match.</p></div></div>
        </div></div>
        <div className="hc hc--task"><div className="card">
          <div className="added__card"><span className="tick" aria-hidden="true"><Check /></span><div><b>Added to LinkedIn</b><span>Robotics, 2nd place</span></div></div>
        </div></div>
      </div>
    </section>
  );
}

function Band() {
  return (
    <div className="band" aria-hidden="true">
      <ScrollVelocity texts={['Plan the week — Revise smarter — Train with purpose — Sleep enough — ', 'خطط أسبوعك — ادرس بذكاء — نم جيداً — ابنِ مستقبلك — ']} velocity={38} className="band__t" numCopies={4} />
    </div>
  );
}

function Statement() {
  return (
    <section className="statement" id="product">
      <i className="perch perch--statement" data-perch data-size="52" data-mood="thinking" data-look="right" />
      <p className="eyebrow">The problem</p>
      <ScrollReveal baseOpacity={0.12} enableBlur={false} baseRotation={0} containerClassName="statement__t" textClassName="statement__p">
        Homework from six teachers lands in the same week as two matches and a mock exam, and nobody sees the pile-up until a student is already behind. Murshid shows the whole week to the student and the whole class to the teacher, and spreads the load early.
      </ScrollReveal>
    </section>
  );
}

const ROWS = [
  { k: 'For teachers', t: 'See who is ready <em>before you set the work.</em>', d: 'Every student in the class gets a readiness read for the next task, from what they have handed in, their grades and how full their week already is. You see who needs support, who needs more time and who is ready for something harder.', panel: <Readiness />, ink: false, perch: { 'data-size': 46, 'data-mood': 'thinking', 'data-look': 'down' } },
  { k: 'For teachers', t: 'Set homework on the day <em>it gets done.</em>', d: 'Murshid checks the whole class’s tests, fixtures and deadlines and gives you the day to set it and the day it is due, with how many students will likely hand it in on time.', panel: <HomeworkDay />, ink: true, perch: { 'data-size': 46, 'data-mood': 'listening', 'data-look': 'down-left' } },
  { k: 'For students', t: 'Nothing gets lost, <em>from Grade 7 on.</em>', d: 'Certificates, awards, report cards and projects go into one record the day they happen. When a CV, an application or a scholarship form asks for them, they are already there.', panel: <Record />, ink: false, perch: { 'data-size': 46, 'data-mood': 'happy', 'data-look': 'down-right' } },
  { k: 'For students', t: 'A manager for <em>the small stuff.</em>', d: 'Link LinkedIn and Murshid keeps a ready-to-post profile up to date from the record. It tracks forms, deadlines and applications, so students spend their time on the work that matters.', panel: <SmallStuff />, ink: true, perch: { 'data-size': 46, 'data-mood': 'listening', 'data-look': 'down' } },
  { k: 'For both', t: 'A lighter week for students, <em>a clear picture for teachers.</em>', d: 'When a week fills up, Murshid moves what can move and tells the teacher why. Nobody finds out on the day it is due.', panel: <BothSides />, ink: false, perch: { 'data-size': 46, 'data-mood': 'thinking', 'data-look': 'down-left' } },
];

function Does() {
  return (
    <section className="does">
      <div className="sec-h">
        <p className="eyebrow">What it does</p>
        <h2 className="display h2">Everything a student juggles, <em>in one guide.</em></h2>
      </div>
      <div className="ex-list">
        {ROWS.map((r, i) => (
          <article className={`ex${i % 2 ? ' ex--flip' : ''}`} key={r.t}>
            <div className="ex__text">
              <p className="card__k">{r.k}</p>
              <h3 className="h3" dangerouslySetInnerHTML={{ __html: r.t }} />
              <p className="muted">{r.d}</p>
            </div>
            <div className={`ex__panel${r.ink ? ' card--ink is-dark' : ''}`}>
              <i className="perch perch--ex" data-perch {...r.perch} />
              {r.panel}
            </div>
          </article>
        ))}
      </div>
      <ul className="also">
        <li><b>A weekly plan</b><span>around classes, tests and training, saved to the calendar</span></li>
        <li><b>English or Arabic</b><span>it answers in the language the student writes in</span></li>
        <li><b>Revision tools</b><span>flashcards, notes, quizzes and a focus timer</span></li>
        <li><b>Rest counts</b><span>sleep and recovery go into the plan</span></li>
      </ul>
    </section>
  );
}

const STEPS = [
  { k: 'You ask', t: 'One message, in plain words.', d: 'English or Arabic, in the student’s own words.', panel: () => <div className="pane pane--ask"><p className="bub bub--me big">Plan my week around my exams and training</p><p className="muted small">Mon 12 Oct · 06:40</p></div> },
  { k: 'Five agents read the week', t: 'Planner, Academics, Sports, Wellbeing, Careers.', d: 'They read the timetable, the tests coming up, homework and training before anyone answers.', panel: () => (
    <div className="pane pane--agents">{[['Planner', 'timetable and open tasks'], ['Academics', 'which subject is furthest from target'], ['Sports', 'training load this week'], ['Wellbeing', 'sleep, rest and anything overdue'], ['Careers', 'deadlines and applications']].map(([a, b], i) => <div className="agent" key={a} style={{ '--i': i }}><span className="agent__dot" /><b>{a}</b><span className="muted small">{b}</span></div>)}</div>) },
  { k: 'Eight guardrails check it', t: 'Every reply, before the student sees it.', d: 'Academic integrity, wellbeing, data and consent. If a check fails, the reply doesn’t go out.', panel: () => <div className="pane pane--guards">{GUARDS.map(([g], i) => <p key={g} style={{ '--i': i }}><span className="tick" aria-hidden="true"><Check size={11} /></span>{g}</p>)}</div> },
  { k: 'It lands in the week', t: 'Saved to the planner, and the teacher can see it.', d: 'The plan goes into the student’s calendar. If the week is too full, the teacher view shows it the same day.', panel: () => <div className="pane pane--both"><BothSides /></div> },
];

function How() {
  const [active, setActive] = useState(0);
  const refs = useRef([]);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setActive(Number(e.target.dataset.i)); }), { rootMargin: '-45% 0px -45% 0px' });
    refs.current.forEach((n) => n && io.observe(n));
    return () => io.disconnect();
  }, []);
  return (
    <section className="how" id="how">
      <div className="sec-h">
        <p className="eyebrow">How it works</p>
        <h2 className="display h2">From one message <em>to a whole week.</em></h2>
      </div>
      <div className="how__grid">
        <ol className="how__steps">
          {STEPS.map((s, i) => (
            <li key={s.k} ref={(n) => (refs.current[i] = n)} data-i={i} className={i === active ? 'is-on' : ''}>
              <p className="how__k"><span>{i + 1}</span>{s.k}</p>
              <p className="h3">{s.t}</p>
              <p className="muted">{s.d}</p>
              <div className="how__inline">{s.panel()}</div>
            </li>
          ))}
        </ol>
        <div className="how__stage">
          <i className="perch perch--how" data-perch data-size="56" data-mood="thinking" data-look="down-right" />
          {STEPS.map((s, i) => <div key={s.k} className={`how__panel${i === active ? ' is-on' : ''}`} aria-hidden={i !== active}>{s.panel()}</div>)}
          <div className="how__dots" aria-hidden="true">{STEPS.map((s, i) => <i key={s.k} className={i === active ? 'on' : ''} />)}</div>
        </div>
      </div>
    </section>
  );
}

function Safety() {
  return (
    <section className="safety is-ink" id="safety">
      <div className="sec-h">
        <p className="eyebrow">Safety</p>
        <h2 className="display h2">Built to be trusted <em>with children.</em></h2>
      </div>
      <div className="safety__grid">
        <div className="safety__stat">
          <div className="big-num"><Counter value={37} fontSize={132} fontWeight={600} motionBlur={false} /><span className="slash">/37</span></div>
          <p>checks passed in our agent evaluation, across sixteen kinds of student request, from planning a week to a crisis.</p>
          <i className="perch perch--safety" data-perch data-size="54" data-mood="idle" data-look="down" />
          <Helpline />
        </div>
        <ul className="guards">{GUARDS.map(([g, d]) => <li key={g}><span className="tick" aria-hidden="true"><Check /></span><div><b>{g}</b><p>{d}</p></div></li>)}</ul>
      </div>
    </section>
  );
}

function Schools() {
  return (
    <section className="schools" id="schools">
      <div className="sec-h">
        <p className="eyebrow">For schools</p>
        <h2 className="display h2">Every student’s week, <em>one view for teachers.</em></h2>
      </div>
      <div className="schools__grid">
        <div className="card schools__table">
          <div className="card__head"><p className="card__k">Your students · demo</p><span className="muted small">{T_OVER.students} students · {T_OVER.upcomingAssessments7d} assessments this week</span></div>
          <TeacherTable />
        </div>
        <div className="schools__side">
          <i className="perch perch--schools" data-perch data-size="50" data-mood="listening" data-look="left" />
          <Approval />
          <ul className="ticks">
            <li>Post one assignment and every student’s week replans</li>
            <li>Weekly reports send themselves every Friday</li>
            <li>Microsoft 365 sign-in, Teams sync and a separate school tenant</li>
          </ul>
          <a href={TEACHER_DEMO_URL} className="btn btn--ink">Open the teacher portal <Arrow /></a>
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  const [yearly, setYearly] = useState(true);
  return (
    <section className="pricing" id="pricing">
      <div className="sec-h sec-h--center">
        <p className="eyebrow">Pricing · UAE dirhams</p>
        <h2 className="display h2">One student, <em>or the whole school.</em></h2>
        <div className="seg" role="group" aria-label="Billing">
          <button aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
          <button aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly · save 28%</button>
        </div>
      </div>
      <div className="plans">
        <article className="plan">
          <p className="card__k">For families</p>
          <h3 className="plan__n">Single</h3>
          <p className="plan__p"><span>AED</span><b>{yearly ? 249 : 29}</b><i>{yearly ? 'a year' : 'a month'}</i></p>
          <p className="muted small">{yearly ? 'or AED 29 a month' : 'or AED 249 a year'}</p>
          <ul className="ticks">
            <li>A weekly plan around classes, tests, homework and sport</li>
            <li>Ask Murshid, with how it worked each answer out</li>
            <li>Flashcards, notes, focus timer, quizzes</li>
            <li>Opportunities, applications and a CV</li>
            <li>A weekly summary for a parent (opt-in)</li>
          </ul>
          <a href={`/checkout?plan=single&billing=${yearly ? 'yearly' : 'monthly'}`} className="btn btn--ink btn--block">Get Single <Arrow /></a>
        </article>
        <article className="plan plan--school is-ink">
          <i className="perch perch--pricing" data-perch data-size="54" data-mood="happy" data-look="left" />
          <p className="card__k">For schools · set up with us</p>
          <h3 className="plan__n">School</h3>
          <p className="plan__p"><span>AED</span><b>150</b><i>per student / year</i></p>
          <p className="small dim">List AED 120–180 by size · pilots available</p>
          <ul className="ticks">
            <li>Murshid for every student, linked to the school</li>
            <li>Teacher portal: who needs what, best day for homework</li>
            <li>Assignments, built-in forms, Google or Microsoft Forms</li>
            <li>Microsoft 365 sign-in and Teams sync</li>
            <li>Separate school tenant, admin console and audit log</li>
          </ul>
          <a href="/survey" className="btn btn--lime btn--block">Book a school pilot <Arrow /></a>
        </article>
      </div>
    </section>
  );
}

const FAQ = [
  ['What is Murshid?', 'Murshid (Arabic for “guide”) is an AI study planner for students in the UAE. It reads a student’s timetable, tests, homework and training, plans the week, puts the plan in their calendar, and shows how it worked each step out.'],
  ['Which grades is it for?', 'Grades 5 to 12, in four bands. Each band has its own navigation, tone and features, so a Grade 6 student never sees university applications and a Grade 12 student isn’t treated like a child.'],
  ['Does it work in Arabic?', 'Yes. Every screen of the student app works in Arabic, right to left, and Murshid answers in the language the student writes in.'],
  ['Will it do my homework for me?', 'No. It breaks work into steps, builds an outline with you, explains what you’re stuck on and gives feedback on your draft. The work stays yours.'],
  ['What does the teacher portal do?', 'Teachers see each class with every student’s week in view, who needs support and why, the best day to set homework, and weekly reports that send themselves every Friday.'],
];

function Faq() {
  return (
    <section className="faq">
      <div className="sec-h">
        <p className="eyebrow">Questions</p>
        <h2 className="display h2">Asked <em>often.</em></h2>
      </div>
      <div className="faq__list">
        <i className="perch perch--faq" data-perch data-size="46" data-mood="thinking" data-look="down" />
        {FAQ.map(([q, a]) => <details key={q}><summary><span>{q}</span><i aria-hidden="true" /></summary><div className="faq__a"><p>{a}</p></div></details>)}
      </div>
    </section>
  );
}

function Final() {
  return (
    <section className="final is-ink">
      <i className="perch perch--final" data-perch data-size="104" data-size-m="76" data-mood="happy" data-look="down" />
      <h2 className="display final__h">Find your <em>way.</em></h2>
      <p className="lede">The demo opens as a Grade 11 student with a mid-term on Wednesday and a match on Thursday. No sign-up.</p>
      <div className="hero__cta hero__cta--c">
        <Magnet padding={60} magnetStrength={4}><a href="/app" onClick={demo} className="btn btn--lime btn--l"><span className="hide-s-inline">Try the student demo</span><span className="show-s-inline">Student demo</span> <Arrow /></a></Magnet>
        <a href={TEACHER_DEMO_URL} className="btn btn--ghost-l btn--l">See the teacher portal</a>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="foot is-ink">
      <div className="foot__grid">
        <div><Logo /><p className="dim small">مرشد يعني الدليل. Murshid means guide.</p></div>
        <div><p className="card__k">Product</p><a href="/app" onClick={demo}>Student demo</a><a href={TEACHER_DEMO_URL}>Teacher portal</a><a href="/pricing">Pricing</a></div>
        <div><p className="card__k">Trust</p><a href="/security">Security</a><a href="/privacy">Privacy</a><a href="/how-it-works">How it works</a></div>
        <div><p className="card__k">Company</p><a href="/features">Features</a><a href="/faq">FAQ</a><a href="/judges">For judges</a></div>
      </div>
      <p className="foot__base small dim">© 2026 Murshid · Demo data is synthetic</p>
    </footer>
  );
}

/** Smooth scrolling for the landing page only, driven by GSAP's ticker so ScrollTrigger stays in step. */
let lenis = null;
function useLenis() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis.destroy(); lenis = null; };
  }, []);
}

export default function Landing() {
  useLenis();
  const root = useRef(null);
  useEffect(() => landingMotion(root.current), []);
  return (
    <div className="site" ref={root}>
      <Nav />
      <main id="main">
        <Hero />
        <Band />
        <Statement />
        <Does />
        <How />
        <Safety />
        <Schools />
        <Pricing />
        <Faq />
        <Final />
      </main>
      <Footer />
      <Traveller />
    </div>
  );
}
