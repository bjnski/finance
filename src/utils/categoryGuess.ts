import type { Expense } from '@/db/types';
import type { GraphIndex } from './graph';
import { merchantKey, significantWords } from './merchant';
import { t } from '@/i18n/t';

// Suggests a category from how the household filed its own entries.
//
// The words of the memo (or bank text) say which categories are possible:
// every word of past memos votes for the categories it was filed under. The
// context then picks between those: who is entering, how big the amount is,
// and, when it is known, whether it was paid in working hours. So "Kafe" can
// lean to Work for one person at lunchtime and to Dining Out for the other in
// the evening. Context never adds a category the words haven't seen; a place
// with one clear habit keeps it.
//
// History comes before a shop's own category because the household files by
// purpose (lunch at Vega under Work, fuel on a trip under Vacation); the
// shop's category is used only when the words have no history at all.

export interface GuessContext {
  who?: string | null; // uid of whoever paid / is entering
  amount?: number;
  paidAt?: Date | null; // when it was paid, if known (not just the day)
}

export interface CategoryGuess {
  categoryId: string;
  confidence: number; // 0–1
  basis: 'shop' | 'history';
  words: string[]; // past-memo words the guess rests on
  reasons: string[]; // context that tipped it, e.g. "small amount"
}

export interface Suggestion {
  pick: CategoryGuess | null; // sure enough to fill in
  likely: string[]; // the categories the words point to, most likely first
}

// Weekday working hours, as the household set them.
export const WORK_HOURS = { from: 8 * 60, to: 16 * 60 + 30 };

const MIN_CONFIDENCE = 0.75;
const MIN_SUPPORT = 2; // past entries behind the guess

// Same 4-letter-prefix rule as description matching ("tineks" ~ "tinex").
const sameWord = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && a.slice(0, 4) === b.slice(0, 4));

export const amountBand = (a: number) => (a < 300 ? 'small' : a < 600 ? 'mid' : 'large');

export function inWorkHours(d: Date): boolean {
  const day = d.getDay();
  const min = d.getHours() * 60 + d.getMinutes();
  return day >= 1 && day <= 5 && min >= WORK_HOURS.from && min < WORK_HOURS.to;
}

// When an entry was typed, if that was on the day it's dated: the closest
// thing to a payment time a hand entry has. Entries typed later say nothing.
export function entryTime(e: Pick<Expense, 'createdAt' | 'date'>): Date | null {
  const c = e.createdAt as { toDate?: () => Date; seconds?: number } | null | undefined;
  const d = c?.toDate ? c.toDate() : typeof c?.seconds === 'number' ? new Date(c.seconds * 1000) : null;
  if (!d) return null;
  const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return local === e.date ? d : null;
}

type Feature = 'who' | 'amount' | 'time';
const FEATURE_VALUES: Record<Feature, number> = { who: 3, amount: 3, time: 2 };

function contextOf(ctx: GuessContext): [Feature, string][] {
  const out: [Feature, string][] = [];
  if (ctx.who) out.push(['who', ctx.who]);
  if (ctx.amount && ctx.amount > 0) out.push(['amount', amountBand(ctx.amount)]);
  if (ctx.paidAt) out.push(['time', inWorkHours(ctx.paidAt) ? 'work' : 'off']);
  return out;
}

