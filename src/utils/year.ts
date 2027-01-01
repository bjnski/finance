import type { Expense } from '@/db/types';
import { sumAmounts, totalsBy } from './aggregate';
import { isComplete, isWholeMonth } from './analysis';
import { monthKey } from './format';

/** One month of a year: money in, spending, and what was put aside or invested. */
export interface YearMonth {
  month: string;
  in: number;
  out: number; // spending
  putAside: number; // entries in savings categories
  invested: number; // paid to investment shops, not spending
  /** A finished month with a whole month of entries, so it counts in averages. */
  whole: boolean;
}

export interface YearSummary {
  year: number;
  months: YearMonth[];
  income: number;
  spent: number;
  putAside: number;
  invested: number;
  /** Income not spent, as a share of income (0–1); null without income. */
  keptShare: number | null;
  /** Averages over whole months only. */
  averageIn: number | null;
  averageOut: number | null;
  wholeMonths: number;
  highest: YearMonth | null; // most spent, of the whole months
  lowest: YearMonth | null;
  /** Spending by category over the year, most first. */
  categories: CategoryShare[];
  /** The year's spending entries, for listing what's behind a figure. */
  spending: Expense[];
}

export interface CategoryShare { categoryId: string; amount: number; share: number }

export const monthsOfYear = (year: number): string[] => Array.from({ length: 12 }, (_, i) => monthKey(year, i));

/**
 * A year in numbers. `split` sorts a month's entries into spending, money
 * put aside and investments; `incomeOf` is a month's pay and extras.
 */
export function yearSummary(
  year: number,
  entries: readonly Expense[],
  split: (entries: Expense[]) => { spending: Expense[]; saved: Expense[]; notSpending: Expense[] },
  incomeOf: (month: string) => number,
  today: Date = new Date(),
): YearSummary {
  const byMonth = new Map<string, Expense[]>();
  for (const e of entries) byMonth.set(e.month, [...(byMonth.get(e.month) ?? []), e]);
  const entriesIn = (m: string) => byMonth.get(m) ?? [];

  const spendingAll: Expense[] = [];
  const months = monthsOfYear(year).map((month): YearMonth => {
    const parts = split(entriesIn(month));
    spendingAll.push(...parts.spending);
    return {
      month,
      in: incomeOf(month),
      out: sumAmounts(parts.spending),
      putAside: sumAmounts(parts.saved),
      invested: sumAmounts(parts.notSpending),
      whole: isComplete(month, today) && isWholeMonth(month, entriesIn),
    };
  });

  const sum = (pick: (m: YearMonth) => number) => months.reduce((s, m) => s + pick(m), 0);
  const income = sum((m) => m.in);
  const spent = sum((m) => m.out);
  const whole = months.filter((m) => m.whole);
  const average = (pick: (m: YearMonth) => number) => (whole.length ? Math.round(whole.reduce((s, m) => s + pick(m), 0) / whole.length) : null);
  const byOut = [...whole].sort((a, b) => b.out - a.out);
  const categories = categoryShares(spendingAll);

  return {
    year, months, income, spent,
    putAside: sum((m) => m.putAside),
    invested: sum((m) => m.invested),
    keptShare: income > 0 ? (income - spent) / income : null,
    averageIn: average((m) => m.in),
    averageOut: average((m) => m.out),
    wholeMonths: whole.length,
    highest: byOut[0] ?? null,
    lowest: byOut.length > 1 ? byOut[byOut.length - 1] : null,
    categories,
    spending: spendingAll,
  };
}

/** Spending by category, most first, each with its share of the whole. */
export function categoryShares(spending: readonly Expense[]): CategoryShare[] {
  const total = sumAmounts(spending);
  return [...totalsBy(spending, (e) => e.categoryId)]
    .map(([categoryId, amount]) => ({ categoryId, amount, share: total ? amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

/** A quarter of the year: its three months added up. `month` is its key, e.g. 2026-Q2. */
export interface YearQuarter extends Omit<YearMonth, 'whole'> {
  months: string[];
}

export function quartersOf(summary: Pick<YearSummary, 'year' | 'months'>): YearQuarter[] {
  return [0, 1, 2, 3].map((q) => {
    const part = summary.months.slice(q * 3, q * 3 + 3);
    const add = (pick: (m: YearMonth) => number) => part.reduce((s, m) => s + pick(m), 0);
    return {
      month: `${summary.year}-Q${q + 1}`, months: part.map((m) => m.month),
      in: add((m) => m.in), out: add((m) => m.out), putAside: add((m) => m.putAside), invested: add((m) => m.invested),
    };
  });
}

/**
 * The year to open on: the selected month's, except in January, when the
 * new year has hardly begun and the one just ended says more.
 */
export function startingYear(month: string): number {
  const [year, m] = month.split('-').map(Number);
  return m === 1 ? year - 1 : year;
}
