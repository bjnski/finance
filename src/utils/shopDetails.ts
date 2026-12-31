import type { Expense, KgNode } from '@/db/types';
import type { GraphIndex } from './graph';
import { sumAmounts } from './aggregate';

// Figures for one shop's page: which of its branches, which categories and
// whose money, and a few facts about the visits.

/** The shop an entry was bought at: the one it's linked to, else the one its memo names. */
export function shopOf(e: Pick<Expense, 'shopId' | 'description'>, graph: GraphIndex): KgNode | undefined {
  const linked = e.shopId ? graph.nodes.get(e.shopId) : undefined;
  return linked ?? graph.resolve(e.description)?.shop;
}

/** What an entry counts under in shop figures: a branch's chain, or the shop itself; null for none. */
export function shopGroupOf(e: Pick<Expense, 'shopId' | 'description'>, graph: GraphIndex): { key: string; label: string; shop: KgNode } | null {
  const shop = shopOf(e, graph);
  if (!shop) return null;
  const chain = graph.chainOf(shop.id);
  return { key: chain?.id ?? shop.id, label: chain?.label ?? shop.label, shop };
}

export interface Share {
  key: string;
  amount: number;
  count: number;
  /** Of the whole, 0–1. */
  share: number;
}

/** Amounts grouped by `keyOf`, largest first, each with its share of the whole. */
export function breakdown<T extends { amount: number }>(items: readonly T[], keyOf: (item: T) => string): Share[] {
  const total = sumAmounts(items);
  const groups = new Map<string, Share>();
  for (const item of items) {
    const key = keyOf(item);
    const g = groups.get(key) ?? { key, amount: 0, count: 0, share: 0 };
    g.amount += item.amount;
    g.count++;
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, share: total > 0 ? g.amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount || a.key.localeCompare(b.key));
}

export interface VisitFacts {
  visits: number;
  average: number;
  largest?: Expense;
  /** The weekday most visits fall on, 0 = Sunday; null with too few visits to say. */
  usualWeekday: number | null;
  first?: string;
  last?: string;
}

const MIN_VISITS_FOR_WEEKDAY = 4;

export function visitFacts(entries: readonly Expense[]): VisitFacts {
  if (entries.length === 0) return { visits: 0, average: 0, usualWeekday: null };
  const byDay = new Array<number>(7).fill(0);
  for (const e of entries) {
    const [y, m, d] = e.date.split('-').map(Number);
    byDay[new Date(y, m - 1, d).getDay()]++;
  }
  const most = Math.max(...byDay);
  // A weekday counts as usual only when it clearly leads.
  const usual = entries.length >= MIN_VISITS_FOR_WEEKDAY && byDay.filter((n) => n === most).length === 1 ? byDay.indexOf(most) : null;
  const dates = entries.map((e) => e.date).sort();
  return {
    visits: entries.length,
    average: Math.round(sumAmounts(entries) / entries.length),
    largest: entries.reduce((a, b) => (b.amount > a.amount ? b : a)),
    usualWeekday: usual,
    first: dates[0],
    last: dates[dates.length - 1],
  };
}
