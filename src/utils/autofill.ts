import type { Expense } from '@/db/types';
import { merchantKey } from '@/utils/merchant';

// Autofill for the new-entry form: past entries whose memo matches what's
// being typed, with what they were filed as. Picking one fills in the memo,
// the category and the account, and the amount when it never changes (a
// subscription, a set fee).

export interface Autofill {
  /** The memo as it was last written. */
  description: string;
  /** The category it has gone under most often. */
  categoryId: string;
  /** The account it was last paid from, if any. */
  accountId?: string;
  /** Its amount in denars, when the last few times were all the same. */
  amount?: number;
  /** How many times it was entered. */
  uses: number;
}

/** Typed text shorter than this suggests nothing. */
export const MIN_TYPED = 2;
/** How many recent entries must agree before the amount is filled in. */
const SAME_AMOUNT_RUN = 2;
const RECENT_FOR_AMOUNT = 3;

/**
 * Past entries matching `typed`, best first: memos that start with it before
 * ones with a word that does, then the most used, then the most recent. Only
 * entries in `categoryIds` count (the form's mode: spending or savings).
 */
export function autofillFor(entries: readonly Expense[], typed: string, categoryIds: ReadonlySet<string>, limit = 4): Autofill[] {
  const query = merchantKey(typed);
  if (query.length < MIN_TYPED) return [];

  // Same memo, however it was capitalised or spelt in Cyrillic or Latin.
  const groups = new Map<string, Expense[]>();
  for (const e of entries) {
    if (!categoryIds.has(e.categoryId)) continue;
    const key = merchantKey(e.description);
    if (!key || key === query) continue;
    if (matchRank(key, query) === null) continue;
    const group = groups.get(key);
    if (group) group.push(e);
    else groups.set(key, [e]);
  }

  return [...groups.entries()]
    .map(([key, list]) => ({ key, rank: matchRank(key, query)!, list: [...list].sort(newestFirst) }))
    .sort((a, b) => a.rank - b.rank || b.list.length - a.list.length || newestFirst(a.list[0], b.list[0]))
    .slice(0, limit)
    .map(({ list }) => summarise(list));
}

/** 0: the memo starts with the text; 1: one of its words does; null: no match. */
function matchRank(key: string, query: string): number | null {
  if (key.startsWith(query)) return 0;
  return key.includes(` ${query}`) ? 1 : null;
}

function newestFirst(a: Expense, b: Expense): number {
  return b.date.localeCompare(a.date);
}

/** One suggestion from a memo's entries, newest first. */
function summarise(list: Expense[]): Autofill {
  const latest = list[0];
  const recent = list.slice(0, RECENT_FOR_AMOUNT);
  const sameAmount = recent.length >= SAME_AMOUNT_RUN && recent.every((e) => e.amount === latest.amount);
  return {
    description: latest.description.trim(),
    categoryId: mostCommon(list.map((e) => e.categoryId)),
    accountId: list.find((e) => e.accountId)?.accountId,
    amount: sameAmount ? latest.amount : undefined,
    uses: list.length,
  };
}

/** The most frequent value; ties go to the one seen first (the newest). */
function mostCommon(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = values[0];
  for (const v of values) if (counts.get(v)! > counts.get(best)!) best = v;
  return best;
}
