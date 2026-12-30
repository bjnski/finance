import type { ScheduledItem } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { color } from '@/theme';
import { categoryStyle } from '@/theme/categoryStyle';

/** The colour that marks an item on the calendar. */
export function useItemColor() {
  const { categoryName } = useHouseholdData();
  return (item: ScheduledItem) =>
    item.kind === 'income' ? color('success') : categoryStyle(categoryName(item.categoryId ?? '')).color;
}
