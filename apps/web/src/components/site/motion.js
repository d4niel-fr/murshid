import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/* Scroll motion for the landing page, on every screen size (phones included).
   Things settle into place as they arrive and each product panel plays its own small story:
   bars fill, lists build up, numbers count. Plays once per element and is skipped
   entirely with prefers-reduced-motion. */

const EASE = 'power3.out';

/** Reveal a group of matching elements together, staggered, the first time they scroll in. */
function batch(root, sel, from, opts = {}) {
  const els = gsap.utils.toArray(sel, root);
  if (!els.length) return;
  gsap.set(els, { ...from });
  ScrollTrigger.batch(els, {
    start: opts.start ?? 'top 90%',
    once: true,
    onEnter: (b) => gsap.to(b, { x: 0, y: 0, xPercent: 0, yPercent: 0, scale: 1, rotation: 0, opacity: 1, duration: opts.duration ?? 0.9, ease: opts.ease ?? EASE, stagger: opts.stagger ?? 0.08, overwrite: 'auto', clearProps: 'transform,opacity' }),
  });
}

/** Run `play(el)` once when `el` first scrolls into view. */
function onSeen(el, play, start = 'top 82%') {
  ScrollTrigger.create({ trigger: el, start, once: true, onEnter: () => play(el) });
}

/** Count a number up inside an element, keeping any text around the digits. */
function countUp(node, dur = 1.1) {
  const m = node.textContent.match(/^(\D*)(\d+)(.*)$/);
  if (!m) return;
  const [, pre, num, post] = m; const o = { v: 0 };
  node.textContent = `${pre}0${post}`;
  gsap.to(o, { v: Number(num), duration: dur, ease: 'power2.out', onUpdate: () => { node.textContent = `${pre}${Math.round(o.v)}${post}`; } });
}

/** Per-panel stories for the "What it does" rows and the schools table. */
const PANELS = {
  '.rd': (p) => {
    const tl = gsap.timeline();
    tl.from(p.querySelectorAll('li'), { x: -18, opacity: 0, duration: 0.55, ease: EASE, stagger: 0.07 })
      .from(p.querySelectorAll('.rd__load i'), { scaleX: 0, transformOrigin: 'left center', duration: 0.9, ease: 'power2.out', stagger: 0.07 }, 0.15)
      .from(p.querySelectorAll('.st'), { scale: 0.6, opacity: 0, duration: 0.45, ease: 'back.out(2)', stagger: 0.07 }, 0.45)
      .from(p.querySelector('.rd__sum'), { y: 8, opacity: 0, duration: 0.5 }, 0.8);
  },
  '.hw': (p) => {
    const tl = gsap.timeline();
    tl.from(p.querySelectorAll('.hw__bars i'), { scaleY: 0, transformOrigin: 'center bottom', duration: 0.9, ease: 'power3.out', stagger: 0.1 })
      .add(() => p.querySelectorAll('.hw__v').forEach((n) => countUp(n, 0.9)), 0)
      .from(p.querySelector('.hw__best'), { y: 14, opacity: 0, duration: 0.6, ease: EASE }, 0.7);
  },
  '.rec': (p) => {
    const tl = gsap.timeline();
    tl.from(p.querySelectorAll('li'), { y: 16, opacity: 0, duration: 0.55, ease: EASE, stagger: 0.08 })
      .from(p.querySelectorAll('.rec__ok'), { scale: 0.4, opacity: 0, duration: 0.45, ease: 'back.out(2.2)', stagger: 0.08 }, 0.35)
      .add(() => { const f = p.querySelector('.rec__foot'); if (f) countUp(f, 1.2); }, 0.3);
  },
  '.done': (p) => {
    gsap.from(p.querySelectorAll('li'), { x: 22, opacity: 0, duration: 0.6, ease: EASE, stagger: 0.12 });
    gsap.from(p.querySelectorAll('.done__ic'), { scale: 0, rotation: -40, duration: 0.6, ease: 'back.out(2)', stagger: 0.12, delay: 0.1 });
  },
  '.both': (p) => {
    gsap.from(p.querySelectorAll('.both__card'), { y: 30, rotation: (i) => (i ? 2.5 : -2.5), opacity: 0, duration: 0.8, ease: 'back.out(1.4)', stagger: 0.15 });
  },
  '.tt': (p) => {
    gsap.from(p.querySelectorAll('tbody tr'), { y: 14, opacity: 0, duration: 0.5, ease: EASE, stagger: 0.07 });
    gsap.from(p.querySelectorAll('.bar i'), { scaleX: 0, transformOrigin: 'left center', duration: 1, ease: 'power2.out', stagger: 0.07, delay: 0.2 });
    p.querySelectorAll('td.num').forEach((n) => countUp(n, 1));
  },
};

