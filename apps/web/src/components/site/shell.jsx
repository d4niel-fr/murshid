'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { openStudent, TEACHER_DEMO_URL, ADMIN_DEMO_URL } from '@/lib/demo';
import { Bot, SeatStar, Traveller } from './bot';
import { Avatar } from './avatars';
import './site.css';

/* The chrome every page of the new site shares: nav, footer, smooth scroll, the guide and the demo chooser. */

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

export const Arrow = () => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8h9M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/* ---------- smooth scroll ---------- */

/** One Lenis per page, driven by GSAP's ticker (first in the frame, so everything else measures after the scroll). */
export let lenis = null;
function useLenis() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t) => lenis?.raf(t * 1000);
    gsap.ticker.add(tick, false, true); gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis?.destroy(); lenis = null; };
  }, []);
}

/* ---------- the demo chooser ---------- */

const DemoCtx = createContext({ open: () => {} });
/** `const pick = useDemo(); <button onClick={pick}>Try the demo</button>`: every demo button asks who you want to be. */
export const useDemo = () => useContext(DemoCtx).open;

const SEATS = [
  {
    id: 'student', name: 'Ahamed Mehta', role: 'Student · Grade 11', line: 'A week with a mid-term on Wednesday and a match on Thursday. Ask Murshid to plan it.',
    tries: ['Plan the week in one message', 'See how each answer was worked out', 'Flashcards, record and CV'], cta: 'Open as a student', go: () => openStudent(),
  },
  {
    id: 'teacher', name: 'Ms. Sana Thomas', role: 'Teacher · Grade 11 English · 30 students', line: 'Who needs help this week, the best day to set homework, and posting work to the class.',
    tries: ['Today’s shortcuts on one screen', 'Best day for homework', 'Post work, every week replans'], cta: 'Open as a teacher', go: () => { window.location.href = TEACHER_DEMO_URL; },
  },
];

function DemoPicker({ open, onClose }) {
  const box = useRef(null);
  const [going, setGoing] = useState(null);
  useEffect(() => {
    if (!open) return;
    setGoing(null);
    lenis?.stop();
    document.documentElement.classList.add('demo-open');
    const prev = document.activeElement;
    requestAnimationFrame(() => box.current?.querySelector('button.seat')?.focus());
    const key = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && box.current) {
        const f = [...box.current.querySelectorAll('button, a[href]')]; if (!f.length) return;
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    };
    addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); lenis?.start(); document.documentElement.classList.remove('demo-open'); prev?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="pick" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pick__box" ref={box} role="dialog" aria-modal="true" aria-labelledby="pick-h">
        <button className="pick__x" onClick={onClose} aria-label="Close"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg></button>
        <p className="eyebrow">Live demo · no sign-up</p>
        <h2 id="pick-h" className="display pick__h">Who do you <em>want to be?</em></h2>
        <div className="pick__seats">
          {SEATS.map((s, i) => (
            <button key={s.id} type="button" className={`seat${i ? ' seat--ink' : ''}${going === s.id ? ' is-going' : ''}`} disabled={Boolean(going)} onClick={() => { setGoing(s.id); s.go(); }} data-testid={`pick-${s.id}`}>
              <span className="seat__who"><Avatar name={s.name} size={48} /><span><b>{s.name}</b><i>{s.role}</i></span></span>
              <span className="seat__line">{s.line}</span>
              <span className="seat__tries">{s.tries.map((t) => <span key={t}>{t}</span>)}</span>
              <span className="seat__cta">{going === s.id ? 'Opening…' : s.cta} <Arrow /></span>
            </button>
          ))}
        </div>
        <p className="pick__foot small">Everyone in the demo is made up. <a href={ADMIN_DEMO_URL}>School admin demo</a></p>
      </div>
    </div>
  );
}

/* ---------- nav ---------- */

export function Logo({ home = false }) {
  return (
    <a href="/" className="logo" aria-label="Murshid home">
      {home ? <span className="logo__seat" data-home aria-hidden="true"><SeatStar /></span> : <Bot size={30} label="" />}
      <span className="logo__word">Murshid<span className="logo__sq" aria-hidden="true"><i /><i /><i /></span></span>
    </a>
  );
}

const HOME_LINKS = [['Product', '#product'], ['How it works', '#how'], ['Safety', '#safety'], ['Schools', '#schools'], ['Pricing', '#pricing']];
const PAGE_LINKS = [['Product', '/#product'], ['How it works', '/how-it-works'], ['Safety', '/security'], ['Schools', '/#schools'], ['Pricing', '/pricing']];

