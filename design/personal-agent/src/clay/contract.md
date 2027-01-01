# Application component boundaries

The app uses the same state, weekly planner and judge endpoint for every route. App.tsx owns the week and proposals. The other components receive values and callbacks. Every surface lives in .clay-app with [data-theme="light" or "dark"], [dir="ltr" or "rtl"] and an ar flag. Use var(--font) for KMR Melange Grotesk (the installed Granola face) with DM Sans fallback, and IBM Plex Sans Arabic. Display titles use var(--display) for Quadrant Notepad with Newsreader fallback. Components ship their own CSS with scoped names.

| Variable | Light | Dark |
|---|---|---|
| --paper | #faf8f4 | #1a191a |
| --panel | #fffefa | #29282a |
| --soft | #f1eee8 | #323033 |
| --ink | #282526 | #faf5ef |
| --quiet | #716a64 | #beb8b3 |
| --line | #e6e0d8 | #3e3b3c |
| --peach | #f7ab72 | #f7ab72 |
| --peach-soft | #ffead8 | #503729 |
| --peach-ink | #8c411e | #ffc397 |
| --teal | #276957 | #8bdbc3 |
| --teal-soft | #e1f1eb | #213c35 |
| --ring | #a2451c | #fcc497 |

Other shared tokens include --shadow, --font, --display, --ease. Use --soft as a **color**. Define any extra local colors directly on the component root. Compact widths must work in both languages. Use logical properties for alignment and always check without hover. Import ./icons from clay for ClayIcon. Use aria-hidden for decorative clay and label actions by what they do.
