import { describe, expect, it } from 'vitest';
import { expense, testGraph } from '@/test/fixtures';
import { breakdown, shopGroupOf, visitFacts } from './shopDetails';

const graph = testGraph();

describe('a shop’s page', () => {
  it('counts a branch under its chain, and a memo that names a shop too', () => {
    expect(shopGroupOf({ shopId: 'vero2', description: '' }, graph)).toMatchObject({ key: 'veroChain', label: 'Vero', shop: { id: 'vero2' } });
    expect(shopGroupOf({ description: 'ТИНЕКС' }, graph)).toMatchObject({ key: 'tinex', label: 'Tinex' });
    expect(shopGroupOf({ description: 'Bakery' }, graph)).toBeNull();
  });

  it('splits amounts by anything, largest first, with shares', () => {
    const rows = breakdown([{ k: 'a', amount: 100 }, { k: 'b', amount: 300 }, { k: 'a', amount: 100 }], (i) => i.k);
    expect(rows).toEqual([{ key: 'b', amount: 300, count: 1, share: 0.6 }, { key: 'a', amount: 200, count: 2, share: 0.4 }]);
    expect(breakdown([], () => 'x')).toEqual([]);
  });

  it('sums up the visits: average, largest, first and last, and a weekday only when one clearly leads', () => {
    const sat = ['2026-12-05', '2026-12-12', '2026-12-19']; // Saturdays
    const visits = [...sat.map((date, i) => expense({ amount: 100 * (i + 1), date })), expense({ amount: 900, date: '2026-12-01' })];
    const facts = visitFacts(visits);
    expect(facts).toMatchObject({ visits: 4, average: 375, usualWeekday: 6, first: '2026-12-01', last: '2026-12-19' });
    expect(facts.largest?.amount).toBe(900);
    expect(visitFacts(visits.slice(0, 3)).usualWeekday).toBeNull(); // too few to say
    expect(visitFacts([])).toEqual({ visits: 0, average: 0, usualWeekday: null });
  });
});
