import { describe, expect, it } from 'vitest';
import { expense } from '@/test/fixtures';
import { categoryShares, monthsOfYear, quartersOf, startingYear, yearSummary } from './year';

describe('a year in numbers', () => {
  const entries = [
    expense({ amount: 900, date: '2026-07-20', categoryId: 'food' }), // the first month, started late
    expense({ amount: 1000, date: '2026-08-02', categoryId: 'food' }),
    expense({ amount: 3000, date: '2026-09-01', categoryId: 'rent' }),
    expense({ amount: 500, date: '2026-09-15', categoryId: 'save' }),
    expense({ amount: 2000, date: '2026-12-03', categoryId: 'food' }), // under way
  ];
  const split = (list: typeof entries) => ({
    spending: list.filter((e) => e.categoryId !== 'save'),
    saved: list.filter((e) => e.categoryId === 'save'),
    notSpending: [],
  });
  const income = (m: string) => (m >= '2026-07' ? 10000 : 0);
  const today = new Date(2026, 11, 10);
  const year = yearSummary(2026, entries, split, income, today);

  it('has all twelve months, with each one’s money in and out', () => {
    expect(monthsOfYear(2026)).toHaveLength(12);
    expect(year.months.find((m) => m.month === '2026-09')).toMatchObject({ in: 10000, out: 3000, putAside: 500 });
  });

  it('adds up the year', () => {
    expect(year.income).toBe(60000);
    expect(year.spent).toBe(6900);
    expect(year.putAside).toBe(500);
    expect(year.keptShare).toBeCloseTo(53100 / 60000);
  });

  it('averages whole months only: not a partial first month, not the month under way', () => {
    expect(year.wholeMonths).toBe(2); // August and September; months without entries don't count either
    expect(year.averageOut).toBe(2000);
    expect(year.highest?.month).toBe('2026-09');
  });

  it('ranks categories by what was spent in them', () => {
    expect(year.categories.map((c) => c.categoryId)).toEqual(['food', 'rent']);
    expect(year.categories[0].amount).toBe(3900);
  });
});

describe('the year to open on', () => {
  it('is the month’s year, or the one just ended in January', () => {
    expect(startingYear('2026-12')).toBe(2026);
    expect(startingYear('2027-01')).toBe(2026);
    expect(startingYear('2027-02')).toBe(2027);
  });
});

describe('a year by quarter', () => {
  it('adds up each quarter’s three months', () => {
    const months = monthsOfYear(2026).map((month, i) => ({ month, in: 100, out: i + 1, putAside: 0, invested: 0, whole: true }));
    const quarters = quartersOf({ year: 2026, months });
    expect(quarters.map((q) => q.month)).toEqual(['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4']);
    expect(quarters[3]).toMatchObject({ months: ['2026-10', '2026-11', '2026-12'], in: 300, out: 10 + 11 + 12 });
  });

  it('shares spending out by category', () => {
    const shares = categoryShares([
      expense({ amount: 300, date: '2026-01-02', categoryId: 'food' }),
      expense({ amount: 100, date: '2026-02-02', categoryId: 'fun' }),
    ]);
    expect(shares).toEqual([{ categoryId: 'food', amount: 300, share: 0.75 }, { categoryId: 'fun', amount: 100, share: 0.25 }]);
  });
});
