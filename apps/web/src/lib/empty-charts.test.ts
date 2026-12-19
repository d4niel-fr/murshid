import { describe, expect, it } from 'vitest';
import { emptyWorld } from './mock/data';
import { buildChartSpec } from './progress';

describe('Chart display for new accounts', () => {
  it.each(['academics', 'grades', 'goals', 'balance', 'activities', 'extracurriculars'])(
    'renders %s without inventing data',
    (area) => {
      const world = emptyWorld('g9-10', {}, new Date('2026-12-15T12:00Z'));
      const options = { area, range: 'term' as const };
      const en = buildChartSpec(world, options);
      expect(en.data).toEqual([]);
      expect(en.series).toEqual([]);
      expect(en.insight).not.toMatch(/NaN|undefined/);
      expect(buildChartSpec(world, { ...options, locale: 'ar' }).insight).toMatch(/[\u0600-\u06ff]/);
    },
  );
});
