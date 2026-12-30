import type { Account, Budget, Category, Expense, KgEdge, KgNode, MemberProfile } from '@/db/types';
import { DEFAULT_HOUSEHOLD_NAME } from '@/db/household';
import { buildGraphIndex } from '@/utils/graph';
import { groupBy } from '@/utils/aggregate';
import { entryKind, splitSpending } from '@/utils/spending';
import { UNCATEGORISED } from '@/utils/format';
import { categoryLimit, spendableOf } from '@/utils/budget';
import type { HouseholdData, MonthExpenses } from './householdDataContext';

const EMPTY: MonthExpenses = { all: [], spending: [], saved: [], notSpending: [] };

// Builds the shared context value from the raw snapshots. `undefined` means
// that snapshot hasn't arrived yet.
export function makeHouseholdData(raw: {
  categories?: Category[];
  accounts?: Account[];
  nodes?: KgNode[];
  edges?: KgEdge[];
  budgets?: Budget[];
  profiles?: MemberProfile[];
  householdName?: string;
  months?: string[];
  expenses?: Expense[];
  expensesLoading: boolean;
}): HouseholdData {
  const categories = raw.categories ?? [];
  const categoryById = new Map(categories.map((c) => [c.id!, c]));
  const savingsCategories = new Set(categories.filter((c) => c.kind === 'savings').map((c) => c.id!));
  const graph = buildGraphIndex(raw.nodes ?? [], raw.edges ?? []);
  const budgets: Record<string, Budget> = {};
  for (const b of raw.budgets ?? []) budgets[b.id] = b;

  const expenses = raw.expenses ?? [];
  const byMonth = new Map<string, MonthExpenses>();
  for (const [m, all] of groupBy(expenses, (e) => e.month)) {
    byMonth.set(m, { all, ...splitSpending(all, graph, savingsCategories) });
  }

  const spendableIn = (m: string) => (budgets[m] ? spendableOf(budgets[m]) : undefined);

  return {
    categories,
    categoriesLoading: raw.categories === undefined,
    categoryById,
    categoryName: (id) => categoryById.get(id)?.name ?? UNCATEGORISED,
    savingsCategories,
    kindOf: (e) => entryKind(e, graph, savingsCategories),
    accounts: raw.accounts ?? [],
    profiles: raw.profiles ?? [],
    householdName: raw.householdName?.trim() || DEFAULT_HOUSEHOLD_NAME,
    accountsLoading: raw.accounts === undefined,
    graph,
    graphLoading: raw.nodes === undefined || raw.edges === undefined,
    budgets,
    months: raw.months ?? [],
    expensesLoading: raw.expensesLoading,
    expenses,
    forMonth: (m) => byMonth.get(m) ?? EMPTY,
    spendableIn,
    limitFor: (id, m) => {
      const c = categoryById.get(id);
      return c ? categoryLimit(c, spendableIn(m)) : undefined;
    },
  };
}
