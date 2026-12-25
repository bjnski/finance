import type { Expense } from '@/db/types';
import type { GraphIndex } from './graph';

// Money paid to a shop marked "not spending" in Shops & rules (a broker, a
// savings account) leaves the account but isn't spending: it's left out of
// every total and shown on its own line instead. The expense's linked shop
// decides; without one, the shop its memo names does.
export function isSpending(expense: Pick<Expense, 'shopId' | 'description'>, graph: GraphIndex): boolean {
  if (expense.shopId) {
    const shop = graph.nodes.get(expense.shopId);
    if (shop) return !shop.notSpending;
  }
  return !graph.resolve(expense.description)?.notSpending;
}

export function splitSpending<T extends Pick<Expense, 'shopId' | 'description'>>(expenses: readonly T[], graph: GraphIndex) {
  const spending: T[] = [];
  const notSpending: T[] = [];
  for (const e of expenses) (isSpending(e, graph) ? spending : notSpending).push(e);
  return { spending, notSpending };
}
