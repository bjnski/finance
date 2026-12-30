import type { Expense } from '@/db/types';
import { ForeignNote } from '@/components/entries/ForeignNote';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatNumber, firstName } from '@/utils/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { KIND_NOTE } from './kindNote';

// One entry in a list: category icon, what it was, and the amount. Opens its details.
export function EntryRow({ entry, detail, showCategory = true, onOpen }: {
  entry: Expense;
  detail?: string; // the second line; defaults to the category and who added it
  showCategory?: boolean; // off in a list that is all one category
  onOpen: (entry: Expense) => void;
}) {
  const { categoryName, kindOf } = useHouseholdData();
  const kind = kindOf(entry);
  const counted = kind === 'spending';
  const category = categoryName(entry.categoryId);
  const second = detail ?? [
    KIND_NOTE[kind] ?? (showCategory && entry.description ? category : null),
    firstName(entry.createdByName) ? `by ${firstName(entry.createdByName)}` : null,
  ].filter(Boolean).join(', ');

  return (
    <button
      type="button" onClick={() => onOpen(entry)}
      className="flex w-full items-center gap-3 rounded-control px-2 py-2.5 text-left transition-colors hover:bg-raised"
    >
      <CategoryIcon name={category} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-fg">{entry.description || category}</span>
        {second && <span className="block truncate text-xs text-fg-muted">{second}</span>}
      </span>
      <span className={`fig whitespace-nowrap text-right font-semibold ${counted ? 'text-fg' : 'text-fg-muted'}`}>
        −{formatNumber(entry.amount)}
        <ForeignNote original={entry.original} />
      </span>
    </button>
  );
}
