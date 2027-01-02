import { useMemo } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import type { Expense } from '@/db/types';

// Every expense whose `month` is in the given list, from this device's copy
// (no reads, however many months).
export function useExpensesInRange(months: string[]): { expenses: Expense[]; loading: boolean } {
  const { forMonth, expensesLoading } = useHouseholdData();
  const key = months.join(',');
  const expenses = useMemo(() => (key ? key.split(',') : []).flatMap((m) => forMonth(m).all), [forMonth, key]);
  return { expenses, loading: expensesLoading };
}
