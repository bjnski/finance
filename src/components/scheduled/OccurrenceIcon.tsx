import type { ScheduledItem } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { color, tint } from '@/theme';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';

// Expenses show their category; income shows whose account it comes into.
export function OccurrenceIcon({ item }: { item: ScheduledItem }) {
  const { categoryName, accounts } = useHouseholdData();
  if (item.kind === 'expense') return <CategoryIcon name={categoryName(item.categoryId ?? '')} />;
  const account = accounts.find((a) => a.id === item.accountId);
  if (account) return <Avatar name={account.name} />;
  const c = color('success');
  return (
    <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full" style={{ color: c, backgroundColor: tint(c, 16) }}>
      <Icon name="banknote" className="size-5" />
    </span>
  );
}
