import { describe, expect, it } from 'vitest';
import {
  categoryVsAverage, compareWithPrevious, dailyAllowance, dayTone, findRecurring, isComplete,
  monthProgress, pacePct, projectMonthEnd, recurringStatus, stillDue, throughDay, topShops, withSkipped, forecastMonthEnd, isWholeMonth, usualPace } from './analysis';
import { expense, testGraph } from '@/test/fixtures';
import type { Expense } from '@/db/types';

const graph = testGraph();
const dec12 = new Date(2026, 11, 12, 9, 0);

describe('monthProgress', () => {
  it('knows the day inside the current month', () => {
    expect(monthProgress('2026-12', dec12)).toEqual({ isCurrent: true, isFuture: false, day: 12, days: 31 });
  });
  it('treats past months as complete', () => {
    expect(monthProgress('2026-11', dec12)).toEqual({ isCurrent: false, isFuture: false, day: 30, days: 30 });
    expect(isComplete('2026-11', dec12)).toBe(true);
    expect(isComplete('2026-12', dec12)).toBe(false);
  });
});

describe('pace', () => {
  const p = monthProgress('2026-12', dec12);
  it('projects month-end spending at the pace so far', () => {
    expect(projectMonthEnd(12000, p)).toBe(31000);
    expect(projectMonthEnd(12000, monthProgress('2026-11', dec12))).toBe(12000);
  });
  it('splits what is left over the remaining days, today included', () => {
    expect(dailyAllowance(20000, p)).toEqual({ perDay: 1000, leftToday: 1000, daysLeft: 20, fromTomorrow: 1052 });
    expect(dailyAllowance(-500, p)).toEqual({ perDay: 0, leftToday: 0, daysLeft: 20, fromTomorrow: 0 });
  });
  it('says how today is going against today’s share', () => {
    expect(dayTone(0, 1000)).toBe('fine');
    expect(dayTone(799, 1000)).toBe('fine');
    expect(dayTone(800, 1000)).toBe('close');
    expect(dayTone(1000, 1000)).toBe('close');
    expect(dayTone(1001, 1000)).toBe('over');
    expect(dayTone(1, 0)).toBe('over');
  });
  it('takes what is spent today off today’s share, not off the whole month', () => {
    const p = monthProgress('2026-12', dec12);
    // 23.000 was left this morning: 1.150 a day. 3.000 spent today leaves
    // today 1.850 over, and 20.000 over the 19 days after it.
    expect(dailyAllowance(20000, p, 3000)).toEqual({ perDay: 1150, leftToday: -1850, daysLeft: 20, fromTomorrow: 1052 });
    expect(dailyAllowance(22500, p, 500)).toMatchObject({ perDay: 1150, leftToday: 650 });
    const lastDay = monthProgress('2026-12', new Date(2026, 11, 31, 9, 0));
    expect(dailyAllowance(400, lastDay, 100)).toEqual({ perDay: 500, leftToday: 400, daysLeft: 1, fromTomorrow: null });
    expect(dailyAllowance(20000, monthProgress('2026-11', dec12))).toBeNull();
  });
  it('places the pace marker', () => {
    expect(pacePct(p)).toBeCloseTo(38.7, 1);
    expect(pacePct(monthProgress('2026-11', dec12))).toBeUndefined();
  });
});

describe('compareWithPrevious', () => {
  const nov = [
    expense({ amount: 1000, date: '2026-11-05', categoryId: 'groceries' }),
    expense({ amount: 5000, date: '2026-11-25', categoryId: 'bills' }),
  ];
  const dec = [expense({ amount: 1500, date: '2026-12-03', categoryId: 'groceries' })];

  it('cuts both months at today while the month is in progress', () => {
    const c = compareWithPrevious(dec, nov, monthProgress('2026-12', dec12));
    expect(c).toMatchObject({ total: 1500, prevTotal: 1000, cutoffDay: 12 });
    expect(c.movers).toEqual([{ categoryId: 'groceries', delta: 500 }]);
  });
  it('compares whole months once a month is over', () => {
    const c = compareWithPrevious(dec, nov, monthProgress('2026-12', new Date(2027, 0, 2)));
    expect(c).toMatchObject({ total: 1500, prevTotal: 6000, cutoffDay: null });
    expect(c.movers[0]).toEqual({ categoryId: 'bills', delta: -5000 });
  });
  it('filters by day of the month', () => {
    expect(throughDay(nov, 12).length).toBe(1);
  });
});

