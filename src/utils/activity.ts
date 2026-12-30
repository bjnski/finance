import type { Budget, Expense, ExtraIncome, Transfer } from '@/db/types';

// Everything that happened in a month, as one list: entries (spending and
// savings), income added on top of pay, and transfers between accounts.
// Monthly pay isn't listed: it's set up with the month, not added.

export type Activity =
  | { kind: 'entry'; key: string; date: string; entry: Expense }
  | { kind: 'income'; key: string; date: string; extra: ExtraIncome }
  | { kind: 'transfer'; key: string; date: string; transfer: Transfer };

/**
 * The month's activity, newest first. On the same day, entries keep their
 * own order (`stamp`, when added) ahead of income and transfers, which carry
 * no time. Income from before dates were kept counts as the 1st.
 */
export function monthActivity(
  month: string,
  entries: readonly Expense[],
  budget: Pick<Budget, 'extras' | 'transfers'> | null | undefined,
  stamp: (e: Expense) => number,
): Activity[] {
  const first = `${month}-01`;
  const items: (Activity & { order: number })[] = [
    ...entries.map((entry) => ({ kind: 'entry' as const, key: `e-${entry.id}`, date: entry.date, entry, order: stamp(entry) })),
    ...(budget?.extras ?? []).map((extra) => ({ kind: 'income' as const, key: `i-${extra.id}`, date: extra.date ?? first, extra, order: 0 })),
    ...(budget?.transfers ?? []).map((transfer) => ({ kind: 'transfer' as const, key: `t-${transfer.id}`, date: transfer.date, transfer, order: 0 })),
  ];
  return items
    .sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order)
    .map(({ order: _order, ...item }) => item as Activity);
}
