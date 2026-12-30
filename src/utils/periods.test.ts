import { describe, expect, it } from 'vitest';
import { anchorDay, summarisePeriod } from './periods';

const items = [
  { amount: 100, date: '2026-11-03' },
  { amount: 400, date: '2026-11-25' },
  { amount: 250, date: '2026-12-02' },
  { amount: 50, date: '2026-12-24' },
  { amount: 70, date: '2026-12-30' },
];
const loaded = ['2026-11', '2026-12'];
const TODAY = '2026-12-30';

describe('periods', () => {
  it('ends a period today in the running month, else on the month edge', () => {
    expect(anchorDay('2026-12', TODAY)).toBe(TODAY);
    expect(anchorDay('2026-11', TODAY)).toBe('2026-11-30');
    expect(anchorDay('2027-01', TODAY)).toBe('2027-01-01');
  });

  it('a running month has a bar a day and compares with last month to the same day', () => {
    const s = summarisePeriod(items, 'month', '2026-12', TODAY, loaded);
    expect(s.bars).toHaveLength(31);
    expect(s.total).toBe(370);
    expect(s.previous).toBe(500); // 3 and 25 Nov, both before the 30th
    expect(s.previousLabel).toBe('this point last month');
    expect(s.bars.find((b) => b.isCurrent)?.key).toBe(TODAY);
  });

  it('a finished month compares with the whole month before, or says nothing when it isn’t loaded', () => {
    const s = summarisePeriod(items, 'month', '2026-11', TODAY, loaded);
    expect(s.total).toBe(500);
    expect(s.previous).toBeNull();
    expect(s.previousLabel).toBe('last month');
  });

  it('a week is the 7 days up to today, against the 7 before', () => {
    const s = summarisePeriod(items, 'week', '2026-12', TODAY, loaded);
    expect(s.from).toBe('2026-12-24');
    expect(s.bars.map((b) => b.value)).toEqual([50, 0, 0, 0, 0, 0, 70]);
    expect(s.total).toBe(120);
    expect(s.previous).toBe(0);
  });

  it('a year is 12 monthly bars; the year before is only compared when loaded', () => {
    const s = summarisePeriod(items, 'year', '2026-12', TODAY, loaded);
    expect(s.bars).toHaveLength(12);
    expect(s.bars[s.bars.length - 1]).toMatchObject({ key: '2026-12', value: 370, isCurrent: true });
    expect(s.total).toBe(870);
    expect(s.previous).toBeNull();
  });
});