function Nav({ home }) {
  const pick = useDemo();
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
  const links = home ? HOME_LINKS : PAGE_LINKS;
  const here = typeof window !== 'undefined' ? window.location.pathname : '';
  const go = (e, h) => {
    if (!h.startsWith('#')) { setOpen(false); return; }
    e.preventDefault(); setOpen(false);
    const t = document.querySelector(h); if (!t) return;
    // wait a frame so the menu has let go of the page before scrolling
    requestAnimationFrame(() => { if (lenis) { lenis.start(); lenis.scrollTo(t, { offset: -72, duration: 1.2 }); } else t.scrollIntoView({ behavior: 'smooth' }); });
  };
  const demo = (e) => { e.preventDefault(); setOpen(false); pick(); };
  return (
    <header className={`nav${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
      <Logo home />
      <nav className="nav__links" aria-label="Main">{links.map(([t, h]) => <a key={h} href={h} onClick={(e) => go(e, h)} aria-current={h === here ? 'page' : undefined}>{t}</a>)}</nav>
      <div className="nav__cta">
        <a href="/sign-in" className="nav__in">Sign in</a>
        <a href="/app" onClick={demo} className="btn btn--ink btn--s">Try the demo <Arrow /></a>
        <button className="burger" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}><i /><i /></button>
      </div>
      <div className="sheet" aria-hidden={!open}>
        <nav aria-label="Mobile">{links.map(([t, h], i) => <a key={h} href={h} onClick={(e) => go(e, h)} style={{ '--i': i }}>{t}</a>)}</nav>
        <div className="sheet__foot">
          <a href="/app" onClick={demo} className="btn btn--lime">Try the demo <Arrow /></a>
          <a href="/sign-in" className="btn btn--ghost-l">Sign in</a>
        </div>
      </div>
    </header>
  );
}

/* ---------- footer ---------- */

function Footer() {
  const pick = useDemo();
  return (
    <footer className="foot is-ink">
      <i className="perch perch--foot" data-perch data-size="46" data-size-m="40" data-mood="happy" data-look="down-left" />
      <div className="foot__grid">
        <div><Logo /><p className="dim small">مرشد يعني الدليل. Murshid means guide.</p></div>
        <div><p className="card__k">Product</p><a href="/app" onClick={(e) => { e.preventDefault(); pick(); }}>Try the demo</a><a href="/features">Study tools</a><a href="/pricing">Pricing</a></div>
        <div><p className="card__k">Trust</p><a href="/security">Safety and security</a><a href="/privacy">Privacy</a><a href="/how-it-works">How it works</a></div>
        <div><p className="card__k">Company</p><a href="/faq">FAQ</a><a href="/welcome">Get Murshid</a><a href="/judges">For judges</a></div>
      </div>
      <p className="foot__base small dim">© 2026 Murshid · Demo data is synthetic</p>
    </footer>
  );
}

/* ---------- the shell ---------- */

/**
 * Wraps a page of the new site. `home` is the landing page (in-page anchors); other pages link across the site.
 * `bare` keeps the page's own content outside the `.site` styles (the inner pages, built with utility classes), while
 * the nav, footer, guide and demo chooser stay the same as on the landing page.
 */
export function SiteShell({ home = false, bare = false, children, rootRef = undefined }) {
  useLenis();
  const [demo, setDemo] = useState(false);
  const open = useCallback(() => setDemo(true), []);
  const close = useCallback(() => setDemo(false), []);
  // links elsewhere can open the chooser with #demo (e.g. /#demo from the old pages or the app)
  useEffect(() => { if (window.location.hash === '#demo') setDemo(true); }, []);
  return (
    <DemoCtx.Provider value={{ open }}>
      {bare ? (
        <>
          <div className="site site--page site--bar"><Nav home={false} /></div>
          <main id="main" className="site-bare" ref={rootRef}>{children}</main>
          <div className="site site--page site--end">
            <Footer />
            <Traveller />
            <DemoPicker open={demo} onClose={close} />
          </div>
        </>
      ) : (
      <div className={`site${home ? '' : ' site--page'}`} ref={rootRef}>
        <Nav home={home} />
        <main id="main">{children}</main>
        <Footer />
        <Traveller />
        <DemoPicker open={demo} onClose={close} />
      </div>
      )}
    </DemoCtx.Provider>
  );
}
