import type { Expense, KgNode } from '@/db/types';
import type { GraphIndex } from './graph';
import { merchantKey, significantWords } from './merchant';

// Expenses whose memo resolves to a shop they aren't linked to yet.
export interface MatchedGroup {
  shop: KgNode;
  categoryId?: string; // the shop's category (its own or its chain's)
  notSpending: boolean;
  expenses: Expense[];
}

// Expenses with the same memo (after normalizing) that no shop recognizes.
export interface UnmatchedGroup {
  key: string;
  label: string; // the memo as first typed
  expenses: Expense[];
  categoryId: string; // the category most of them are in
  suggestion?: KgNode; // a shop with a similarly spelled name, if any
}

export interface PastMatch {
  matched: MatchedGroup[];
  unmatched: UnmatchedGroup[];
  linked: number; // already linked to a shop that still exists
  blank: number; // no memo to go on
}

const newestFirst = (a: Expense, b: Expense) => b.date.localeCompare(a.date);

export function matchPastExpenses(expenses: Expense[], graph: GraphIndex): PastMatch {
  const matched = new Map<string, MatchedGroup>();
  const unmatched = new Map<string, UnmatchedGroup>();
  let linked = 0;
  let blank = 0;

  for (const e of expenses) {
    if (e.shopId && graph.nodes.get(e.shopId)?.type === 'shop') { linked++; continue; }
    const hit = graph.resolve(e.description);
    if (hit) {
      const group = matched.get(hit.shop.id)
        ?? { shop: hit.shop, categoryId: hit.categoryId, notSpending: hit.notSpending, expenses: [] };
      group.expenses.push(e);
      matched.set(hit.shop.id, group);
      continue;
    }
    const key = merchantKey(e.description ?? '');
    if (!key) { blank++; continue; }
    const group = unmatched.get(key) ?? { key, label: e.description.trim(), expenses: [], categoryId: e.categoryId };
    group.expenses.push(e);
    unmatched.set(key, group);
  }

  const shopWords = graph.shops.map((shop) => ({
    shop,
    words: new Set([shop.label, ...graph.aliasesOf(shop.id).map((a) => a.label)].flatMap(significantWords)),
  }));

  for (const group of unmatched.values()) {
    group.expenses.sort(newestFirst);
    group.categoryId = mostCommon(group.expenses.map((e) => e.categoryId));
    group.suggestion = suggestShop(group.label, shopWords);
  }
  for (const group of matched.values()) group.expenses.sort(newestFirst);

  return {
    matched: [...matched.values()].sort((a, b) => b.expenses.length - a.expenses.length || a.shop.label.localeCompare(b.shop.label)),
    unmatched: [...unmatched.values()].sort((a, b) => b.expenses.length - a.expenses.length || a.key.localeCompare(b.key)),
    linked,
    blank,
  };
}

function mostCommon(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

// Two words look like the same name typed differently ("ramstor" / "ramstore",
// "tineks" / "tinex") when they share a long enough start.
function similar(a: string, b: string): boolean {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i >= 4 && i >= 0.8 * Math.min(a.length, b.length);
}

function suggestShop(memo: string, shopWords: { shop: KgNode; words: Set<string> }[]): KgNode | undefined {
  const words = significantWords(memo);
  if (words.length === 0) return undefined;
  let best: { shop: KgNode; score: number } | undefined;
  for (const { shop, words: known } of shopWords) {
    const score = words.filter((w) => [...known].some((k) => similar(w, k))).length;
    if (score > 0 && (!best || score > best.score)) best = { shop, score };
  }
  return best?.shop;
}
