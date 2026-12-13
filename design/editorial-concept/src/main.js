import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;

/* ── smooth scroll (Lenis drives ScrollTrigger) ── */
let lenis;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollTo = (el) => (lenis ? lenis.scrollTo(el, { offset: 0, duration: 1.6 }) : el.scrollIntoView());

/* ── word wrapping for reveals ── */
function words(el, cls = 'w') {
  const txt = [...el.childNodes];
  el.innerHTML = '';
  txt.forEach((n) => {
    if (n.nodeType === 3) {
      n.textContent.split(/(\s+)/).forEach((p) => {
        if (!p) return;
        if (/^\s+$/.test(p)) el.append(' ');
        else { const s = document.createElement('span'); s.className = cls; s.textContent = p; el.append(s); }
      });
    } else if (n.nodeType === 1 && n.tagName !== 'BR') {
      const inner = n.cloneNode(true);
      const s = document.createElement('span'); s.className = cls; s.append(inner); el.append(s);
    } else el.append(n.cloneNode(true));
  });
  return $$('.' + cls, el);
}

/* ── chrome state ── */
ScrollTrigger.create({
  start: () => innerHeight * 0.5, end: 'max',
  onToggle: (s) => html.classList.toggle('is-scrolled', s.isActive),
});
$$('.dark, .footer').forEach((el) => ScrollTrigger.create({
  trigger: el, start: 'top 60', end: 'bottom 60',
  onToggle: (s) => html.classList.toggle('on-dark', s.isActive),
}));

/* rail + dock counter */
const sections = $$('[data-section]');
const ids = [...new Set(sections.map((s) => +s.dataset.section))];
const rail = $('.rail__dots');
ids.forEach(() => rail.append(document.createElement('li')));
const setActive = (n) => {
  $$('li', rail).forEach((li, i) => li.classList.toggle('on', i === n));
  $('.dock__n').textContent = String(Math.max(1, n)).padStart(2, '0');
};
sections.forEach((s) => ScrollTrigger.create({
  trigger: s, start: 'top 50%', end: 'bottom 50%',
  onToggle: (st) => st.isActive && setActive(+s.dataset.section),
}));
setActive(0);

/* ── menu: circular wipe from the button ── */
const menu = $('#menu'); const btn = $('.menu-btn');
const menuTl = gsap.timeline({ paused: true })
  .set(menu, { visibility: 'visible' })
  .to(menu, { clipPath: 'circle(150% at calc(100% - 60px) 60px)', duration: 0.9, ease: 'power3.inOut' })
  .from('.menu__list a', { yPercent: 110, duration: 0.7, stagger: 0.05, ease: 'power3.out' }, '-=0.45')
  .from('.menu .eyebrow, .menu__ar', { opacity: 0, y: 10, duration: 0.5 }, '-=0.5');
btn.addEventListener('click', () => {
  const open = !html.classList.contains('menu-open');
  html.classList.toggle('menu-open', open);
  btn.setAttribute('aria-expanded', open); menu.setAttribute('aria-hidden', !open);
  open ? (menuTl.play(), lenis?.stop()) : (menuTl.reverse(), lenis?.start());
});
$$('.menu__list a').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault(); btn.click(); setTimeout(() => scrollTo($(a.getAttribute('href'))), 500);
}));

