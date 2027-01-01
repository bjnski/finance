import { describe, expect, it } from 'vitest';
import { dailyFlow, flowLines, inflowsOf, runningFlow, weeklyFlow } from './cashflow';

describe('weekly flow', () => {
  it('splits the month into weeks from the 1st, the last one short', () => {
    const weeks = weeklyFlow('2026-12', [{ amount: 60000, date: '2026-12-01' }, { amount: 500, date: '2026-12-31' }], [
      { amount: 100, date: '2026-12-07' }, { amount: 200, date: '2026-12-08' }, { amount: 50, date: '2026-11-30' },
    ]);
    expect(weeks.map((w) => [w.month, w.from, w.to])).toEqual([
      ['2026-12-01', 1, 7], ['2026-12-08', 8, 14], ['2026-12-15', 15, 21], ['2026-12-22', 22, 28], ['2026-12-29', 29, 31],
    ]);
    expect(weeks[0]).toMatchObject({ in: 60000, out: 100 });
    expect(weeks[1]).toMatchObject({ in: 0, out: 200 });
    expect(weeks[4]).toMatchObject({ in: 500, out: 0 });
  });

  it('has four whole weeks in a February of 28 days', () => {
    expect(weeklyFlow('2027-02', [], [])).toHaveLength(4);
  });
});

describe('a month’s cash flow by category and day', () => {
  const budget = {
    income: 60000, incomes: { me: 32000, you: 28000 },
    extras: [
      { id: 'a', amount: 10000, note: 'Bonus', categoryId: 'extra', date: '2026-12-15' },
      { id: 'b', amount: 2000, note: 'From grandma' }, // from before income had categories and dates
      { id: 'c', amount: 3000, note: 'Birthday', categoryId: 'gifts', date: '2026-12-20' },
    ],
  };
  const inflows = inflowsOf(budget, '2026-12');

  it('counts each pay as salary on the 1st and each extra on its day', () => {
    expect(inflows).toEqual([
      { categoryId: 'salary', amount: 32000, date: '2026-12-01' },
      { categoryId: 'salary', amount: 28000, date: '2026-12-01' },
      { categoryId: 'extra', amount: 10000, date: '2026-12-15' },
      { categoryId: 'extra', amount: 2000, date: '2026-12-01' },
      { categoryId: 'gifts', amount: 3000, date: '2026-12-20' },
    ]);
    expect(inflowsOf(null, '2026-12')).toEqual([]);
  });

  it('groups by category with share and change against the month before', () => {
    const lines = flowLines(inflows, [{ categoryId: 'salary', amount: 50000 }, { categoryId: 'extra', amount: 24000 }]);
    expect(lines.map((l) => [l.categoryId, l.count, l.amount])).toEqual([['salary', 2, 60000], ['extra', 2, 12000], ['gifts', 1, 3000]]);
    expect(lines[0].share).toBeCloseTo(0.8);
    expect(lines[0].change).toBeCloseTo(0.2);
    expect(lines[1].change).toBeCloseTo(-0.5);
    expect(lines[2].change).toBeNull();
  });

  it('puts money in and out on its day, and keeps running totals', () => {
    const days = dailyFlow('2026-12', inflows, [{ amount: 500, date: '2026-12-15' }, { amount: 99, date: '2026-11-30' }]);
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ date: '2026-12-01', in: 62000, out: 0 });
    expect(days[14]).toEqual({ date: '2026-12-15', in: 10000, out: 500 });
    expect(runningFlow(days)[30]).toEqual({ date: '2026-12-31', in: 75000, out: 500 });
  });
});
