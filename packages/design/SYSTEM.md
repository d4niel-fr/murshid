# Murshid Daylight — design system

One visual language for the three surfaces: the landing site (`apps/web/src/app/judges` and the other marketing pages), the student app (`apps/web/src/app/(app)`) and the teacher portal (`apps/admin`). Tokens live in `tokens.css`; Tailwind aliases in `bridge.css`.

**The feel:** a calm study desk in daylight. A warm paper page, white cards lifted by one hairline, ink-navy type and actions, and a single gold light for the one next step. Answer first: every screen opens on the thing the student or teacher needs, with where it came from close by. Quiet, never gamified, never loud.

Daylight replaced "Navy" in December 2026. What changed: the page went from white to warm paper (`#f7f5f0`); cards went from grey slabs to white sheets with a warm hairline; the navy sidebar and navy hero blocks became part of the page (a hairline at the sidebar edge, the greeting and an ask field on paper); type moved to sentence case everywhere (no uppercase heroes or pill buttons); the gold light became the only accent on a page.

### Principles
1. **Answer first.** Open on the result (the week, the student who needs help, the best day), not on a dashboard of everything.
2. **Show the working.** Answers carry numbered sources ("Read from: 1 Timetable · 2 Homework · 3 Training") and the work trace.
3. **One accent per page.** Gold marks the one next step: the ask field's light, the next-step card, today's point. Never decoration.
4. **Paper, ink, hairline.** Depth comes from white on paper and one warm line, not from shadows or colour blocks. Floating things (menus, dialogs, the answer preview) may cast one soft shadow.
5. **Calm motion.** Fades and short rises (≤ 16px, 120–480ms). Hover changes colour or border, never lifts. All motion respects reduced motion.

### Qualities borrowed, not looks
We studied two products we admire for their restraint. From the long-form, editorial tradition we took the warm page, generous space and the reading column; from answer engines we took answer-first layout, numbered sources and the tall ask field. Murshid's own: Onest, ink navy, the gold next-step light, the Murshid bot and the week as its organising idea. We use no other company's fonts, colours, marks or illustrations.

## Tokens

### Colour
| Token | Light | Use |
|---|---|---|
| `--deep` | `#0f2f63` | Ink navy: avatars, the brand tile, at most one ink band per page (landing numbers, footer) |
| `--brand` | `#2563c9` | Royal blue: primary actions on white, flagship band accent |
| `--brand-light` | `#5790e6` | Accents on navy, focus ring |
| `--teal` | `#0b6e97` | Secondary accent, default band accent |
| `--spark` | `#c2e029` | Lime, tiny doses only: live dots, avatar stacks |
| `--bg` | `#f7f5f0` | Page: warm paper |
| `--surface` | `#ffffff` | Cards: white with a 1px `--border` hairline, no shadow |
| `--surface-2` / `--field` / `--popover` | `#f3f0e9` / `#ffffff` / `#ffffff` | Wells, chips and hovers inside cards; inputs; menus and dialogs |
| `--border` | `#e6e1d6` | Warm hairlines: cards, rows, the sidebar edge |
| `--text` / `--text-muted` / `--ghost` | `#16203a` / `#5a6272` / `#e3ded2` | Ink navy (14.8:1 on paper), muted text (5.6:1 on paper, 6.1:1 on cards), ghost words (decorative only) |
| Status | `#1b7a50` / `#946207` / `#b23a31` | Success / warning / danger, each ≥ 4.5:1 on white and cards. Reserved: never a chart series; always with a label |

Inside the rare ink band add `.on-deep`: tokens flip to white-on-navy, glass surfaces become white @8–12% with a white @15% hairline. Text on navy is white at 60% or more (5.7:1); lower opacities are for decoration only.

Charts (validated with the dataviz validator against `#f4f5f7` light and `#0e1b31` dark): blue/accent, orange, aqua, yellow, magenta, violet, in that fixed order. Orange and yellow are under 3:1 on light, so charts always carry a legend and an insight line.

