import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/* Scroll motion for the landing page, on every screen size (phones included).
   Things settle into place as they arrive and each product panel plays its own small story:
   bars fill, lists build up, numbers count. Plays once per element and is skipped entirely
   with prefers-reduced-motion.

   Reveals are driven by one IntersectionObserver, not ScrollTrigger "once" triggers: a page
   reloaded half way down (the browser restores the scroll) must never crash or leave anything
   hidden. Anything already above the screen when the page opens is shown at once, unanimated. */

const EASE = 'power3.out';

/** Count a number up inside an element, keeping any text around the digits. */
function countUp(node, dur = 1.1) {
  const m = node.textContent.match(/^(\D*)(\d+)(.*)$/);
  if (!m) return;
  const [, pre, num, post] = m; const o = { v: 0 };
  node.textContent = `${pre}0${post}`;
  gsap.to(o, { v: Number(num), duration: dur, ease: 'power2.out', onUpdate: () => { node.textContent = `${pre}${Math.round(o.v)}${post}`; } });
}

/** Per-panel stories for the "What it does" rows and the schools table. Each adds to a timeline. */
const PANELS = {
  '.rd': (p, tl, at) => {
    tl.from(p.querySelectorAll('li'), { x: -18, opacity: 0, duration: 0.55, ease: EASE, stagger: 0.07 }, at)
      .from(p.querySelectorAll('.rd__load i'), { scaleX: 0, transformOrigin: 'left center', duration: 0.9, ease: 'power2.out', stagger: 0.07 }, at + 0.15)
      .from(p.querySelectorAll('.st'), { scale: 0.6, opacity: 0, duration: 0.45, ease: 'back.out(2)', stagger: 0.07 }, at + 0.45)
      .from(p.querySelector('.rd__sum'), { y: 8, opacity: 0, duration: 0.5 }, at + 0.8);
  },
  '.hw': (p, tl, at) => {
    tl.from(p.querySelectorAll('.hw__bars i'), { scaleY: 0, transformOrigin: 'center bottom', duration: 0.9, ease: 'power3.out', stagger: 0.1 }, at)
      .add(() => p.querySelectorAll('.hw__v').forEach((n) => countUp(n, 0.9)), at)
      .from(p.querySelector('.hw__best'), { y: 14, opacity: 0, duration: 0.6, ease: EASE }, at + 0.7);
  },
  '.rec': (p, tl, at) => {
    tl.from(p.querySelectorAll('li'), { y: 16, opacity: 0, duration: 0.55, ease: EASE, stagger: 0.08 }, at)
      .from(p.querySelectorAll('.rec__ok'), { scale: 0.4, opacity: 0, duration: 0.45, ease: 'back.out(2.2)', stagger: 0.08 }, at + 0.35)
      .add(() => { const f = p.querySelector('.rec__foot'); if (f) countUp(f, 1.2); }, at + 0.3);
  },
  '.done': (p, tl, at) => {
    tl.from(p.querySelectorAll('li'), { x: 22, opacity: 0, duration: 0.6, ease: EASE, stagger: 0.12 }, at)
      .from(p.querySelectorAll('.done__ic'), { scale: 0.2, rotation: -40, duration: 0.6, ease: 'back.out(2)', stagger: 0.12 }, at + 0.1);
  },
  '.both': (p, tl, at) => {
    tl.from(p.querySelectorAll('.both__card'), { y: 30, rotation: (i) => (i ? 2.5 : -2.5), opacity: 0, duration: 0.8, ease: 'back.out(1.4)', stagger: 0.15 }, at);
  },
  '.tt': (p, tl, at) => {
    tl.from(p.querySelectorAll('tbody tr'), { y: 14, opacity: 0, duration: 0.5, ease: EASE, stagger: 0.07 }, at)
      .from(p.querySelectorAll('.bar i'), { scaleX: 0, transformOrigin: 'left center', duration: 1, ease: 'power2.out', stagger: 0.07 }, at + 0.2)
      .add(() => p.querySelectorAll('td.num').forEach((n) => countUp(n, 1)), at);
  },
};

