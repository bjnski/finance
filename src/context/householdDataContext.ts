import { createContext, useContext } from 'react';
import type { Budget, Category, Expense } from '@/db/types';
import type { GraphIndex } from '@/utils/graph';

// Months of history kept live: enough for this month, last month, the 6-month
// charts and the averages behind the analysis (13 complete months), plus the
// month after for duplicates across a month boundary. Firestore's `in` takes
// up to 30 values.
export const HISTORY_MONTHS = 13;

export interface MonthExpenses {
  all: Expense[]; // everything recorded in the month
  spending: Expense[]; // without "not spending" shops (investments, savings)
  notSpending: Expense[];
}

export interface HouseholdData {
  categories: Category[];
  categoriesLoading: boolean;
  categoryById: Map<string, Category>;
  categoryName: (id: string) => string;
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
}

export const Ctx = createContext<HouseholdData | null>(null);

export function useHouseholdData(): HouseholdData {
  const value = useContext(Ctx);
  if (!value) throw new Error('useHouseholdData must be used inside HouseholdDataProvider');
  return value;
}
