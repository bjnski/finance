// Recurring payments and income: when each falls due in a month, whether it
// has already been recorded, and how the month adds up. Pure, so the screen
// and the tests share one set of rules.
import type { Expense, ExtraIncome, ScheduledItem } from '@/db/types';
import type { Recurring } from './analysis';
import { amountScore } from './reconcile';
import { sharedWords, significantWords } from './merchant';
import { addDays, daysInMonth } from './format';

/** A recorded entry this many days either side of the due date still counts. */
export const MATCH_WINDOW_DAYS = 5;
/** Unrecorded items this close ahead can already be recorded. */
export const DUE_SOON_DAYS = 3;
/** amountScore at or above this means the amounts are within about 10%. */
const MIN_AMOUNT_SCORE = 0.3;
/** 0 = Sunday, 1 = Monday: weeks start on Monday here. */
export const WEEK_START = 1;

export const activeIn = (item: Pick<ScheduledItem, 'startMonth' | 'endMonth'>, month: string) =>
  item.startMonth <= month && (!item.endMonth || month <= item.endMonth);

/** The item's date in `month`; the 31st falls on the last day of a shorter month. */
export function dueDate(item: Pick<ScheduledItem, 'dayOfMonth'>, month: string): string {
  const day = Math.min(Math.max(1, Math.round(item.dayOfMonth)), daysInMonth(month));
  return `${month}-${String(day).padStart(2, '0')}`;
}

export interface Occurrence {
  item: ScheduledItem;
  date: string; // due date, "YYYY-MM-DD"
}

/** Every item that applies to `month`, by due date (income first on a shared day). */
export function occurrencesIn(items: readonly ScheduledItem[], month: string): Occurrence[] {
  return items
    .filter((item) => activeIn(item, month))
    .map((item) => ({ item, date: dueDate(item, month) }))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.item.kind === b.item.kind ? 0 : a.item.kind === 'income' ? -1 : 1));
}

const dayGap = (a: string, b: string) =>
  Math.round(Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);

/** Whether two descriptions name the same thing: a shared word, or one starting with the other's first 4 letters. */
export function sharesWords(a: string, b: string): boolean {
  return sharedWords(significantWords(a), significantWords(b)).length > 0;
}

/**
 * The entry that already records an expense occurrence: close to the due date,
 * about the same amount, and the same category or a description in common.
 * `taken` holds entries already claimed by another occurrence.
 */
export function matchOccurrence(
  occurrence: Occurrence,
  expenses: readonly Expense[],
  taken: ReadonlySet<string> = new Set(),
): Expense | undefined {
  const { item, date } = occurrence;
  if (item.kind !== 'expense') return undefined;
  let best: Expense | undefined;
  for (const e of expenses) {
    if (e.id && taken.has(e.id)) continue;
    const gap = dayGap(e.date, date);
    if (gap > MATCH_WINDOW_DAYS) continue;
    if (amountScore(item.amount, e.amount) < MIN_AMOUNT_SCORE) continue;
    if (e.categoryId !== item.categoryId && !sharesWords(item.description, e.description)) continue;
    if (!best || gap < dayGap(best.date, date)) best = e;
  }
  return best;
}

/** The extra income that records an income occurrence: same note, about the same amount. */
export function matchIncome(occurrence: Occurrence, extras: readonly ExtraIncome[], taken: ReadonlySet<string> = new Set()): ExtraIncome | undefined {
  const note = occurrence.item.description.trim().toLowerCase();
  return extras.find((x) => !taken.has(x.id) && x.note.trim().toLowerCase() === note && amountScore(occurrence.item.amount, x.amount) >= MIN_AMOUNT_SCORE);
}

export type OccurrenceStatus =
  | { state: 'recorded'; date?: string } // the entry's or the income's date, when it has one
  | { state: 'due' } // today or overdue, or within DUE_SOON_DAYS: can be recorded
  | { state: 'upcoming' };

export interface ResolvedOccurrence extends Occurrence {
  status: OccurrenceStatus;
}

/** Each occurrence of the month with whether it's recorded, due or still ahead. */
export function resolveOccurrences(
  items: readonly ScheduledItem[], month: string, expenses: readonly Expense[], extras: readonly ExtraIncome[], today: string,
): ResolvedOccurrence[] {
  const takenExpenses = new Set<string>();
  const takenExtras = new Set<string>();
  const soon = addDays(today, DUE_SOON_DAYS);
  return occurrencesIn(items, month).map((o) => {
    if (o.item.kind === 'expense') {
      const hit = matchOccurrence(o, expenses, takenExpenses);
      if (hit) {
        if (hit.id) takenExpenses.add(hit.id);
        return { ...o, status: { state: 'recorded', date: hit.date } };
      }
    } else {
      const hit = matchIncome(o, extras, takenExtras);
      if (hit) {
        takenExtras.add(hit.id);
        return { ...o, status: { state: 'recorded' } };
      }
    }
    return { ...o, status: { state: o.date <= soon ? 'due' : 'upcoming' } };
  });
}

export interface ScheduleSummary {
  income: number;
  expenses: number;
  net: number;
  recorded: number; // income and expenses already in the books
  outstanding: number; // not recorded yet
}

export function summarise(occurrences: readonly ResolvedOccurrence[]): ScheduleSummary {
  let income = 0;
  let expenses = 0;
  let recorded = 0;
  for (const o of occurrences) {
    if (o.item.kind === 'income') income += o.item.amount;
    else expenses += o.item.amount;
    if (o.status.state === 'recorded') recorded += o.item.amount;
  }
  return { income, expenses, net: income - expenses, recorded, outstanding: income + expenses - recorded };
}

/** The month as weeks of ISO dates, starting on WEEK_START; null pads the first and last week. */
export function calendarWeeks(month: string, weekStart: number = WEEK_START): (string | null)[][] {
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() - weekStart + 7) % 7;
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysInMonth(month); d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Detected recurring payments that nothing scheduled covers yet. */
export function unscheduled(recurring: readonly Recurring[], items: readonly ScheduledItem[]): Recurring[] {
  return recurring.filter((r) => !items.some((item) =>
    item.kind === 'expense'
    && (sharesWords(item.description, r.label) || (item.categoryId === r.categoryId && amountScore(r.monthly, item.amount) >= MIN_AMOUNT_SCORE)),
  ));
}
