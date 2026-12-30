import type { Expense } from '@/db/types';
import { ForeignNote } from '@/components/entries/ForeignNote';
import { useHouseholdData } from '@/context/householdDataContext';
import { firstName, formatNumber, formatShortDate } from '@/utils/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { KIND_NOTE } from '@/components/entries/kindNote';

/** Column widths, shared by the header and every row (wide screens only). */
export const TRANSACTION_COLUMNS = 'lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.5fr)_7rem] lg:gap-4';

// An entry on the Transactions screen: in columns on wide screens (category,
// shop, description, amount), stacked on phones.
export function TransactionRow({ entry, showDate = false, onOpen }: { entry: Expense; showDate?: boolean; onOpen: (e: Expense) => void }) {
  const { categoryName, graph, kindOf, accounts } = useHouseholdData();
  const category = categoryName(entry.categoryId);
  const kind = kindOf(entry);
  const shop = entry.shopId ? graph.nodes.get(entry.shopId)?.label : graph.resolve(entry.description)?.shop.label;
  const account = entry.accountId ? accounts.find((a) => a.id === entry.accountId)?.name : undefined;
  const who = account ?? firstName(entry.createdByName);
  const meta = [showDate ? formatShortDate(entry.date) : null, KIND_NOTE[kind], who ? `by ${who}` : null].filter(Boolean).join(', ');

  return (
    <button
      type="button" onClick={() => onOpen(entry)}
      className={`flex w-full items-center gap-3 rounded-control px-2 py-2.5 text-left transition-colors hover:bg-raised ${TRANSACTION_COLUMNS} lg:items-center`}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <CategoryIcon name={category} />
        <span className="min-w-0">
          <span className="block truncate font-medium text-fg">
            <span className="lg:hidden">{entry.description || category}</span>
            <span className="hidden lg:inline">{category}</span>
          </span>
          <span className="block truncate text-xs text-fg-muted">
            <span className="lg:hidden">{[entry.description ? category : null, meta].filter(Boolean).join(', ')}</span>
            <span className="hidden lg:inline">{meta}</span>
          </span>
        </span>
      </span>
      <span className="hidden truncate text-sm text-fg lg:block">{shop ?? <span className="text-fg-muted">—</span>}</span>
      <span className="hidden truncate text-sm text-fg-muted lg:block">{entry.description}</span>
      <span className={`fig whitespace-nowrap text-right font-semibold ${kind === 'spending' ? 'text-fg' : 'text-fg-muted'}`}>
        −{formatNumber(entry.amount)}
        <ForeignNote original={entry.original} />
      </span>
    </button>
  );
}