if (reduce) {
  html.classList.remove('is-loading');
  gsap.set('.cinema__copy.is-1, .share', { opacity: 1 });
} else {
  /* ── 00 hero: lines rise, photos pop in from the centre, then scatter on scroll ── */
  const lines = $$('.hero__title .line > span');
  const photos = $$('.hero__stack .ph');
  const intro = gsap.timeline({ delay: 0.2, onComplete: () => html.classList.remove('is-loading') });
  intro.from(lines, { yPercent: 105, duration: 1.1, stagger: 0.09, ease: 'power3.out' })
    .from(photos, { scale: 0, opacity: 0, x: (i, el) => -parseFloat(getComputedStyle(el).getPropertyValue('--x')) * innerWidth / 100,
      y: (i, el) => -parseFloat(getComputedStyle(el).getPropertyValue('--y')) * innerHeight / 100,
      duration: 1, stagger: { each: 0.07, from: 'center' }, ease: 'back.out(1.4)' }, '-=0.7')
    .fromTo('.chrome', { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.6, clearProps: 'all' }, '-=0.6');

  gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
    .to(photos, { x: (i) => (i % 2 ? 1 : -1) * (180 + i * 60), y: (i) => -220 - i * 70, scale: 0.6, rotate: (i) => (i % 2 ? 6 : -6), ease: 'none' }, 0)
    .to('.hero__title', { yPercent: 18, opacity: 0.15, ease: 'none' }, 0)
    .to('.scroll-cue', { opacity: 0, ease: 'none' }, 0);

  /* ── generic reveals: words rise from a mask ── */
  $$('.reveal').forEach((el) => {
    const ws = words(el, 'w');
    ws.forEach((w) => { const m = document.createElement('span'); m.className = 'wl'; w.replaceWith(m); m.append(w); });
    gsap.from(ws, { yPercent: 110, duration: 0.9, stagger: 0.025, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 82%' } });
  });
  /* ── body copy brightens word by word as you read ── */
  $$('.fade-words').forEach((el) => {
    const ws = words(el, 'w');
    gsap.fromTo(ws, { opacity: 0.18 }, { opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } });
  });

  /* intro tick draws down */
  gsap.from('.tick', { scaleY: 0, transformOrigin: 'top', ease: 'none', scrollTrigger: { trigger: '.intro', start: 'top 90%', end: 'top 30%', scrub: true } });

  /* ── 02 orbit: photos circle the question, then drift out ── */
  const orbit = $('.orbit');
  gsap.timeline({ scrollTrigger: { trigger: '.question', start: 'top bottom', end: 'bottom top', scrub: 1 } })
    .fromTo(orbit, { '--spin': '-40deg' }, { '--spin': '70deg', ease: 'none' }, 0)
    .fromTo('.orbit figure, .orbit .sq', { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, stagger: 0.02, duration: 0.25, ease: 'power2.out' }, 0)
    .to('.orbit figure, .orbit .sq', { scale: 1.6, opacity: 0, stagger: 0.01, duration: 0.25, ease: 'power2.in' }, 0.72);
  gsap.to('body', { backgroundColor: '#f7f1e6', scrollTrigger: { trigger: '.question', start: 'center center', end: 'bottom center', scrub: true } });

  /* partner scatter parallax */
  $$('.partner__scatter > *, .idea__scatter > *').forEach((el, i) => gsap.fromTo(el,
    { y: 120 + i * 40 }, { y: -160 - i * 50, ease: 'none', scrollTrigger: { trigger: el.parentElement.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));

  /* ── 03 cinematic: the card opens to full screen, three images wipe up, then it closes into "let's go deeper" ── */
  const cin = gsap.timeline({ scrollTrigger: { trigger: '.cinema', start: 'top top', end: 'bottom bottom', scrub: 0.8 } });
  cin.to('.cinema__frame', { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power2.inOut' })
    .to('.cinema__img', { scale: 1, duration: 1, ease: 'power2.inOut' }, 0)
    .to('.cinema__copy.is-1, .share', { opacity: 1, duration: 0.3 }, 0.8)
    .from('.cinema__copy.is-1 .stat-sub', { y: 20, duration: 0.3 }, 0.9)
    .to('.cinema__copy.is-1', { opacity: 0, duration: 0.2 }, 1.7)
    .to('.cinema__img.is-2', { clipPath: 'inset(0% 0 0 0)', duration: 0.6, ease: 'power2.inOut' }, 1.7)
    .to('.cinema__copy.is-2', { opacity: 1, duration: 0.3 }, 2.2)
    .to('.cinema__copy.is-2', { opacity: 0, duration: 0.2 }, 2.9)
    .to('.cinema__img.is-3', { clipPath: 'inset(0% 0 0 0)', duration: 0.6, ease: 'power2.inOut' }, 2.9)
    .to('.cinema__copy.is-3', { opacity: 1, duration: 0.3 }, 3.4)
    .to('.cinema__copy.is-3, .share', { opacity: 0, duration: 0.2 }, 4.1)
    .to('.cinema__frame', { clipPath: 'inset(8% 8% 8% 8%)', duration: 0.5, ease: 'power2.inOut' }, 4.2)
    .to('.cinema__deeper', { scale: 1, duration: 0.5, ease: 'power3.out' }, 4.45)
    .to('.cinema__frame', { opacity: 0, duration: 0.3 }, 4.9);

  /* ── topic cards: image drifts inside its frame, text rises ── */
  $$('.card').forEach((c) => {
    gsap.fromTo($('img', c), { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from(c, { y: 120, rotate: () => +getComputedStyle(c).getPropertyValue('--tilt') * 2, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'top 40%', scrub: true } });
    gsap.from($('.card__txt', c).children, { y: 30, opacity: 0, stagger: 0.12, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 55%' } });
  });

  /* ── dark sections: column of images travels faster than the copy ── */
  $$('.dark').forEach((d) => {
    gsap.fromTo($('.dark__column', d), { y: 200 }, { y: -260, ease: 'none', scrollTrigger: { trigger: d, start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from($$('.pillars > *', d), { opacity: 0, x: -16, stagger: 0.06, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: d, start: 'top 30%' } });
  });

  /* ── quote: compressed lines rise one by one ── */
  const q = $('.quote .display');
  const qLines = q.innerHTML.split(/<br\s*\/?>/i).map((h) => `<span class="wl"><span class="w">${h}</span></span>`);
  q.innerHTML = qLines.join('<br/>');
  gsap.from($$('.w', q), { yPercent: 105, stagger: 0.12, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: q, start: 'top 75%' } });
  gsap.from('.quote cite, .quote__mark', { opacity: 0, y: 14, duration: 0.8, scrollTrigger: { trigger: q, start: 'bottom 85%' } });

  /* related cards */
  gsap.from('.related li', { opacity: 0, y: 30, stagger: 0.1, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: '.footer', start: 'top 70%' } });
}

$$('a[href^="#"]').forEach((a) => {
  if (a.closest('.menu')) return;
  a.addEventListener('click', (e) => { const t = $(a.getAttribute('href')); if (t) { e.preventDefault(); scrollTo(t); } });
});
addEventListener('load', () => ScrollTrigger.refresh());