export function landingMotion(root) {
  if (typeof window === 'undefined' || !root || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const phone = matchMedia('(max-width: 759px)').matches;
  const jobs = new Map(); // element -> paused timeline
  const delayed = [];

  /** Register a paused timeline that plays when `el` scrolls into view (or finishes at once if `el` is above). */
  const when = (el, build) => {
    if (!el || jobs.has(el)) return;
    const tl = gsap.timeline({ paused: true });
    build(tl);
    jobs.set(el, tl);
  };
  /** A list whose items rise in one after another as they arrive. */
  const list = (sel, from, opts = {}) => {
    gsap.utils.toArray(sel, root).forEach((el) => when(el, (tl) => tl.from(el, { ...from, duration: opts.duration ?? 0.9, ease: opts.ease ?? EASE, clearProps: 'transform,opacity' })));
  };

  const ctx = gsap.context(() => {
    // Section openers: eyebrow, then the headline, then anything after it.
    gsap.utils.toArray('.sec-h, .statement > .eyebrow', root).forEach((h) => {
      const kids = h.classList.contains('sec-h') ? h.children : [h];
      when(h, (tl) => tl.from(kids, { y: 34, opacity: 0, duration: 1, ease: EASE, stagger: 0.09, clearProps: 'transform,opacity' }));
    });

    // "What it does": text and panel arrive from their own side; the panel then plays its story.
    gsap.utils.toArray('.ex', root).forEach((row, i) => {
      const text = row.querySelectorAll('.ex__text > *');
      const panel = row.querySelector('.ex__panel');
      const side = phone ? 0 : (i % 2 ? -1 : 1);
      when(row, (tl) => {
        tl.from(text, { y: 26, opacity: 0, duration: 0.8, ease: EASE, stagger: 0.08, clearProps: 'transform,opacity' }, 0)
          .from(panel, { x: side * 60, y: phone ? 46 : 20, rotation: (i % 2 ? -1.5 : 1.5), scale: 0.96, opacity: 0, duration: 1.1, ease: 'power4.out', clearProps: 'transform,opacity' }, phone ? 0.15 : 0.05);
        const key = Object.keys(PANELS).find((k) => panel?.querySelector(k));
        if (key) PANELS[key](panel.querySelector(key), tl, phone ? 0.45 : 0.4);
      });
    });

    list('.also li', { y: 26, opacity: 0 });
    list('.how__steps li', { y: phone ? 36 : 20, opacity: 0 });
    list('.guards li', { x: phone ? 0 : 26, y: phone ? 20 : 0, opacity: 0 });
    list('.safety__stat > *:not(.perch)', { y: 30, opacity: 0 });

    const tt = root.querySelector('.schools__table');
    if (tt) when(tt, (tl) => { tl.from(tt, { y: 40, opacity: 0, duration: 1, ease: EASE, clearProps: 'transform,opacity' }, 0); const t = tt.querySelector('.tt'); if (t) PANELS['.tt'](t, tl, 0.35); });
    list('.schools__side > *:not(.perch)', { y: 28, opacity: 0 });

    // Pricing cards rise. (Prices are React state, so they are not counted.)
    list('.plan', { y: 50, scale: 0.97, opacity: 0 }, { duration: 1.05 });
    list('.faq details', { y: 22, opacity: 0 });

    const fin = root.querySelector('.final');
    if (fin) when(fin, (tl) => tl.from(fin.querySelectorAll('.final__h, .lede, .hero__cta'), { y: 46, opacity: 0, duration: 1.1, ease: EASE, stagger: 0.12, clearProps: 'transform,opacity' }));

    // Hero cards keep a slow, uneven float so the first screen never sits dead still.
    gsap.utils.toArray('.hc > .card', root).forEach((c, i) => {
      gsap.to(c, { yPercent: i % 2 ? 4 : -4, duration: 2.6 + (i % 3) * 0.7, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.6 + i * 0.2 });
    });
    // On phones the stacked hero cards drift apart a little as you scroll past them (a scrubbed tween: safe at any scroll position).
    if (phone) {
      const stack = root.querySelector('.hero__stack');
      if (stack) gsap.utils.toArray('.hc', stack).forEach((c, i) => {
        gsap.to(c, { y: [-26, -54, -12, -40, 0, -32, -18][i % 7], x: (i % 2 ? 8 : -8), ease: 'none', scrollTrigger: { trigger: stack, start: 'top 70%', end: 'bottom top', scrub: 0.5 } });
      });
    }
  }, root);

  // Items arriving in the same moment play one after another; anything above the screen is simply shown.
  const io = new IntersectionObserver((entries) => {
    let n = 0;
    entries.forEach((e) => {
      const tl = jobs.get(e.target);
      if (!tl) return;
      if (e.isIntersecting) {
        io.unobserve(e.target); jobs.delete(e.target);
        const k = n++;
        if (k === 0) tl.play(); else delayed.push(gsap.delayedCall(Math.min(k, 6) * 0.08, () => tl.play()));
      } else if (e.boundingClientRect.bottom < 0) {
        io.unobserve(e.target); jobs.delete(e.target);
        tl.progress(1);
      }
    });
  }, { rootMargin: phone ? '0px 0px -8% 0px' : '0px 0px -12% 0px' });
  jobs.forEach((_, el) => io.observe(el));

  return () => {
    io.disconnect();
    delayed.forEach((d) => d.kill());
    jobs.forEach((tl) => tl.kill());
    ctx.revert();
  };
}
