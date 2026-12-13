# Murshid Paper — design system

One visual language for the three surfaces: the landing site (`apps/web/src/components/site` and the other marketing pages), the student app (`apps/web/src/app/app`) and the teacher portal (`apps/admin`). Tokens live in `tokens.css`; Tailwind aliases in `bridge.css`.

The feel: a warm paper page, ink blocks with rounded corners, light cards without borders, lime highlights, and editorial type: Instrument Serif in capitals for titles (italic for the key word), Mona Sans for everything you read and tap, Readex Pro for Arabic. Calm, modern and sleek. Not gamified and not brutalist (no heavy condensed sans). The mark is the Murshid bot: a solid round head with two capsule eyes.

## Tokens

### Colour
| Token | Light | Use |
|---|---|---|
| `--deep` | `#12110e` | Ink blocks: sidebar, hero cards, stats bands, footer, loader |
| `--brand` | `#12110e` | Ink: primary actions on paper |
| `--brand-light` | `#d4e43a` | Lime: accents on ink (never text on paper) |
| `--teal` | `#2f737a` | Secondary accent, default band accent |
| `--spark` | `#d4e43a` | Lime: highlights, live dots, the bot's eyes |
| `--gold` / `--royal` | `#cb9a56` / `#2563c9` | The two other logo squares |
| `--bg` | `#f6f4ee` | Page (warm paper) |
| `--surface` | `#fffcf8` | Cards (flat: no border, no shadow) |
| `--surface-2` | `#f1eee6` | Wells and chips inside cards |
| `--field` / `--popover` | `#fffcf8` | Inputs, menus and dialogs |
| `--border` | `#e3dfd4` | Hairlines between rows |
| `--text` / `--text-muted` / `--ghost` | `#12110e` / `#67645c` / `#dcd8cc` | Ink, muted text (5.8:1 on cards, 5.4:1 on paper), oversized ghost words (decorative only) |
| Status | `#1b7a50` / `#8a5b06` / `#ac3a2c` | Success / warning / danger, each ≥ 4.5:1 on paper and cards. Reserved: never a chart series; always with a label |

Inside any ink block add `.on-deep`: tokens flip to white-on-ink with lime as the accent, glass surfaces become white @8–12% with a white @15% hairline. Text on ink is white at 60% or more (5.7:1); lower opacities are for decoration only.

Charts: the categorical hues were validated with the dataviz validator; on the new `#fffcf8` cards their contrast is the same or higher. Order: accent (ink on the Grade 11–12 band), orange, aqua, yellow, magenta, violet, in that fixed order. Orange and yellow are under 3:1 on light, so charts always carry a legend and an insight line.

**No gradient glows.** Colour comes from flat fills; depth comes from the 3D mark and real content.

### Type: Mona Sans, Instrument Serif, Readex Pro
| Role | Size / weight / tracking |
|---|---|
| Hero title (landing) | Instrument Serif, fluid up to 230px, 400, uppercase, line-height 0.84, key word italic |
| Section title | Instrument Serif, 3rem (48px)+, 400, uppercase, −0.01em, line-height 0.95 |
| Page title (app) | Instrument Serif (`.display`), 36–44px, 400, uppercase. Arabic uses Readex Pro, no capitals |
| Card title | 15px, 500 |
| Body | 14–16px, 400, line-height 1.55 |
| Eyebrow | 12px, 500, uppercase, +0.22em, led by a 6px dot |
| Figures | 500, −0.03em, tabular numerals |

Uppercase is only for eyebrows, the wordmark and the landing hero. Navigation, buttons in the app and body copy are sentence case.

### Shape and space
Radii: 12px (chips, inner tiles), 16px (controls), 24px (cards), 32px (`--radius-band`: navy blocks), pill (buttons, badges, dots). Page inset 12px (8px on phones). Card padding 24px. Grid gap 16px.

### Motion
Springs, not curves: rises `{tension 180–200, friction 24–26}` from `y 24–40, opacity 0`; hovers `{300, 20}`. Reveals: clip-mask slide-up for headings (easeOutExpo, 700–1100ms, 90–140ms stagger). Arrows nudge 5–8px on hover. All motion respects `prefers-reduced-motion`.

## Components
| Component | Variants | States and behaviour |
|---|---|---|
| **Eyebrow** | dark (muted text, brand dot), light (white @70%, light-blue dot) | Static |
| **Pill button** | solid (ink → navy on hover), light (white on navy), accent (royal blue), outline, ghost | Trailing arrow nudges 5px; focus ring light blue; disabled 50% |
| **Arrow button** | outline circle, solid circle | Arrow scales 1.15 on hover |
| **Carousel dots** | dark, light | Active dot stretches to a 20px pill |
| **Card** | surface (grey on white), glass (on navy) | Interactive cards lift 4px on hover |
| **Numbered row** | — | `01` index, title, body, trailing circle arrow that slides on hover; hairline above and below |
| **Stats band** | — | Navy block, 4–5 cells with a white @20% hairline on top, big figure, muted label |
| **Navy hero card** | landing (full height), app (dashboard header), login (left panel) | Holds the 3D star, title, glass cards |
| **3D mark** | `Star3D` (three.js) | Slow turn, follows the pointer; a still render when motion is reduced |
| **Badge** | neutral, brand, status | Pill, 12px, never colour alone |

## Patterns
- **App shell:** white page with a 12px inset; navy sidebar card (radius 32) holding sentence-case navigation grouped Today / Learning / Growth; the active item is a white pill with navy text.
- **Tables:** inside a surface card; 12px muted headers; hairline rows; hover lifts the row to white.
- **Forms:** white fields on grey cards; 16px radius; light-blue focus ring.
- **Modals and menus:** white popover, radius 24–32, navy shadow, backdrop navy @40% with blur.

## Do / don't
| Do | Don't |
|---|---|
| Use navy blocks to frame the most important thing on a page | Add a second dark colour or a gradient glow |
| Keep cards flat and grey; let spacing separate them | Add borders and shadows to every card |
| Use one 3D mark per view, at most | Scatter 3D or decorative shapes |
| Set big type in Onest 500 with tight tracking | Use condensed, bold display faces or corner brackets |
| Use lime as a 6px accent | Fill anything large with lime |
