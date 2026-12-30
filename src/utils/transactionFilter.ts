import type { Expense } from '@/db/types';
import type { EntryKind } from './spending';

export type SortOrder = 'newest' | 'oldest' | 'largest';

export const SORT_ORDERS: { value: SortOrder; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'largest', label: 'Largest' },
];

export interface TransactionFilter {
  text: string; // matched against the memo, the category and the shop, and amounts (see amountTerm)
  categoryId: string; // '' for all
  accountId: string; // '' for all
  kind: EntryKind | ''; // '' for all
  sort: SortOrder;
}

export const NO_FILTER: TransactionFilter = { text: '', categoryId: '', accountId: '', kind: '', sort: 'newest' };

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
  return (byAmount !== null && byAmount(amount)) || hay.includes(word);
};

/** Entries matching a filter, in its order. `searchable` gives the words an entry is found by. */
export function filterTransactions(
  entries: readonly Expense[],
  f: TransactionFilter,
  { kindOf, searchable }: { kindOf: (e: Expense) => EntryKind; searchable: (e: Expense) => string },
): Expense[] {
  const words = f.text.trim().toLowerCase().split(/\s+/).filter((w) => w && !isCurrencyWord(w));
  const rows = entries.filter((e) => {
    if (f.categoryId && e.categoryId !== f.categoryId) return false;
    if (f.accountId && e.accountId !== f.accountId) return false;
    if (f.kind && kindOf(e) !== f.kind) return false;
    if (words.length) {
      const hay = searchable(e).toLowerCase();
      if (!words.every((w) => matches(w, hay, e.amount))) return false;
    }
    return true;
  });
  const byDate = (a: Expense, b: Expense) => a.date.localeCompare(b.date);
  rows.sort(f.sort === 'largest' ? (a, b) => b.amount - a.amount || byDate(b, a) : f.sort === 'oldest' ? byDate : (a, b) => byDate(b, a));
  return rows;
}
