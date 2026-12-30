import { describe, expect, it } from 'vitest';
import { dailyFlow, flowLines, inflowsOf, monthlyFlow, runningFlow } from './cashflow';

describe('monthly flow', () => {
  it('lists the months up to this one, oldest first, across a year boundary', () => {
    const flow = monthlyFlow('2027-02', 4, (m) => (m === '2027-01' ? 100 : 50), (m) => m.length);
    expect(flow.map((f) => f.month)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(flow[2]).toEqual({ month: '2027-01', in: 100, out: 7 });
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
