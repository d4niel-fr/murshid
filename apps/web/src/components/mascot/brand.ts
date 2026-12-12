/**
 * The Murshid bot as a brand mark: the same head and eyes the app draws, plus the one thing that makes it ours,
 * the "next-step light". It is a small gold dot that floats at the bot's shoulder: the light Murshid holds up to
 * show you the one next thing to do. It glows while Murshid is thinking, and it is the same gold as the next-step
 * card on Home, so the mascot and the product say the same thing.
 *
 * Pure functions, no DOM: the live Mascot component, the static files in /public/brand and the pitch deck all use
 * this one geometry.
 */
import { bodyPath, eyePaths, moodPose, readableEyes, type BotEyes, type BotMood, type BotShape } from './bot-face';

/** The head the app draws on its 120 x 120 canvas. */
export const HEAD = { cx: 60, cy: 56, r: 44 } as const;

/** The next-step light: gold (--next in the design tokens), at the bot's upper right, clear of the head. */
export const NEXT_LIGHT = { cx: 99, cy: 17, r: 7.5, fill: '#f5b841', halo: 13 } as const;

/** The default brand bot: round royal-blue head, tall ink eyes. */
export const BRAND_BODY = '#5a84ec';
export const BRAND_INK = '#10131c';

export interface BrandMascotOptions {
  mood?: BotMood;
  shape?: BotShape;
  eyes?: BotEyes;
  body?: string;
  /** draw the next-step light (on by default) */
  light?: boolean;
  /** the light's soft glow, as when thinking (defaults to on for "thinking") */
  glow?: boolean;
  /** a faint contact shadow under the bot */
  grounded?: boolean;
  size?: number;
  title?: string;
}

const escapeXml = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** A complete, self-contained SVG of the bot. */
export function brandMascotSvg(o: BrandMascotOptions = {}): string {
  const mood = o.mood ?? 'idle';
  const body = o.body ?? BRAND_BODY;
  const ink = readableEyes(BRAND_INK, body);
  const head = bodyPath(o.shape ?? 'orb', HEAD.cx, HEAD.cy, HEAD.r);
  const [a, b] = eyePaths(moodPose(mood, o.eyes ?? 'tall'), HEAD.cx, HEAD.cy, HEAD.r);
  const size = o.size ?? 240;
  const title = escapeXml(o.title ?? 'Murshid');
  const light = o.light ?? true;
  const glow = o.glow ?? mood === 'thinking';
  const L = NEXT_LIGHT;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    o.grounded ?? true ? `<ellipse cx="60" cy="109" rx="30" ry="4.5" fill="#0b1430" fill-opacity="0.12"/>` : '',
    `<path d="${head}" fill="${body}"/>`,
    `<g fill="${ink}"><path d="${a}"/>${b ? `<path d="${b}"/>` : ''}</g>`,
    light && glow ? `<circle cx="${L.cx}" cy="${L.cy}" r="${L.halo}" fill="${L.fill}" fill-opacity="0.28"/>` : '',
    light ? `<circle cx="${L.cx}" cy="${L.cy}" r="${L.r}" fill="${L.fill}"/>` : '',
    `</svg>`,
  ];
  return parts.filter(Boolean).join('');
}
