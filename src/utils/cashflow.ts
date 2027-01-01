import { DEFAULT_INCOME_CATEGORY, PAY_INCOME_CATEGORY } from '@/config/categories';
import type { IncomeParts } from './budget';
import { daysInMonth } from './format';

export interface MonthFlow {
  month: string;
  in: number;
  out: number;
}

// ---- One month's cash flow, by category and by day ----

/** A sum of money that came in. */
export interface Inflow {
  categoryId: string; // an income category
  amount: number;
  date: string;
}

/** A category's line in the inflow or outflow table. */
export interface FlowLine {
  categoryId: string;
  count: number;
  amount: number;
  /** Of the table's total, 0–1. */
  share: number;
  /** Against the month before, as a fraction (0.12 = 12% more); null when the month before had none. */
  change: number | null;
}

/**
 * A month's money in: each account's pay (as Salary, on the 1st) and the
 * extras on the day they came in. Pay with no account is one sum.
 */
export function inflowsOf(
  budget: IncomeParts | null | undefined,
  month: string,
  /** Maps a stored category to one that exists, e.g. a deleted one to Other. */
  resolve: (id: string | undefined) => string = (id) => id ?? DEFAULT_INCOME_CATEGORY,
): Inflow[] {
  if (!budget) return [];
  const first = `${month}-01`;
  const pays = budget.incomes ? Object.values(budget.incomes) : [budget.income];
  return [
    ...pays.filter((amount) => amount > 0).map((amount) => ({ categoryId: PAY_INCOME_CATEGORY, amount, date: first })),
    ...(budget.extras ?? []).map((x) => ({ categoryId: resolve(x.categoryId), amount: x.amount, date: x.date ?? first })),
  ];
}

/** Lines per category, largest first, each compared with the month before. */
export function flowLines(items: readonly { categoryId: string; amount: number }[], before: readonly { categoryId: string; amount: number }[]): FlowLine[] {
  const group = (list: readonly { categoryId: string; amount: number }[]) => {
    const out = new Map<string, { count: number; amount: number }>();
    for (const i of list) {
      const g = out.get(i.categoryId) ?? { count: 0, amount: 0 };
      out.set(i.categoryId, { count: g.count + 1, amount: g.amount + i.amount });
    }
    return out;
  };
  const now = group(items);
  const then = group(before);
  const total = [...now.values()].reduce((s, g) => s + g.amount, 0);
  return [...now.entries()]
    .map(([categoryId, g]) => {
      const prev = then.get(categoryId)?.amount ?? 0;
      return { categoryId, count: g.count, amount: g.amount, share: total ? g.amount / total : 0, change: prev ? (g.amount - prev) / prev : null };
    })
    .sort((a, b) => b.amount - a.amount);
}

export interface DayFlow {
  date: string;
  in: number;
  out: number;
}

/** Every day of the month with what came in and went out on it. */
export function dailyFlow(month: string, inflows: readonly { amount: number; date: string }[], outflows: readonly { amount: number; date: string }[]): DayFlow[] {
  const days: DayFlow[] = Array.from({ length: daysInMonth(month) }, (_, i) => ({ date: `${month}-${String(i + 1).padStart(2, '0')}`, in: 0, out: 0 }));
  const at = (date: string) => days[Number(date.slice(8, 10)) - 1];
  for (const i of inflows) { const d = at(i.date); if (d && i.date.startsWith(month)) d.in += i.amount; }
  for (const o of outflows) { const d = at(o.date); if (d && o.date.startsWith(month)) d.out += o.amount; }
  return days;
}

/** Running totals of money in and out through the month. */
export function runningFlow(days: readonly DayFlow[]): DayFlow[] {
  let inSoFar = 0;
  let outSoFar = 0;
  return days.map((d) => ({ date: d.date, in: (inSoFar += d.in), out: (outSoFar += d.out) }));
}

/** A week of the month, counted from the 1st, with what came in and went out in it. */
export interface WeekFlow {
  /** The week's first day, e.g. 2026-12-08. */
  month: string;
  from: number;
  to: number;
  in: number;
  out: number;
}

/** The month in weeks from the 1st: days 1–7, 8–14, 15–21, 22–28, and what's left. */
export function weeklyFlow(month: string, inflows: readonly { amount: number; date: string }[], outflows: readonly { amount: number; date: string }[]): WeekFlow[] {
  const days = dailyFlow(month, inflows, outflows);
  const weeks: WeekFlow[] = [];
  for (let from = 1; from <= days.length; from += 7) {
    const part = days.slice(from - 1, from + 6);
    weeks.push({
      month: part[0].date, from, to: from + part.length - 1,
      in: part.reduce((s, d) => s + d.in, 0),
      out: part.reduce((s, d) => s + d.out, 0),
    });
  }
  return weeks;
}
