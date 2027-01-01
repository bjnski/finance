import type { Expense } from '@/db/types';
import type { GraphIndex } from './graph';
import { groupBy, median, sumAmounts, totalsBy } from './aggregate';
import { daysInMonth, prevMonth, recentMonths, toISODate } from './format';
import { significantWords } from './merchant';
import { isSpending } from './spending';
import { shopGroupOf, shopOf } from './shopDetails';

// The numbers behind the Overview and Analysis screens. All pure, all take
// `today` so tests can pin the date.

// ---------------------------------------------------------------------------
// Where we are in a month

export interface MonthProgress {
  isCurrent: boolean; // the month is in progress today
  isFuture: boolean;
  day: number; // days elapsed including today (current month), else the month's length
  days: number; // days in the month
}

export function monthProgress(month: string, today: Date = new Date()): MonthProgress {
  const now = toISODate(today).slice(0, 7);
  const days = daysInMonth(month);
  const isCurrent = month === now;
  return { isCurrent, isFuture: month > now, day: isCurrent ? Math.min(today.getDate(), days) : days, days };
}

// Month-end spending at the pace so far. Past months are already final.
export function projectMonthEnd(spent: number, progress: MonthProgress): number {
  if (!progress.isCurrent || progress.day <= 0) return spent;
  return Math.round((spent / progress.day) * progress.days);
}

// Expenses dated on or before the given day of their month.
export function throughDay<T extends Pick<Expense, 'date'>>(expenses: readonly T[], day: number): T[] {
  return expenses.filter((e) => Number(e.date.slice(8, 10)) <= day);
}

export interface Allowance {
  /** Today's share: what was left this morning, split evenly over the days left. */
  perDay: number;
  /** Today's share less what was spent today; below zero once today's share is used up. */
  leftToday: number;
  /** Days left, today included. */
  daysLeft: number;
  /** What is left a day from tomorrow on; null on the month's last day. */
  fromTomorrow: number | null;
}

/** From this share of today's amount on, today is close to its limit. */
export const CLOSE_TO_LIMIT = 0.8;

/** How today is going: well under today's share, close to it, or over it. */
export type DayTone = 'fine' | 'close' | 'over';
export function dayTone(spentToday: number, perDay: number): DayTone {
  if (spentToday > perDay) return 'over';
  return spentToday >= perDay * CLOSE_TO_LIMIT ? 'close' : 'fine';
}
export const DAY_TONE_TEXT: Record<DayTone, string> = { fine: 'text-success', close: 'text-warning', over: 'text-danger' };

// What can be spent today and on each day after it. Today's share is fixed
// when the day starts, so what's spent today comes off today's share rather
// than being spread over the whole rest of the month.
export function dailyAllowance(remaining: number, progress: MonthProgress, spentToday = 0): Allowance | null {
  if (!progress.isCurrent) return null;
  const daysLeft = progress.days - progress.day + 1;
  const perDay = Math.floor(Math.max(0, remaining + spentToday) / daysLeft);
  return {
    perDay,
    leftToday: perDay - spentToday,
    daysLeft,
    fromTomorrow: daysLeft > 1 ? Math.floor(Math.max(0, remaining) / (daysLeft - 1)) : null,
  };
}

// Where spending "should" be today on a straight line to the limit, in percent.
export function pacePct(progress: MonthProgress): number | undefined {
  return progress.isCurrent ? (progress.day / progress.days) * 100 : undefined;
}

// ---------------------------------------------------------------------------
// This month against last month, like for like

export interface MonthComparison {
  total: number;
  prevTotal: number;
  /** Day of the month both sides were cut at, when the month is still in progress. */
  cutoffDay: number | null;
  movers: { categoryId: string; delta: number }[];
}

