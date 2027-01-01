import type { Expense } from '@/db/types';
import { SignedAmount } from './SignedAmount';
import { useHouseholdData } from '@/context/householdDataContext';
import { firstName } from '@/utils/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { KIND_NOTE } from './kindNote';
import { t } from '@/i18n/t';

// One entry in a list: category icon, what it was, and the amount. Opens its details.
export function EntryRow({ entry, title, detail, showCategory = true, onOpen }: {
  entry: Expense;
  title?: string; // the first line; defaults to the description, or the category without one
  detail?: string; // the second line; defaults to the category and who added it
  showCategory?: boolean; // off in a list that is all one category
  onOpen: (entry: Expense) => void;
}) {
  const { categoryName, kindOf } = useHouseholdData();
  const kind = kindOf(entry);
  const category = categoryName(entry.categoryId);
  const second = detail ?? [
    (KIND_NOTE[kind] ? t(KIND_NOTE[kind]) : null) ?? (showCategory && entry.description ? category : null),
    firstName(entry.createdByName) ? t('by {name}', { name: firstName(entry.createdByName)! }) : null,
  ].filter(Boolean).join(', ');

  return (
    <button
      type="button" onClick={() => onOpen(entry)}
      className="flex w-full items-center gap-3 rounded-control px-2 py-2 text-left transition-colors hover:bg-raised"
    >
      <CategoryIcon name={category} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-fg">{title ?? (entry.description || category)}</span>
        {second && <span className="block truncate text-xs text-fg-muted">{second}</span>}
      </span>
      <SignedAmount kind={kind} amount={entry.amount} original={entry.original} />
    </button>
  );
}
