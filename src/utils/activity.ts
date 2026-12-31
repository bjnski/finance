import type { Budget, Expense, ExtraIncome, Transfer } from '@/db/types';
import type { EntryKind } from './spending';

// Everything that happened in a month, as one list: entries (spending and
// savings), income added on top of pay, and transfers between accounts.
// Monthly pay is set up with the month, not added: it's listed, on the 1st,
// only when asked for.

/** Every row says which month's budget it belongs to, so it can be changed there. */
export type Activity = { key: string; date: string; month: string } & (
  | { kind: 'entry'; entry: Expense }
  | { kind: 'income'; extra: ExtraIncome }
  | { kind: 'transfer'; transfer: Transfer }
  /** One account's pay for the month; no account for pay set as one sum. */
  | { kind: 'pay'; amount: number; accountId?: string }
);

type ActivityBudget = Pick<Budget, 'extras' | 'transfers'> & Partial<Pick<Budget, 'income' | 'incomes'>>;

/** Each account's pay for the month, or the one sum when pay isn't split by account. */
function payOf(budget: ActivityBudget, month: string, first: string) {
  const pays: [string | undefined, number][] = budget.incomes ? Object.entries(budget.incomes) : [[undefined, budget.income ?? 0]];
  return pays
    .filter(([, amount]) => amount > 0)
    .map(([accountId, amount]) => ({ kind: 'pay' as const, key: `p-${accountId ?? 'all'}`, date: first, month, amount, accountId, order: 0 }));
}

/**
 * The month's activity, newest first. On the same day, entries keep their
 * own order (`stamp`, when added) ahead of income and transfers, which carry
 * no time. Income from before dates were kept counts as the 1st.
 */
export function monthActivity(
  month: string,
  entries: readonly Expense[],
  budget: ActivityBudget | null | undefined,
  stamp: (e: Expense) => number,
  { withPay = false }: { withPay?: boolean } = {},
): Activity[] {
  const first = `${month}-01`;
  const items: (Activity & { order: number })[] = [
    ...entries.map((entry) => ({ kind: 'entry' as const, key: `e-${entry.id}`, date: entry.date, month: entry.month, entry, order: stamp(entry) })),
    ...(budget?.extras ?? []).map((extra) => ({ kind: 'income' as const, key: `i-${extra.id}`, date: extra.date ?? first, month, extra, order: 0 })),
    ...(budget?.transfers ?? []).map((transfer) => ({ kind: 'transfer' as const, key: `t-${transfer.id}`, date: transfer.date, month, transfer, order: 0 })),
    ...(withPay && budget ? payOf(budget, month, first) : []),
  ];
  return items
    .sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order)
    .map(({ order: _order, ...item }) => item as Activity);
}

/** What a row adds to its day: money in is plus, spending and savings minus; investments and transfers nothing. */
export function dayEffect(item: Activity, kindOf: (e: Expense) => EntryKind): number {
  switch (item.kind) {
    case 'income': return item.extra.amount;
    case 'pay': return item.amount;
    case 'transfer': return 0;
    case 'entry': return kindOf(item.entry) === 'invested' ? 0 : -item.entry.amount;
  }
}