export function compareWithPrevious(current: Expense[], previous: Expense[], progress: MonthProgress, maxMovers = 4): MonthComparison {
  const cutoffDay = progress.isCurrent ? progress.day : null;
  const cur = cutoffDay ? throughDay(current, cutoffDay) : current;
  const prev = cutoffDay ? throughDay(previous, cutoffDay) : previous;
  const curCat = totalsBy(cur, (e) => e.categoryId);
  const prevCat = totalsBy(prev, (e) => e.categoryId);
  const movers = [...new Set([...curCat.keys(), ...prevCat.keys()])]
    .map((categoryId) => ({ categoryId, delta: (curCat.get(categoryId) ?? 0) - (prevCat.get(categoryId) ?? 0) }))
    .filter((m) => m.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, maxMovers);
  return { total: sumAmounts(cur), prevTotal: sumAmounts(prev), cutoffDay, movers };
}

// ---------------------------------------------------------------------------
// Each category against its own history

export interface CategoryBaseline {
  categoryId: string;
  current: number; // this month (to date, while it's in progress)
  usual: number; // average of the past months, cut at the same day
  fullMonthAverage: number; // average of whole past months
  flagged: boolean; // unusually high
}

export const UNUSUAL_RATIO = 1.3;
export const UNUSUAL_MIN = 1000; // ден: smaller differences aren't worth a flag

// Compares each category with its average over the last `lookback` months
// before `month` that have any spending. While a month is in progress both
// sides are cut at today's day of the month, so a bill paid on the 2nd
// doesn't look like a spike and a quiet first week doesn't look like a saving.
export function categoryVsAverage(
  spendingIn: (month: string) => Expense[],
  month: string,
  progress: MonthProgress,
  lookback = 6,
): { rows: CategoryBaseline[]; monthsCounted: number } {
  // Whole months only: a first month that started partway would make "usual" too low.
  const past = recentMonths(lookback, prevMonth(month)).filter((m) => isWholeMonth(m, spendingIn));
  const cut = (list: Expense[]) => (progress.isCurrent ? throughDay(list, progress.day) : list);

  const current = totalsBy(cut(spendingIn(month)), (e) => e.categoryId);
  const usualSum = new Map<string, number>();
  const fullSum = new Map<string, number>();
  for (const m of past) {
    for (const [id, amt] of totalsBy(cut(spendingIn(m)), (e) => e.categoryId)) usualSum.set(id, (usualSum.get(id) ?? 0) + amt);
    for (const [id, amt] of totalsBy(spendingIn(m), (e) => e.categoryId)) fullSum.set(id, (fullSum.get(id) ?? 0) + amt);
  }

  const n = past.length;
  const ids = new Set([...current.keys(), ...fullSum.keys()]);
  const rows = [...ids].map((categoryId) => {
    const cur = current.get(categoryId) ?? 0;
    const usual = n ? Math.round((usualSum.get(categoryId) ?? 0) / n) : 0;
    const fullMonthAverage = n ? Math.round((fullSum.get(categoryId) ?? 0) / n) : 0;
    const flagged = n > 0 && cur - usual >= UNUSUAL_MIN && (usual === 0 || cur >= usual * UNUSUAL_RATIO);
    return { categoryId, current: cur, usual, fullMonthAverage, flagged };
  });
  rows.sort((a, b) => (b.current - b.usual) - (a.current - a.usual));
  return { rows, monthsCounted: n };
}

// ---------------------------------------------------------------------------
// Shops

export interface ShopTotal {
  key: string; // chain or shop node id
  label: string;
  amount: number;
  count: number;
  share: number; // of all spending this month, 0–1
  prevAmount: number;
}

