import type { CategoryStyle } from '@/theme/categoryStyle';
import { createContext, useContext } from 'react';
import type { Account, Budget, Category, Expense, ExtraIncome, MemberProfile, SavingsAccount } from '@/db/types';
import type { EntryKind } from '@/utils/spending';
import type { GraphIndex } from '@/utils/graph';

// Months of history kept live: enough for this month, last month, the 6-month
// charts and the averages behind the analysis (13 complete months), plus the
// month after for duplicates across a month boundary. Firestore's `in` takes
// up to 30 values.
export const HISTORY_MONTHS = 13;

export interface MonthExpenses {
  all: Expense[]; // everything recorded in the month
  spending: Expense[]; // what counts against the budget
  saved: Expense[]; // filed under a savings category
  notSpending: Expense[]; // paid to "not spending" shops (investments)
}

export interface HouseholdData {
  categories: Category[];
  categoriesLoading: boolean;
  categoryById: Map<string, Category>;
  categoryName: (id: string) => string;
  /** Where money in comes from: the household's own, or the defaults until it has edited them. */
  incomeCategories: Category[];
  /** Whether the household has its own income categories yet (else the defaults are shown). */
  incomeCategoriesSaved: boolean;
  /** An income category's id, or the fallback's when it was deleted (or never existed). */
  incomeCategoryOf: (id: string | undefined) => string;
  incomeCategoryName: (id: string | undefined) => string;
  /** What an income is called: its note, or its category when it has none. */
  extraName: (extra: Pick<ExtraIncome, 'note' | 'categoryId'>) => string;
  /** An income's note when it says more than its category (older income has the category's name as its note). */
  incomeNote: (extra: Pick<ExtraIncome, 'note' | 'categoryId'>) => string | undefined;
  /** A category's icon and colour, by its name: as picked in Categories, else from the name. */
  categoryStyleOf: (name: string) => CategoryStyle;
  /** Ids of the categories that hold money put aside. */
  savingsCategories: ReadonlySet<string>;
  /** Whether an entry is spending, saved or invested. */
  kindOf: (entry: Expense) => EntryKind;
  /** The household members' accounts, in the order they were added. */
  accounts: Account[];
  /** Where savings are kept, in the order they were added. */
  savingsAccounts: SavingsAccount[];
  accountsLoading: boolean;
  /** How each member is named, by UID (written by each member as they open the app). */
  profiles: MemberProfile[];
  /** The household's name, or the default until one is set. */
  householdName: string;
  graph: GraphIndex;
  graphLoading: boolean;
  budgets: Record<string, Budget>;
  /** Months whose expenses are loaded, oldest first. */
  months: string[];
  /** True until the expenses of the selected month's window have arrived. */
  expensesLoading: boolean;
  /** Every loaded expense. */
  expenses: Expense[];
  forMonth: (month: string) => MonthExpenses;
  /** What there is to spend in a month, from its budget; undefined if it has none. */
  spendableIn: (month: string) => number | undefined;
  /** A category's limit in denars for a month (percent limits follow that month's budget). */
  limitFor: (categoryId: string, month: string) => number | undefined;
}

export const Ctx = createContext<HouseholdData | null>(null);

export function useHouseholdData(): HouseholdData {
  const value = useContext(Ctx);
  if (!value) throw new Error('useHouseholdData must be used inside HouseholdDataProvider');
  return value;
}
