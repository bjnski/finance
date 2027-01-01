import { useMemo } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { usualPace, type UsualPace } from '@/utils/analysis';

/**
 * How spending usually goes through a month, from the household's earlier
 * whole months: all spending, or one category's.
 */
export function useUsualPace(month: string, categoryId?: string): UsualPace | null {
  const { forMonth, months } = useHouseholdData();
  return useMemo(() => {
    const spendingIn = (m: string) => {
      const spending = forMonth(m).spending;
      return categoryId ? spending.filter((e) => e.categoryId === categoryId) : spending;
    };
    // Whether a month is whole goes by every entry, not just this category's.
    return usualPace(month, spendingIn, months ?? [], 6, (m) => forMonth(m).all);
  }, [forMonth, months, month, categoryId]);
}
