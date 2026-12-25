import { describe, expect, it } from 'vitest';
import { groupBy, maxEntry, median, sumAmounts, totalsBy } from './aggregate';

const items = [
  { amount: 100, cat: 'a' },
  { amount: 50, cat: 'b' },
  { amount: 25, cat: 'a' },
];

describe('aggregate', () => {
  it('sums', () => {
    expect(sumAmounts(items)).toBe(175);
    expect(sumAmounts([])).toBe(0);
  });
  it('totals by key', () => {
    expect([...totalsBy(items, (i) => i.cat)]).toEqual([['a', 125], ['b', 50]]);
  });
  it('groups by key', () => {
    expect(groupBy(items, (i) => i.cat).get('a')?.length).toBe(2);
  });
  it('finds the largest entry', () => {
    expect(maxEntry(totalsBy(items, (i) => i.cat))).toEqual(['a', 125]);
    expect(maxEntry(new Map())).toBeUndefined();
  });
  it('finds the median', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBe(0);
  });
});
