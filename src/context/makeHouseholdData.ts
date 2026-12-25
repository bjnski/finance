import type { Budget, Category, Expense, KgEdge, KgNode } from '@/db/types';
import { buildGraphIndex } from '@/utils/graph';
import { groupBy } from '@/utils/aggregate';
import { splitSpending } from '@/utils/spending';
import { UNCATEGORISED } from '@/utils/format';
import type { HouseholdData, MonthExpenses } from './householdDataContext';

const EMPTY: MonthExpenses = { all: [], spending: [], notSpending: [] };

// Builds the shared context value from the raw snapshots. `undefined` means
// that snapshot hasn't arrived yet.
export function makeHouseholdData(raw: {
  categories?: Category[];
  nodes?: KgNode[];
  edges?: KgEdge[];
  budgets?: Budget[];
  months?: string[];
  expenses?: Expense[];
  expensesLoading: boolean;
}): HouseholdData {
  const categories = raw.categories ?? [];
  const categoryById = new Map(categories.map((c) => [c.id!, c]));
  const graph = buildGraphIndex(raw.nodes ?? [], raw.edges ?? []);
  const budgets: Record<string, Budget> = {};
  for (const b of raw.budgets ?? []) budgets[b.id] = b;

  const expenses = raw.expenses ?? [];
  const byMonth = new Map<string, MonthExpenses>();
  for (const [m, all] of groupBy(expenses, (e) => e.month)) {
    byMonth.set(m, { all, ...splitSpending(all, graph) });
  }

  return {
    categories,
    categoriesLoading: raw.categories === undefined,
    categoryById,
    categoryName: (id) => categoryById.get(id)?.name ?? UNCATEGORISED,
    graph,
    graphLoading: raw.nodes === undefined || raw.edges === undefined,
    budgets,
    months: raw.months ?? [],
    expensesLoading: raw.expensesLoading,
    expenses,
    forMonth: (m) => byMonth.get(m) ?? EMPTY,
  };
}
