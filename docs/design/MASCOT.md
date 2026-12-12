# The Murshid bot

Murshid's mascot is the companion bot the app already draws: one flat-coloured head and two chunky eyes, nothing
else. This change makes it the brand mark and gives it one thing of its own.

## The next-step light

A small gold dot floats at the bot's upper right. It is the light Murshid holds up to show you the one next thing
to do, and it is the same gold (`--next`, #f5b841) as the next-step card on Home.

- **At rest:** a plain gold dot.
- **Thinking:** a soft glow pulses around it.
- **Happy:** it hops with the bot.
- **Reduced motion:** it stays still.

Students still choose the head's shape, eyes and colours in Settings; the light stays gold on every bot.

## Rules

- The bot is called Murshid (مرشد). Students may give theirs a nickname later; the brand name stays Murshid.
- Draw it from `apps/web/src/components/mascot/brand.ts` (static) or `<Mascot light />` (live), never by hand,
  so the deck, the site and the app show the same face.
- No outlines, gloss or gradients. No mouth, arms or extra symbols: the eyes and the light carry it.
- The light never sits on top of text and is never the only way something is said.
- Keep it original: it must not echo another company's assistant mark (for example a starburst or a slash).

## Files

`apps/web/public/brand/`: `murshid-bot.svg` (default), `murshid-bot-mark.svg` (no ground shadow, for icons and
slides), and one file per mood (`idle`, `happy`, `thinking`, `listening`, `talking`, `sleepy`).
