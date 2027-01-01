import { tx } from '@/i18n/t';
import { toLatin } from './merchant';
import type { EntryKind } from './spending';

/** What a row in the list is: an entry's kind, money in, or money moved between the household's accounts. */
export type ActivityKind = EntryKind | 'income' | 'transfer';

export type SortOrder = 'newest' | 'oldest' | 'largest';

// Labels are English, shown through t().
export const SORT_ORDERS: { value: SortOrder; label: string }[] = [
  { value: 'newest', label: tx('Newest') },
  { value: 'oldest', label: tx('Oldest') },
  { value: 'largest', label: tx('Largest') },
];

/** Which way the money went: out (spending, savings, investments), in, or between accounts; '' for all. */
export type Flow = '' | 'out' | 'in' | 'transfer';

export const FLOWS: { value: Flow; label: string }[] = [
  { value: '', label: tx('All') },
  { value: 'out', label: tx('Spending') },
  { value: 'in', label: tx('Income') },
  { value: 'transfer', label: tx('Transfers') },
];

/** Kinds of money out, to narrow Spending further. */
export const OUT_KINDS: { value: EntryKind | ''; label: string }[] = [
  { value: '', label: tx('All money out') },
  { value: 'spending', label: tx('Spending') },
  { value: 'saved', label: tx('Savings') },
  { value: 'invested', label: tx('Investments') },
];

export interface TransactionFilter {
  text: string; // matched against the memo, the category and the shop, and amounts (see amountTerm)
  flow: Flow;
  /** Only with Spending: one kind of money out; '' for all of it. */
  kind: EntryKind | '';
  categoryId: string; // '' for all; an income category as `${INCOME_PREFIX}${id}`
  accountId: string; // '' for all
  sort: SortOrder;
}

export const NO_FILTER: TransactionFilter = { text: '', flow: '', kind: '', categoryId: '', accountId: '', sort: 'newest' };

/** Income categories and spending categories are told apart in the category filter by this. */
export const INCOME_PREFIX = 'in:';

export const flowOf = (kind: ActivityKind): Exclude<Flow, ''> => (kind === 'income' ? 'in' : kind === 'transfer' ? 'transfer' : 'out');

/** Whether a category in the filter belongs with a flow: income categories with Income, the rest with Spending. */
const categoryFits = (categoryId: string, flow: Flow) =>
  !categoryId || flow === '' || (flow === 'in') === categoryId.startsWith(INCOME_PREFIX);

/** The filter switched to another flow, dropping a category or kind that doesn't belong with it. */
export function withFlow(f: TransactionFilter, flow: Flow): TransactionFilter {
  return {
    ...f, flow,
    kind: flow === 'out' ? f.kind : '',
    categoryId: flow === 'transfer' || !categoryFits(f.categoryId, flow) ? '' : f.categoryId,
  };
}

/** Whether anything narrows the list (the order doesn't). */
export const isFiltered = (f: TransactionFilter) => !!(f.text.trim() || f.flow || f.kind || f.categoryId || f.accountId);

/** What the filter reads from a row. */
export interface FilterFacts {
  date: string;
  amount: number;
  kind: ActivityKind;
  /** The spending category, or `${INCOME_PREFIX}${id}` for income. */
  categoryId?: string;
  /** Every account it touches: a transfer has two. */
  accountIds: readonly (string | undefined)[];
  /** The words it's found by. */
  text: string;
}

const CURRENCY_WORDS = /(ден|den|mkd)\.?$/i;
/** "ден" typed after an amount, as in "1.500 ден", is part of the amount, not a word to find. */
const isCurrencyWord = (w: string) => w.replace(CURRENCY_WORDS, '') === '';
/** "1.200", "1,200" or "1200" as a whole number of denars. */
const toDenars = (s: string): number | null => {
  const digits = s.replace(/[.,\s]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : null;
};

/**
 * A search word read as an amount, if it is one: "1200", "1.200" or
 * "1200ден" match that amount exactly; ">5000", "<500", ">=1000" and
 * "1000-2000" match a range.
 */
export function amountTerm(word: string): ((amount: number) => boolean) | null {
  const w = word.replace(CURRENCY_WORDS, '');
  const cmp = /^(>=|<=|>|<)(.+)$/.exec(w);
  if (cmp) {
    const n = toDenars(cmp[2]);
    if (n === null) return null;
    return { '>': (a: number) => a > n, '<': (a: number) => a < n, '>=': (a: number) => a >= n, '<=': (a: number) => a <= n }[cmp[1] as '>' | '<' | '>=' | '<='];
  }
  const range = /^([\d.,]+)-([\d.,]+)$/.exec(w);
  if (range) {
    const [lo, hi] = [toDenars(range[1]), toDenars(range[2])];
    if (lo === null || hi === null) return null;
    return (a) => a >= Math.min(lo, hi) && a <= Math.max(lo, hi);
  }
  const n = toDenars(w);
  return n === null ? null : (a) => a === n;
}

/** A word matches an entry when its text contains it, or, for a number, when its amount fits. */
const matches = (word: string, hay: string, amount: number) => {
  const byAmount = amountTerm(word);
  return (byAmount !== null && byAmount(amount)) || hay.includes(toLatin(word));
};

/**
 * Rows matching a filter, in its order; rows of the same day keep the order
 * they came in. `factsOf` says what each row is.
 */
export function filterTransactions<T>(items: readonly T[], f: TransactionFilter, factsOf: (item: T) => FilterFacts): T[] {
  const words = f.text.trim().toLowerCase().split(/\s+/).filter((w) => w && !isCurrencyWord(w));
  const rows = items.map((item) => ({ item, facts: factsOf(item) })).filter(({ facts }) => {
    if (f.categoryId && facts.categoryId !== f.categoryId) return false;
    if (f.accountId && !facts.accountIds.includes(f.accountId)) return false;
    if (f.flow && flowOf(facts.kind) !== f.flow) return false;
    if (f.kind && facts.kind !== f.kind) return false;
    if (words.length) {
      const hay = toLatin(facts.text);
      if (!words.every((w) => matches(w, hay, facts.amount))) return false;
    }
    return true;
  });
  type Row = (typeof rows)[number];
  const byDate = (a: Row, b: Row) => a.facts.date.localeCompare(b.facts.date);
  rows.sort(f.sort === 'largest' ? (a, b) => b.facts.amount - a.facts.amount || byDate(b, a) : f.sort === 'oldest' ? byDate : (a, b) => byDate(b, a));
  return rows.map((r) => r.item);
}