export function landingMotion(root) {
  if (typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const phone = matchMedia('(max-width: 759px)').matches;
  const ctx = gsap.context(() => {
    // Section openers: eyebrow, then the headline, then anything after it.
    gsap.utils.toArray('.sec-h, .statement > .eyebrow', root).forEach((h) => {
      const kids = h.classList.contains('sec-h') ? h.children : [h];
      gsap.from(kids, { y: 34, opacity: 0, duration: 1, ease: EASE, stagger: 0.09, scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
    });

    // "What it does": text and panel arrive from their own side; the panel then plays its story.
    gsap.utils.toArray('.ex', root).forEach((row, i) => {
      const text = row.querySelectorAll('.ex__text > *');
      const panel = row.querySelector('.ex__panel');
      const side = phone ? 0 : (i % 2 ? -1 : 1);
      const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: phone ? 'top 86%' : 'top 78%', once: true } });
      tl.from(text, { y: 26, opacity: 0, duration: 0.8, ease: EASE, stagger: 0.08 })
        .from(panel, { x: side * 60, y: phone ? 46 : 20, rotation: (i % 2 ? -1.5 : 1.5), scale: 0.96, opacity: 0, duration: 1.1, ease: 'power4.out', clearProps: 'transform' }, phone ? 0.15 : 0.05);
      const key = Object.keys(PANELS).find((k) => panel?.querySelector(k));
      if (key) tl.add(() => PANELS[key](panel.querySelector(key)), phone ? 0.45 : 0.4);
    });

    batch(root, '.also li', { y: 26, opacity: 0 }, { stagger: 0.09 });

    // How it works: on phones the step cards rise in one by one.
    batch(root, '.how__steps li', { y: phone ? 36 : 20, opacity: 0 }, { stagger: 0.1 });

    // Safety: guardrails tick in down the list.
    batch(root, '.guards li', { x: phone ? 0 : 26, y: phone ? 20 : 0, opacity: 0 }, { stagger: 0.07 });
    gsap.utils.toArray('.guards .tick', root).forEach((t) => gsap.from(t, { scale: 0, rotation: -90, duration: 0.6, ease: 'back.out(2.4)', scrollTrigger: { trigger: t, start: 'top 90%', once: true } }));
    batch(root, '.safety__stat > *:not(.perch)', { y: 30, opacity: 0 }, { stagger: 0.1 });

    // Schools: table rows build, side cards follow.
    const tt = root.querySelector('.schools__table');
    if (tt) {
      gsap.from(tt, { y: 40, opacity: 0, duration: 1, ease: EASE, clearProps: 'transform', scrollTrigger: { trigger: tt, start: 'top 85%', once: true } });
      onSeen(tt, () => PANELS['.tt'](tt.querySelector('.tt')), 'top 75%');
    }
    batch(root, '.schools__side > *:not(.perch)', { y: 28, opacity: 0 }, { stagger: 0.1 });

    // Pricing cards rise, the school plan a beat later. (Prices are React state, so they are not counted.)
    batch(root, '.plan', { y: 50, scale: 0.97, opacity: 0 }, { stagger: 0.14, duration: 1.05 });

    batch(root, '.faq details', { y: 22, opacity: 0 }, { stagger: 0.07 });

    // Final call: the headline lifts, then the buttons.
    const fin = root.querySelector('.final');
    if (fin) {
      gsap.from(fin.querySelectorAll('.final__h, .lede, .hero__cta'), { y: 46, opacity: 0, duration: 1.1, ease: EASE, stagger: 0.12, scrollTrigger: { trigger: fin, start: 'top 75%', once: true } });
    }

    // Hero cards keep a slow, uneven float so the first screen never sits dead still.
    gsap.utils.toArray('.hc > .card', root).forEach((c, i) => {
      gsap.to(c, { yPercent: i % 2 ? 4 : -4, duration: 2.6 + (i % 3) * 0.7, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.6 + i * 0.2 });
    });
    // On phones the stacked hero cards drift apart a little as you scroll past them.
    if (phone) {
      const stack = root.querySelector('.hero__stack');
      if (stack) gsap.utils.toArray('.hc', stack).forEach((c, i) => {
        gsap.to(c, { y: [-26, -54, -12, -40, 0, -32, -18][i % 7], x: (i % 2 ? 8 : -8), ease: 'none', scrollTrigger: { trigger: stack, start: 'top 70%', end: 'bottom top', scrub: 0.5 } });
      });
    }
  }, root);
  return () => ctx.revert();
}