describe('categoryVsAverage', () => {
  const byMonth: Record<string, Expense[]> = {
    '2026-09': [expense({ amount: 3000, date: '2026-09-02', categoryId: 'bills' }), expense({ amount: 900, date: '2026-09-20', categoryId: 'groceries' })],
    '2026-10': [expense({ amount: 3000, date: '2026-10-02', categoryId: 'bills' }), expense({ amount: 1100, date: '2026-10-20', categoryId: 'groceries' })],
    '2026-12': [
      expense({ amount: 3000, date: '2026-12-02', categoryId: 'bills' }),
      expense({ amount: 2500, date: '2026-12-10', categoryId: 'groceries' }),
    ],
  };
  const spendingIn = (m: string) => byMonth[m] ?? [];

  it('compares to date while the month is in progress, ignoring empty months', () => {
    const { rows, monthsCounted } = categoryVsAverage(spendingIn, '2026-12', monthProgress('2026-12', dec12));
    expect(monthsCounted).toBe(2); // November has no data
    const bills = rows.find((r) => r.categoryId === 'bills')!;
    expect(bills).toMatchObject({ current: 3000, usual: 3000, flagged: false });
    const groceries = rows.find((r) => r.categoryId === 'groceries')!;
    expect(groceries).toMatchObject({ current: 2500, usual: 0, fullMonthAverage: 1000, flagged: true });
    expect(rows[0].categoryId).toBe('groceries');
  });

  it('compares whole months for past months', () => {
    const { rows } = categoryVsAverage(spendingIn, '2026-12', monthProgress('2026-12', new Date(2027, 0, 5)));
    expect(rows.find((r) => r.categoryId === 'groceries')).toMatchObject({ usual: 1000, flagged: true });
  });

  it('does not flag small differences', () => {
    const small = (m: string) => (m === '2026-12' ? [expense({ amount: 900, date: '2026-12-01', categoryId: 'x' })] : m === '2026-11' ? [expense({ amount: 100, date: '2026-11-01', categoryId: 'x' })] : []);
    expect(categoryVsAverage(small, '2026-12', monthProgress('2026-12', dec12)).rows[0].flagged).toBe(false);
  });
});

describe('topShops', () => {
  it('groups by chain, falls back to the memo, and counts unlinked spending', () => {
    const current = [
      expense({ amount: 500, date: '2026-12-01', shopId: 'vero1' }),
      expense({ amount: 300, date: '2026-12-02', description: 'Vero Market Centar' }),
      expense({ amount: 400, date: '2026-12-03', description: 'Tinex' }),
      expense({ amount: 200, date: '2026-12-04', description: 'Bakery' }),
    ];
    const previous = [expense({ amount: 600, date: '2026-11-04', shopId: 'vero2' })];
    const { rows, unlinked, unlinkedCount } = topShops(current, previous, graph);
    expect(rows[0]).toMatchObject({ key: 'veroChain', label: 'Vero', amount: 800, count: 2, prevAmount: 600 });
    expect(rows[0].share).toBeCloseTo(800 / 1400);
    expect(rows[1]).toMatchObject({ key: 'tinex', amount: 400 });
    expect([unlinked, unlinkedCount]).toEqual([200, 1]);
  });
});