// Spending per chain (or per shop, for shops outside a chain), largest first.
export function topShops(current: Expense[], previous: Expense[], graph: GraphIndex, limit = 8) {
  const keyOf = (e: Expense) => {
    const group = shopGroupOf(e, graph);
    return group && { key: group.key, label: group.label };
  };

  const total = sumAmounts(current);
  const rows = new Map<string, ShopTotal>();
  let unlinked = 0;
  let unlinkedCount = 0;
  for (const e of current) {
    const k = keyOf(e);
    if (!k) { unlinked += e.amount; unlinkedCount++; continue; }
    const row = rows.get(k.key) ?? { ...k, amount: 0, count: 0, share: 0, prevAmount: 0 };
    row.amount += e.amount;
    row.count++;
    rows.set(k.key, row);
  }
  for (const e of previous) {
    const k = keyOf(e);
    const row = k && rows.get(k.key);
    if (row) row.prevAmount += e.amount;
  }
  const list = [...rows.values()]
    .map((r) => ({ ...r, share: total > 0 ? r.amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
  return { rows: list.slice(0, limit), shopCount: list.length, unlinked, unlinkedCount };
}

// ---------------------------------------------------------------------------
// Recurring payments

export interface Recurring {
  key: string;
  label: string;
  categoryId: string;
  monthly: number; // typical amount per month
  day: number; // usual day of the month
  monthsSeen: number; // of the months looked at
  paidThisMonth: boolean;
  /** Marked as skipped for this month: not expected, whatever was paid. */
  skipped?: boolean;
}

/** Where a recurring payment stands this month. */
export type RecurringStatus = 'paid' | 'due' | 'missed' | 'skipped';

export function recurringStatus(r: Pick<Recurring, 'paidThisMonth' | 'skipped'>, inProgress: boolean): RecurringStatus {
  if (r.skipped) return 'skipped';
  if (r.paidThisMonth) return 'paid';
  return inProgress ? 'due' : 'missed';
}

/** The payments with the month's skipped ones marked. */
export const withSkipped = (items: readonly Recurring[], skippedKeys: readonly string[] | undefined): Recurring[] =>
  items.map((r) => ({ ...r, skipped: !!skippedKeys?.includes(r.key) }));

/** Payments still expected this month: not paid, not skipped. */
export const stillDue = (items: readonly Recurring[]) => items.filter((r) => !r.paidThisMonth && !r.skipped);

export const RECURRING_LOOKBACK = 6;
export const RECURRING_MIN_MONTHS = 3;
const AMOUNT_TOLERANCE = 0.15;

// Payments that come back month after month at about the same amount: bills,
// subscriptions, memberships. Looks at the `lookback` months before `month`;
// a payee counts when it shows up in at least 3 of them, at most twice a
// month, with amounts within ±15% of the usual one. Investments and other
// "not spending" payments are left out.
export function findRecurring(
  expenses: Expense[], graph: GraphIndex, month: string,
  { lookback = RECURRING_LOOKBACK, savingsCategories }: { lookback?: number; savingsCategories?: ReadonlySet<string> } = {},
): Recurring[] {
  const window = new Set(recentMonths(lookback, prevMonth(month)));

  const keyOf = (e: Expense): { key: string; label: string } | null => {
    const shop = shopOf(e, graph);
    if (shop) return { key: `shop:${shop.id}`, label: shop.label };
    const words = significantWords(e.description);
    return words.length ? { key: `text:${words.join(' ')}`, label: e.description.trim() } : null;
  };

  const tagged = expenses
    .filter((e) => (window.has(e.month) || e.month === month) && isSpending(e, graph, savingsCategories))
    .map((e) => ({ e, k: keyOf(e) }))
    .filter((x): x is { e: Expense; k: { key: string; label: string } } => x.k !== null);

  const out: Recurring[] = [];
  for (const [key, items] of groupBy(tagged, (x) => x.k.key)) {
    const past = items.filter((x) => window.has(x.e.month)).map((x) => x.e);
    const perMonth = groupBy(past, (e) => e.month);
    if (perMonth.size < RECURRING_MIN_MONTHS) continue;
    if ([...perMonth.values()].some((list) => list.length > 2)) continue;

    const typical = median(past.map((e) => e.amount));
    const steady = past.filter((e) => Math.abs(e.amount - typical) <= typical * AMOUNT_TOLERANCE).length;
    if (steady < past.length * 0.8) continue;

    const latest = [...items].sort((a, b) => b.e.date.localeCompare(a.e.date))[0];
    const categories = totalsBy(past, (e) => e.categoryId);
    out.push({
      key,
      label: key.startsWith('shop:') ? latest.k.label : latest.e.description.trim(),
      categoryId: [...categories.entries()].sort((a, b) => b[1] - a[1])[0][0],
      monthly: Math.round(median([...perMonth.values()].map(sumAmounts))),
      day: Math.round(median(past.map((e) => Number(e.date.slice(8, 10))))),
      monthsSeen: perMonth.size,
      paidThisMonth: items.some((x) => x.e.month === month),
    });
  }
  return out.sort((a, b) => b.monthly - a.monthly);
}

// ---------------------------------------------------------------------------
// The trend and savings charts

// Months before the current one are complete; the current one is in progress.
export function isComplete(month: string, today: Date = new Date()): boolean {
  return month < toISODate(today).slice(0, 7);
}

// ---------------------------------------------------------------------------
// The month's forecast from earlier months

/**
 * Whether a month holds a whole month of entries. The first month someone
 * used the app (nothing the month before, and nothing in its first days) is
 * only part of one, so it would make "usual" look too low.
 */
export function isWholeMonth(month: string, entriesIn: (m: string) => readonly Pick<Expense, 'date'>[]): boolean {
  const entries = entriesIn(month);
  if (entries.length === 0) return false;
  if (entriesIn(prevMonth(month)).length > 0) return true;
  const first = Math.min(...entries.map((e) => Number(e.date.slice(8, 10))));
  return first <= FIRST_WEEK_DAY;
}
const FIRST_WEEK_DAY = 5;

/** How spending usually goes through a month, from earlier whole months. */
export interface UsualPace {
  /** The months it's drawn from, newest first. */
  months: string[];
  /** Spent by the end of each day (index 0 is day 1), averaged over those months. */
  byDay: number[];
  /** A whole month, on average. */
  total: number;
}

/**
 * The usual pace for `month`: the up to `count` whole months before it that
 * have spending (the one under way and a partial first month are left out).
 * Null when there are none to go by.
 */
export function usualPace(
  month: string,
  spendingIn: (m: string) => readonly Pick<Expense, 'date' | 'amount'>[],
  loaded: readonly string[],
  count = 6,
  /** Every entry of a month, to tell whether it's whole; its spending when not given. */
  entriesIn: (m: string) => readonly Pick<Expense, 'date'>[] = spendingIn,
): UsualPace | null {
  const days = daysInMonth(month);
  const months = [...loaded].filter((m) => m < month).sort().reverse()
    .filter((m) => isWholeMonth(m, entriesIn)).slice(0, count);
  if (months.length === 0) return null;
  const byDay = Array.from({ length: days }, () => 0);
  let total = 0;
  for (const m of months) {
    const own = daysInMonth(m);
    const daily = Array.from({ length: own }, () => 0);
    for (const e of spendingIn(m)) daily[Number(e.date.slice(8, 10)) - 1] += e.amount;
    let running = 0;
    const cumulative = daily.map((v) => (running += v));
    // A longer or shorter month is read day for day; its last day counts as this month's last.
    for (let d = 0; d < days; d++) byDay[d] += d === days - 1 ? running : cumulative[Math.min(d, own - 1)];
    total += running;
  }
  return { months, byDay: byDay.map((v) => Math.round(v / months.length)), total: Math.round(total / months.length) };
}

/**
 * Where the month is heading: what's spent so far plus what usually still
 * comes after this day. Without earlier months to go by, the pace so far.
 */
export function forecastMonthEnd(spent: number, progress: MonthProgress, usual: UsualPace | null): number {
  if (!progress.isCurrent) return spent;
  if (!usual) return projectMonthEnd(spent, progress);
  const usuallyLeft = Math.max(0, usual.total - (usual.byDay[progress.day - 1] ?? usual.total));
  return Math.round(spent + usuallyLeft);
}
