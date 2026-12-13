# Murshid: editorial redesign concept

A working homepage concept for the Murshid redesign. It is modelled closely on the
editorial, scroll-driven style of opportunity.waltonfamilyfoundation.org, keeping
Murshid's logo, name and brand accents.

```bash
npm install && npm run build && npm run serve   # then open http://localhost:4321
```

Screenshots of every section are in `screenshots/`.

## What was taken from the reference

| Area | Reference site | Murshid concept |
|---|---|---|
| Ground | `#fffcf8` warm paper, `#f3f3f0` beige, `#e0ded5` cream | same |
| Ink | `#12110e` for text and dark sections | same |
| Highlight | `#e7e72b` lime on stats over pictures | `#d9e83a` (Murshid lime, nudged towards theirs) |
| Accents | gold, green, ocean-blue squares in the logo | gold `#cb9a56`, teal `#337c83`, royal `#2563c9` |
| Display type | SerrifCompressed, uppercase, italic key word (commercial font) | Instrument Serif (free, OFL) |
| Text type | Serrif (commercial) | Newsreader (free, OFL) |
| UI type | Mona Sans | Mona Sans (free, OFL) |
| Arabic | none | Noto Naskh Arabic |
| Spacing | fluid gutter 7.5–23.5px, margin 23.5–39.5px, inset 9–37px | same values |
| Motion libraries | GSAP + ScrollTrigger + SplitText + Lenis | GSAP + ScrollTrigger + Lenis (word splitting done by hand) |
| Easing | mostly `none` (scrubbed), `power2/3.out`, `back` for pops; 0.5–1s | same |

## Patterns copied

1. **Hero:** a huge narrow serif headline with product moments that spring in from the centre and scatter on scroll.
2. **Intro:** a vertical tick line, a `[ 01 ]` counter, and body copy that brightens word by word as you scroll.
3. **Question:** product moments and small colour squares orbit a centred question as you scroll.
4. **Partner line:** large serif text with an inline black chip and an italic muted closing line.
5. **Cinematic scroll:** a small card opens to full screen, then three images wipe up with lime stats, then it shrinks into a "Let's go deeper" card.
6. **Topic:** a kicker, a headline, and two staggered stat cards that drift inside their frames.
7. **Dark section:** sticky copy with uppercase pillars and a split pill button, beside a column of product moments moving faster than the copy.
8. **Quote:** a big compressed uppercase quote with an attribution in brackets.
9. **Footer:** dark, with related cards.
10. **Fixed controls:** a logo that hides on scroll, a menu circle that opens as a circular wipe, a section rail on the right, and a bottom dock with a counter and CTA.

## Before this ships

- **Pictures:** there is no stock photography. Every image is a real Murshid moment drawn in the new paper, ink and lime style: Ahamed's week, real agent replies in English and Arabic, the helpline card, the 8 guardrails and the eval result. They are built from the seeded demo data in `fragments/fragments.html`. Run `node fragments/render.cjs` to re-render them into `public/img/f-*.jpg`.
- **Not copied:** the reference site's fonts, photos and copy. They aren't ours to use. Every number on the page is a real Murshid figure: the 37/37 eval, the 8 guardrails, the 5 agents.
- **Next.js:** porting this into `apps/web` means moving each section into a component and calling the GSAP code from `useGSAP`.
