import type { Expense } from '@/db/types';
import type { GraphIndex } from './graph';

/**
 * What an entry is:
 * - spending: counted against the budget;
 * - saved: filed under a savings category (money put aside on purpose);
 * - invested: paid to a shop marked "not spending" in Shops & rules (a broker,
 *   a savings account). The expense's linked shop decides; without one, the
 *   shop its memo names does.
 * Only spending is in the budget's totals; the others are shown on their own lines.
 */
export type EntryKind = 'spending' | 'saved' | 'invested';

type Classifiable = Pick<Expense, 'shopId' | 'description'> & { categoryId?: string };

const NO_SAVINGS: ReadonlySet<string> = new Set();

export function entryKind(expense: Classifiable, graph: GraphIndex, savingsCategories: ReadonlySet<string> = NO_SAVINGS): EntryKind {
  if (expense.categoryId && savingsCategories.has(expense.categoryId)) return 'saved';
  if (expense.shopId) {
    const shop = graph.nodes.get(expense.shopId);
    if (shop) return shop.notSpending ? 'invested' : 'spending';
  }
  return graph.resolve(expense.description)?.notSpending ? 'invested' : 'spending';
}

export function isSpending(expense: Classifiable, graph: GraphIndex, savingsCategories?: ReadonlySet<string>): boolean {
  return entryKind(expense, graph, savingsCategories) === 'spending';
}

/** Entries split by kind, keeping their order. */
export function splitSpending<T extends Classifiable>(expenses: readonly T[], graph: GraphIndex, savingsCategories?: ReadonlySet<string>) {
  const groups: Record<EntryKind, T[]> = { spending: [], saved: [], invested: [] };
  for (const e of expenses) groups[entryKind(e, graph, savingsCategories)].push(e);
  return { spending: groups.spending, saved: groups.saved, notSpending: groups.invested };
}
