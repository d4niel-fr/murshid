import { describe, expect, it } from 'vitest';
import { contrast } from './bot-face';
import { BRAND_BODY, BRAND_INK, brandMascotSvg, HEAD, NEXT_LIGHT } from './brand';

describe('brand mascot', () => {
  it('draws a head, two eyes and the next-step light', () => {
    const svg = brandMascotSvg();
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain(`fill="${BRAND_BODY}"`);
    expect(svg.match(/<path /g)?.length).toBe(3); // head + two eyes
    expect(svg).toContain(`fill="${NEXT_LIGHT.fill}"`);
  });

  it('keeps the light clear of the head, halo included', () => {
    const d = Math.hypot(NEXT_LIGHT.cx - HEAD.cx, NEXT_LIGHT.cy - HEAD.cy);
    expect(d).toBeGreaterThan(HEAD.r + NEXT_LIGHT.r + 2);
    expect(NEXT_LIGHT.cx + NEXT_LIGHT.halo).toBeLessThanOrEqual(120);
    expect(NEXT_LIGHT.cy - NEXT_LIGHT.halo).toBeGreaterThanOrEqual(0);
  });

  it('glows only while thinking, unless asked', () => {
    expect(brandMascotSvg({ mood: 'thinking' })).toContain('fill-opacity="0.28"');
    expect(brandMascotSvg({ mood: 'idle' })).not.toContain('fill-opacity="0.28"');
    expect(brandMascotSvg({ mood: 'idle', glow: true })).toContain('fill-opacity="0.28"');
  });

  it('can leave the light off, and moods change the eyes', () => {
    expect(brandMascotSvg({ light: false })).not.toContain(NEXT_LIGHT.fill);
    expect(brandMascotSvg({ mood: 'happy' })).not.toEqual(brandMascotSvg({ mood: 'idle' }));
  });

  it('keeps the eyes readable on the brand body', () => {
    expect(contrast(BRAND_INK, BRAND_BODY)).toBeGreaterThanOrEqual(2.6);
  });

  it('writes the title as text, Arabic included, and escapes markup', () => {
    expect(brandMascotSvg({ title: 'مرشد' })).toContain('aria-label="مرشد"');
    expect(brandMascotSvg({ title: 'a<b>"c' })).toContain('aria-label="a&lt;b&gt;&quot;c"');
  });
});
