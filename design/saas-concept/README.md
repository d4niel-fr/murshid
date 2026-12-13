# Murshid · SaaS landing + demo app concept

A React (Vite) concept for the Murshid rebrand work: a real SaaS landing page, a redesigned student app and a teacher portal, in one paper, ink and lime system.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

Routes (hash based, so `dist/` works from any static host):

| Route | What it is |
|---|---|
| `#/` | Landing page: hero, product bento, how it works, safety, schools, pricing, FAQ |
| `#/app/today` · `plan` · `ask` · `progress` · `opps` | Student app (Ahamed, Grade 11). Bottom tab bar on phones, sidebar on desktop |
| `#/teacher` | Teacher portal (Ms. Bansal): students, approval queue, post an assignment |

## What's in it

- **The mascot is the logo.** It sits in the nav, then leaves when you scroll and travels down the page, landing on a "perch" in each section (`[data-perch]`, with `data-mood`, `data-look`, `data-size`). It leans into the direction it flies, its eyes follow the pointer, and it turns lime on dark sections. The face geometry is a plain-JS port of `apps/web/src/components/mascot/bot-face.ts` (`src/mascot.js`).
- **No screenshots.** Every product picture is live HTML or SVG built from the seeded demo data (`src/data.json`, `src/teacher.json`, pulled from the API's `createSeededApp`), so it reflows on a phone. Chart values, replies, prices and FAQ copy are real; demo people and organisations are synthetic.
- **How it works** replaces the old pinned "03/08" cinema section: no pinning and no clip-path scrubbing. A sticky stage cross-fades with opacity and transforms on desktop; on phones each step carries its own panel.
- **Type:** Instrument Serif in capitals for headlines (italic for the key word), Mona Sans for interface text and numbers, Newsreader for agent replies, Readex Pro for Arabic. All are free (OFL). The hero follows the editorial concept: a giant serif headline with live product cards that spring out from the centre and scatter as you scroll.
- **React Bits** components in `src/rb/`: ScrollVelocity (band), ScrollReveal (statement), Counter (37/37), Magnet (CTAs). They are used under the React Bits licence (MIT + Commons Clause), which is in `src/rb/LICENSE-react-bits.md`: fine inside our product, not to be resold as components.
