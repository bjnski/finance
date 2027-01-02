import { commitInChunks } from '@/db/batch';
import { useHouseholdData } from '@/context/householdDataContext';
import { patchExpense } from '@/db/expenses';
import type { Expense } from '@/db/types';

// Every expense of every month, from this device's copy. For screens that
// need the whole history (matching past entries to shops).
export function useAllExpenses() {
  const { allExpenses, expensesLoading } = useHouseholdData();

  async function updateMany(updates: { id: string; data: Partial<Pick<Expense, 'shopId' | 'categoryId'>> }[]) {
    await commitInChunks(updates.map(({ id, data }) => (b) => patchExpense(b, id, data)));
  }

  return { expenses: allExpenses, loading: expensesLoading, updateMany };
}
