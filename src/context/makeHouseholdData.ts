import type { Account, Budget, Category, Expense, KgEdge, KgNode, MemberProfile } from '@/db/types';
import { DEFAULT_HOUSEHOLD_NAME } from '@/config/household';
import { buildGraphIndex } from '@/utils/graph';
import { groupBy } from '@/utils/aggregate';
import { entryKind, splitSpending } from '@/utils/spending';
import { UNCATEGORISED } from '@/utils/format';
import { categoryLimit, spendableOf } from '@/utils/budget';
import { styleWithChoice } from '@/theme/categoryStyle';
import { DEFAULT_INCOME_CATEGORIES, DEFAULT_INCOME_CATEGORY, FALLBACK_INCOME_CATEGORY } from '@/config/categories';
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
  // Income categories are kept apart, so nothing that works with spending sees them.
  const all = raw.categories ?? [];
  const categories = all.filter((c) => c.kind !== 'income');
  const storedIncome = all.filter((c) => c.kind === 'income');
  const incomeCategories: Category[] = storedIncome.length
    ? storedIncome
    : DEFAULT_INCOME_CATEGORIES.map((c) => ({ ...c, isDefault: true, kind: 'income' as const }));
  const incomeById = new Map(incomeCategories.map((c) => [c.id!, c]));
  const incomeCategoryOf = (id: string | undefined) => {
    const wanted = id ?? DEFAULT_INCOME_CATEGORY;
    return incomeById.has(wanted) ? wanted : FALLBACK_INCOME_CATEGORY;
  };
  const categoryById = new Map(categories.map((c) => [c.id!, c]));
  // Looks are found by name, as that's what every icon is drawn from. A name
  // on both sides ("Other") takes the expense category's look.
  const chosenLook = new Map(
    [...incomeCategories, ...categories]
      .filter((c) => c.icon !== undefined || c.colorSlot !== undefined)
      .map((c) => [c.name.toLowerCase(), { icon: c.icon, colorSlot: c.colorSlot }]),
  );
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
    incomeCategories,
    incomeCategoriesSaved: storedIncome.length > 0,
    incomeCategoryOf,
    incomeCategoryName: (id) => incomeById.get(incomeCategoryOf(id))?.name ?? 'Other',
    extraName: (x) => x.note.trim() || (incomeById.get(incomeCategoryOf(x.categoryId))?.name ?? 'Other'),
    categoryStyleOf: (name) => styleWithChoice(name, chosenLook.get(name.toLowerCase())),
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