export function learnCategories(expenses: readonly Expense[], graph: GraphIndex) {
  const votes = new Map<string, Map<string, number>>(); // word → category → entries
  const perCategory = new Map<string, number>(); // category → entries
  const seen = new Map<string, number>(); // `${category}|${feature}|${value}` → entries
  const counted = new Map<string, number>(); // `${category}|${feature}` → entries with that feature known
  const names = new Map<string, string>(); // uid → first name

  const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

  for (const e of expenses) {
    if (!e.categoryId) continue;
    const cat = e.categoryId;
    bump(perCategory, cat);
    const shop = e.shopId ? graph.nodes.get(e.shopId)?.label : undefined;
    const words = new Set([...significantWords(e.description ?? ''), ...(shop ? significantWords(shop) : [])]);
    for (const w of words) {
      const byCat = votes.get(w) ?? new Map<string, number>();
      byCat.set(cat, (byCat.get(cat) ?? 0) + 1);
      votes.set(w, byCat);
    }
    if (e.createdBy && e.createdByName) names.set(e.createdBy, e.createdByName.split(' ')[0]);
    for (const [f, v] of contextOf({ who: e.createdBy, amount: e.amount, paidAt: entryTime(e) })) {
      bump(seen, `${cat}|${f}|${v}`);
      bump(counted, `${cat}|${f}`);
    }
  }
  const vocabulary = [...votes.keys()];

  // P(context value | category), smoothed so one odd entry can't decide.
  const likelihood = (cat: string, f: Feature, v: string) =>
    ((seen.get(`${cat}|${f}|${v}`) ?? 0) + 1) / ((counted.get(`${cat}|${f}`) ?? 0) + FEATURE_VALUES[f]);

  function reasonFor(f: Feature, v: string): string {
    if (f === 'who') return t('usual for {name}', { name: names.get(v) ?? t('whoever is entering') });
    if (f === 'amount') return v === 'small' ? t('small amount') : v === 'large' ? t('larger amount') : t('usual amount');
    return v === 'work' ? t('weekday working hours') : t('outside working hours');
  }

  function suggest(text: string, ctx: GuessContext = {}, isKnownCategory: (id: string) => boolean = () => true): Suggestion {
    if (!merchantKey(text)) return { pick: null, likely: [] };
    const hit = graph.resolve(text);
    const fromShop: CategoryGuess | null = hit?.categoryId && isKnownCategory(hit.categoryId)
      ? { categoryId: hit.categoryId, confidence: 1, basis: 'shop', words: [hit.shop.label], reasons: [] }
      : null;

    // What the words say: each category's share of the votes.
    const tally = new Map<string, number>();
    const support = new Map<string, number>();
    const used = new Map<string, string[]>();
    for (const word of significantWords(text)) {
      const match = votes.has(word) ? word : vocabulary.find((v) => sameWord(v, word));
      if (!match) continue;
      const byCat = votes.get(match)!;
      const total = [...byCat.values()].reduce((s, n) => s + n, 0);
      // A word seen once is a hint; seen five times or more, a habit.
      const weight = Math.min(total, 5) / 5;
      for (const [cat, n] of byCat) {
        if (!isKnownCategory(cat)) continue;
        tally.set(cat, (tally.get(cat) ?? 0) + weight * (n / total));
        support.set(cat, (support.get(cat) ?? 0) + n);
        used.set(cat, [...(used.get(cat) ?? []), match]);
      }
    }
    if (tally.size === 0) return { pick: fromShop, likely: fromShop ? [fromShop.categoryId] : [] };

    // The context re-weighs the categories the words allow.
    const features = contextOf(ctx);
    const score = new Map<string, number>();
    for (const [cat, t] of tally) {
      score.set(cat, features.reduce((s, [f, v]) => s * likelihood(cat, f, v), t));
    }
    const sum = [...score.values()].reduce((s, v) => s + v, 0);
    const ranked = [...score.entries()].sort((a, b) => b[1] - a[1]);
    const likely = ranked.map(([c]) => c);
    const [categoryId, best] = ranked[0];
    const confidence = best / sum;

    if (confidence < MIN_CONFIDENCE || (support.get(categoryId) ?? 0) < MIN_SUPPORT) {
      // Split between categories: ask. With a thin history, the shop's own
      // category is still a fair default.
      const split = ranked.length > 1 && (support.get(ranked[1][0]) ?? 0) >= 1;
      return { pick: split ? null : fromShop, likely };
    }

    // Which bits of context pulled towards the winner (against the runner-up).
    const reasons: string[] = [];
    const rival = ranked[1]?.[0];
    if (rival) {
      for (const [f, v] of features) {
        if (likelihood(categoryId, f, v) / likelihood(rival, f, v) >= 1.5) reasons.push(reasonFor(f, v));
      }
    }
    return {
      pick: { categoryId, confidence, basis: 'history', words: [...new Set(used.get(categoryId))], reasons },
      likely,
    };
  }

  // How much better the context fits category `a` than `b` (above 1: better).
  // Used to tell a deliberate one-off (a work lunch at a restaurant) from a slip.
  function contextFit(a: string, b: string, ctx: GuessContext): number {
    return contextOf(ctx).reduce((r, [f, v]) => r * (likelihood(a, f, v) / likelihood(b, f, v)), 1);
  }

  return {
    suggest,
    contextFit,
    guess: (text: string, ctx?: GuessContext, isKnownCategory?: (id: string) => boolean) => suggest(text, ctx, isKnownCategory).pick,
  };
}

export type CategoryLearner = ReturnType<typeof learnCategories>;