describe('findRecurring', () => {
  const monthly = (desc: string, amounts: number[], day: number, extra: Partial<Expense> = {}) =>
    amounts.map((amount, i) => expense({ amount, date: `2026-${String(6 + i).padStart(2, '0')}-${String(day).padStart(2, '0')}`, description: desc, categoryId: 'bills', ...extra }));

  it('finds steady monthly payments and whether this month is paid', () => {
    const list = [
      ...monthly('A1 Internet', [1499, 1499, 1499, 1550, 1499, 1499], 5), // Jun–Nov
      expense({ amount: 1499, date: '2026-12-05', description: 'A1 Internet', categoryId: 'bills' }),
      ...monthly('Netflix subscription', [650, 650, 650], 18),
    ];
    const found = findRecurring(list, graph, '2026-12');
    expect(found.map((r) => r.label)).toEqual(['A1 Internet', 'Netflix subscription']);
    expect(found[0]).toMatchObject({ monthly: 1499, day: 5, monthsSeen: 6, paidThisMonth: true, categoryId: 'bills' });
    expect(found[1]).toMatchObject({ paidThisMonth: false, monthsSeen: 3 });
  });

  it('skips payments that vary a lot, come often, or are rare', () => {
    const list = [
      ...monthly('Groceries big shop', [800, 2400, 1500, 3100], 10),
      ...monthly('Gym', [1200, 1200], 1),
      ...[1, 8, 15, 22].flatMap((d) => monthly('Coffee corner', [120, 120, 120], d)),
    ];
    expect(findRecurring(list, graph, '2026-12')).toEqual([]);
  });

  it('marks payments skipped for the month, which are then not expected', () => {
    const items = withSkipped([
      { key: 'a', label: 'A1', categoryId: 'bills', monthly: 1500, day: 5, monthsSeen: 6, paidThisMonth: false },
      { key: 'b', label: 'Gym', categoryId: 'bills', monthly: 1200, day: 1, monthsSeen: 6, paidThisMonth: false },
      { key: 'c', label: 'Netflix', categoryId: 'bills', monthly: 650, day: 18, monthsSeen: 6, paidThisMonth: true },
    ], ['b', 'c']);
    expect(items.map((r) => recurringStatus(r, true))).toEqual(['due', 'skipped', 'skipped']);
    expect(recurringStatus(items[0], false)).toBe('missed');
    expect(recurringStatus({ paidThisMonth: true }, true)).toBe('paid');
    expect(stillDue(items).map((r) => r.key)).toEqual(['a']);
  });

  it('leaves out investments', () => {
    const list = monthly('Trading 212 top-up', [5000, 5000, 5000, 5000], 1);
    expect(findRecurring(list, graph, '2026-12')).toEqual([]);
  });

  it('groups by shop when the payee is known', () => {
    const list = [
      ...monthly('MAKPETROL 12', [2000, 2100], 3),
      ...monthly('Makpetrol station', [2050, 2000, 1950, 2000], 3).slice(2),
    ];
    const found = findRecurring(list, graph, '2026-12');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ key: 'shop:fuel', label: 'Makpetrol', monthsSeen: 4 });
  });
});

describe('the usual pace and the forecast from it', () => {
  const e = (date: string, amount: number) => ({ date, amount });
  const byMonth: Record<string, { date: string; amount: number }[]> = {
    // First month, started late: left out.
    '2026-07': [e('2026-07-20', 5000)],
    '2026-08': [e('2026-08-01', 1000), e('2026-08-10', 2000), e('2026-08-25', 7000)],
    '2026-09': [e('2026-09-02', 3000), e('2026-09-10', 1000), e('2026-09-28', 6000)],
    '2026-10': [],
    '2026-11': [e('2026-11-03', 2000)],
  };
  const spendingIn = (m: string) => byMonth[m] ?? [];
  const loaded = Object.keys(byMonth);

  it('leaves out a first month that started late, and months without spending', () => {
    expect(isWholeMonth('2026-07', spendingIn)).toBe(false);
    expect(isWholeMonth('2026-08', spendingIn)).toBe(true);
    expect(isWholeMonth('2026-10', spendingIn)).toBe(false);
    expect(usualPace('2026-10', spendingIn, loaded)?.months).toEqual(['2026-09', '2026-08']);
  });

  it('averages what was spent by each day', () => {
    const usual = usualPace('2026-10', spendingIn, loaded)!;
    expect(usual.total).toBe(10000);
    expect(usual.byDay[9]).toBe(3500); // by the 10th: (3000 + 4000) / 2
    expect(usual.byDay[30]).toBe(10000); // October's 31st takes the 30-day month's end
  });

  it('forecasts the month end from what usually still comes', () => {
    const usual = usualPace('2026-10', spendingIn, loaded);
    const progress = { isCurrent: true, isFuture: false, day: 10, days: 31 };
    expect(forecastMonthEnd(4000, progress, usual)).toBe(4000 + 6500);
    expect(forecastMonthEnd(4000, progress, null)).toBe(12400); // the pace so far
    expect(forecastMonthEnd(4000, { ...progress, isCurrent: false }, usual)).toBe(4000);
  });
});
