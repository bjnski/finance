import type { Account, Budget, Category, Expense, KgEdge, KgNode, MemberProfile, SavingsAccount } from '@/db/types';
import { DEFAULT_HOUSEHOLD_NAME } from '@/config/household';
import { buildGraphIndex } from '@/utils/graph';
import { groupBy } from '@/utils/aggregate';
import { entryKind, splitSpending } from '@/utils/spending';
import { UNCATEGORISED } from '@/utils/format';
import { categoryLimit, spendableOf } from '@/utils/budget';
import { styleWithChoice } from '@/theme/categoryStyle';
import { DEFAULT_INCOME_CATEGORIES, DEFAULT_INCOME_CATEGORY, FALLBACK_INCOME_CATEGORY, isGivenCategoryName } from '@/config/categories';
import { t } from '@/i18n/t';
import type { HouseholdData, MonthExpenses } from './householdDataContext';

const EMPTY: MonthExpenses = { all: [], spending: [], saved: [], notSpending: [] };

/** A category as shown: a name the app gave in the app's language, keeping the saved one beside it. */
function shown(c: Category): Category {
  if (!isGivenCategoryName(c.name)) return c;
  const name = t(c.name);
  return name === c.name ? c : { ...c, name, storedName: c.name };
}
const savedName = (c: Category) => c.storedName ?? c.name;

// Builds the shared context value from the raw snapshots. `undefined` means
// that snapshot hasn't arrived yet.
export function makeHouseholdData(raw: {
  categories?: Category[];
  accounts?: Account[];
  savingsAccounts?: SavingsAccount[];
  nodes?: KgNode[];
  edges?: KgEdge[];
  budgets?: Budget[];
  profiles?: MemberProfile[];
  householdName?: string;
  /** The selected month's window: what `expenses` holds. */
  months?: string[];
  /** Every entry, whatever the month. */
  expenses?: Expense[];
  expensesLoading: boolean;
}): HouseholdData {
  // Income categories are kept apart, so nothing that works with spending sees them.
  const all = (raw.categories ?? []).map(shown);
  const categories = all.filter((c) => c.kind !== 'income');
  const storedIncome = all.filter((c) => c.kind === 'income');
  const incomeCategories: Category[] = storedIncome.length
    ? storedIncome
    : DEFAULT_INCOME_CATEGORIES.map((c) => shown({ ...c, isDefault: true, kind: 'income' as const }));
  const incomeById = new Map(incomeCategories.map((c) => [c.id!, c]));
  const incomeCategoryOf = (id: string | undefined) => {
    const wanted = id ?? DEFAULT_INCOME_CATEGORY;
    return incomeById.has(wanted) ? wanted : FALLBACK_INCOME_CATEGORY;
  };
  const categoryById = new Map(categories.map((c) => [c.id!, c]));
  // Looks are found by name, as that's what every icon is drawn from: the
  // saved name, so a look stays the same in every language. A name on both
  // sides ("Other") takes the expense category's look.
  const chosenLook = new Map(
    [...incomeCategories, ...categories]
      .filter((c) => c.icon !== undefined || c.colorSlot !== undefined)
      .map((c) => [savedName(c).toLowerCase(), { icon: c.icon, colorSlot: c.colorSlot }]),
  );
  const savedNameOf = new Map([...incomeCategories, ...categories].filter((c) => c.storedName).map((c) => [c.name, c.storedName!]));
  const other = t('Other');
  const savingsCategories = new Set(categories.filter((c) => c.kind === 'savings').map((c) => c.id!));
  const graph = buildGraphIndex(raw.nodes ?? [], raw.edges ?? []);
  const budgets: Record<string, Budget> = {};
  for (const b of raw.budgets ?? []) budgets[b.id] = b;

  const byMonthRaw = groupBy(raw.expenses ?? [], (e) => e.month);
  // Split into spending, saved and invested when first asked for.
  const byMonth = new Map<string, MonthExpenses>();
  const forMonth = (m: string): MonthExpenses => {
    let split = byMonth.get(m);
    if (!split) {
      const all = byMonthRaw.get(m);
      if (!all) return EMPTY;
      split = { all, ...splitSpending(all, graph, savingsCategories) };
      byMonth.set(m, split);
    }
    return split;
  };
  const months = raw.months ?? [];
  const inWindow = new Set(months);
  const expenses = (raw.expenses ?? []).filter((e) => inWindow.has(e.month));

  const spendableIn = (m: string) => (budgets[m] ? spendableOf(budgets[m]) : undefined);

  return {
    categories,
    categoriesLoading: raw.categories === undefined,
    categoryById,
    categoryName: (id) => categoryById.get(id)?.name ?? t(UNCATEGORISED),
    incomeCategories,
    incomeCategoriesSaved: storedIncome.length > 0,
    incomeCategoryOf,
    incomeCategoryName: (id) => incomeById.get(incomeCategoryOf(id))?.name ?? other,
    extraName: (x) => x.note.trim() || (incomeById.get(incomeCategoryOf(x.categoryId))?.name ?? other),
    incomeNote: (x) => {
      const note = x.note.trim();
      const category = incomeById.get(incomeCategoryOf(x.categoryId));
      return note && category && note !== category.name && note !== category.storedName ? note : undefined;
    },
    categoryStyleOf: (name) => {
      const saved = savedNameOf.get(name) ?? name;
      return styleWithChoice(saved, chosenLook.get(saved.toLowerCase()));
    },
    savingsCategories,
    kindOf: (e) => entryKind(e, graph, savingsCategories),
    accounts: raw.accounts ?? [],
    savingsAccounts: raw.savingsAccounts ?? [],
    profiles: raw.profiles ?? [],
    householdName: raw.householdName?.trim() || t(DEFAULT_HOUSEHOLD_NAME),
    accountsLoading: raw.accounts === undefined,
    graph,
    graphLoading: raw.nodes === undefined || raw.edges === undefined,
    budgets,
    months,
    expensesLoading: raw.expensesLoading,
    expenses,
    allExpenses: raw.expenses ?? [],
    forMonth,
    spendableIn,
    limitFor: (id, m) => {
      const c = categoryById.get(id);
      return c ? categoryLimit(c, spendableIn(m)) : undefined;
    },
  };
}
