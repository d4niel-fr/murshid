import { describe, expect, it } from 'vitest';
import { appNav, healthOpen } from './nav';

const keys = (band: Parameters<typeof appNav>[0], opts?: Parameters<typeof appNav>[2]) => appNav(band, 'en', opts).map((i) => i.key);

describe('appNav for Grades 5 to 8', () => {
  it('gives Grade 5-6 Home plus five places, with the band labels', () => {
    const items = appNav('g5-6', 'en');
    expect(items.map((i) => i.key)).toEqual(['home', 'today', 'chat', 'activities', 'badges', 'settings']);
    expect(items.map((i) => i.label)).toEqual(['Home', 'My day', 'Homework helper', 'Sports & hobbies', 'Badges', 'Settings']);
  });

  it('gives Grade 7-8 Home plus six places', () => {
    expect(keys('g7-8')).toEqual(['home', 'today', 'schoolwork', 'planner', 'activities', 'chat', 'settings']);
  });

  it('adds Health & fitness only once it is open', () => {
    expect(keys('g7-8')).not.toContain('health');
    expect(keys('g7-8', { health: true })).toContain('health');
    expect(healthOpen('g7-8', true, { guardian: { health: false } })).toBe(false);
  });

  it('keeps the full list for search', () => {
    const full = keys('g5-6', { full: true });
    expect(full.length).toBeGreaterThan(keys('g5-6').length);
    expect(full).toContain('saved');
  });

  it('leaves Grades 9 to 12 as they were', () => {
    expect(keys('g11-12')).toEqual(keys('g11-12', { full: true }));
    expect(keys('g11-12')).toContain('insights');
  });
});