**No gradient glows.** Colour comes from flat fills; depth comes from white on paper and real content. Chart colours were validated on the old grey cards and should be re-checked on white before the next release.

### Type: Onest
| Role | Size / weight / tracking |
|---|---|
| Hero title (landing) | 104px desktop / 56px phone, 500, sentence case, −0.03em, line-height 0.98 |
| Section title | 3rem (48px), 500, −0.025em, line-height 0.95, stacked lines |
| Page title (app) | 30–34px, 500, −0.025em |
| Card title | 15px, 500 |
| Body | 14–16px, 400, line-height 1.55 |
| Eyebrow | 12px, 500, uppercase, +0.22em, led by a 6px dot |
| Figures | 500, −0.03em, tabular numerals |

Uppercase is only for eyebrows and small readout labels. Navigation, buttons in the app and body copy are sentence case.

### Shape and space
Radii: 12px (chips, inner tiles), 16px (controls), 24px (cards), 32px (`--radius-band`: the ink band, the phone menu), pill (buttons, badges, dots). Page inset 12px (8px on phones). Card padding 24px. Grid gap 16px.

### Motion
Springs, not curves: rises `{tension 180–200, friction 24–26}` from `y 24–40, opacity 0`; hovers `{300, 20}`. Reveals: clip-mask slide-up for headings (easeOutExpo, 700–1100ms, 90–140ms stagger). Arrows nudge 5–8px on hover. All motion respects `prefers-reduced-motion`.

## Components
| Component | Variants | States and behaviour |
|---|---|---|
| **Eyebrow** | dark (muted text, ink dot), light (white @70%, light-blue dot, inside the ink band) | Static |
| **Pill button** | solid (ink → navy on hover), outline (hairline → ink), accent (band colour), ghost; light and glass only inside the ink band | Sentence case; trailing arrow nudges 3–4px; focus ring light blue; disabled 50% |
| **Arrow button** | outline circle, solid circle | Arrow scales 1.15 on hover |
| **Carousel dots** | dark, light | Active dot stretches to a 20px pill |
| **Card** | surface (white with a hairline on paper), glass (inside the ink band) | Interactive cards darken their hairline on hover; never lift |
| **Numbered row** | — | `01` index, title, body, trailing circle arrow that slides on hover; hairline above and below |
| **Stats band** | — | The one ink band a page may have: 4–5 cells, big figure, muted label |
| **Answer hero** | landing (title, ask field, answer preview with numbered sources), app Home (date, greeting, ask field, three readouts between hairlines) | The ask field is a tall pill with the gold light; focus adds a soft gold ring |
| **Source chip** | — | Pill with a hairline, a muted number and the source name; matches the numbered marks in the answer |
| **Murshid bot** | idle, happy, thinking, listening, talking, sleepy (docs/design/MASCOT.md) | Its gold light is the next-step accent; glows only while thinking |
| **Badge** | neutral, brand, status | Pill, 12px, never colour alone |

## Patterns
- **App shell:** paper page; the sidebar is paper too, with a hairline at its inner edge, navigation grouped Today / Learning / Growth; the active item is a white pill with a hairline and ink text.
- **Tables:** inside a surface card; 12px muted headers; hairline rows; hover tints the row with `--surface-2`.
- **Forms:** white fields with a hairline; 12–16px radius; light-blue focus ring (the home ask field uses a soft gold ring).
- **Modals and menus:** white popover, radius 24, one soft warm shadow, backdrop ink @30% with blur.

## Do / don't
| Do | Don't |
|---|---|
| Lead with the answer and its sources | Open a page on a wall of widgets |
| Keep cards white with one hairline; let space separate them | Add shadows to cards, or fill blocks with colour |
| Use gold once per page, for the next step | Use gold as decoration or for text on paper (use `--next-text`) |
| Set big type in Onest 500, sentence case, tight tracking | Use bold weights, uppercase headlines or condensed faces |
| Keep one ink band per page at most | Bring back navy sidebars or navy hero cards |
