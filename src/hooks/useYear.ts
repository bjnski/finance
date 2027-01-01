import { useMemo } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { useExpensesInRange } from '@/hooks/useExpensesInRange';
import { splitSpending } from '@/utils/spending';
import { totalIncome } from '@/utils/budget';
import { monthsOfYear, yearSummary, type YearSummary } from '@/utils/year';

/** A whole year's figures, loaded for the year asked for. */
export function useYear(year: number): { summary: YearSummary; loading: boolean } {
  const { budgets, graph, savingsCategories } = useHouseholdData();
  const months = useMemo(() => monthsOfYear(year), [year]);
  const { expenses, loading } = useExpensesInRange(months);
  const summary = useMemo(
    () => yearSummary(year, expenses, (list) => splitSpending(list, graph, savingsCategories), (m) => (budgets[m] ? totalIncome(budgets[m]) : 0)),
    [year, expenses, graph, savingsCategories, budgets],
  );
  return { summary, loading };
}
