import type { Expense } from '@/db/types';
import type { GraphIndex } from './graph';
import { merchantKey, significantWords } from './merchant';

// Guesses a category for a payment text from how the household filed its
// own entries. Every word of past memos votes for the categories it was filed
// under, and a guess needs a clear winner. History comes first because the
// household files by purpose (lunch at Vega under Work, fuel on a trip under
// Vacation); the shop's own category is the fallback when history has no
// clear answer.

export interface CategoryGuess {
  categoryId: string;
  confidence: number; // share of the votes, 0–1
  basis: 'shop' | 'history';
  words: string[]; // past-memo words the guess rests on
}

const MIN_CONFIDENCE = 0.7;
const MIN_SUPPORT = 2; // past entries behind the guess

// Same 4-letter-prefix rule as description matching ("tineks" ~ "tinex").
const sameWord = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && a.slice(0, 4) === b.slice(0, 4));

export function learnCategories(expenses: readonly Expense[], graph: GraphIndex) {
  const votes = new Map<string, Map<string, number>>(); // word → category → entries
  for (const e of expenses) {
    if (!e.categoryId) continue;
    const shop = e.shopId ? graph.nodes.get(e.shopId)?.label : undefined;
    const words = new Set([...significantWords(e.description ?? ''), ...(shop ? significantWords(shop) : [])]);
    for (const w of words) {
      const byCat = votes.get(w) ?? new Map<string, number>();
      byCat.set(e.categoryId, (byCat.get(e.categoryId) ?? 0) + 1);
      votes.set(w, byCat);
    }
  }
  const vocabulary = [...votes.keys()];

  return function guess(text: string, isKnownCategory: (id: string) => boolean = () => true): CategoryGuess | null {
    if (!merchantKey(text)) return null;
    const hit = graph.resolve(text);
    const fromShop: CategoryGuess | null = hit?.categoryId && isKnownCategory(hit.categoryId)
      ? { categoryId: hit.categoryId, confidence: 1, basis: 'shop', words: [hit.shop.label] }
      : null;

    const tally = new Map<string, number>();
    const support = new Map<string, number>();
    const used = new Map<string, string[]>();
    for (const word of significantWords(text)) {
      const match = votes.has(word) ? word : vocabulary.find((v) => sameWord(v, word));
      if (!match) continue;
      const byCat = votes.get(match)!;
      const total = [...byCat.values()].reduce((s, n) => s + n, 0);
      // A word seen once is a hint; seen five times or more, a habit.
      const weight = Math.min(total, 5) / 5 / byCat.size;
      for (const [cat, n] of byCat) {
        if (!isKnownCategory(cat)) continue;
        tally.set(cat, (tally.get(cat) ?? 0) + weight * (n / total) * byCat.size);
        support.set(cat, (support.get(cat) ?? 0) + n);
        used.set(cat, [...(used.get(cat) ?? []), match]);
      }
    }
    const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]);
    if (ranked.length === 0) return fromShop;
    const sum = ranked.reduce((s, [, v]) => s + v, 0);
    const [categoryId, best] = ranked[0];
    const confidence = best / sum;
    if (confidence < MIN_CONFIDENCE || (support.get(categoryId) ?? 0) < MIN_SUPPORT) return fromShop;
    return { categoryId, confidence, basis: 'history', words: [...new Set(used.get(categoryId))] };
  };
}
