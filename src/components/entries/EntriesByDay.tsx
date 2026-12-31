import type { ReactNode } from 'react';
import type { Expense } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { groupBy, sumAmounts } from '@/utils/aggregate';
import { formatDayHeading, formatNumber } from '@/utils/format';
import { createdAtToDate } from '@/hooks/useRecentExpenses';
import { EntryRow } from './EntryRow';

/** When an entry was added; 0 when not known (older entries). */
const added = (e: Expense) => createdAtToDate(e.createdAt)?.getTime() ?? 0;

// Entries under a heading per day, newest day first and, within a day, the
// latest added first. Each day shows what left
// the accounts (investments aside). `row` draws an entry differently, e.g. in
// columns on the Transactions screen.
export function EntriesByDay({ entries, showCategory = true, onOpen, row }: {
  entries: Expense[];
  showCategory?: boolean;
  onOpen: (entry: Expense) => void;
  row?: (entry: Expense) => ReactNode;
}) {
  const { kindOf } = useHouseholdData();
  const days = groupBy([...entries].sort((a, b) => b.date.localeCompare(a.date) || added(b) - added(a)), (e) => e.date);

  return (
    <div className="space-y-3">
      {[...days].map(([date, list]) => (
        <section key={date} className="rounded-card bg-raised/50 p-2">
          <header className="flex items-baseline justify-between px-2 pb-1 pt-2">
            <h4 className="text-sm font-semibold text-fg">{formatDayHeading(date)}</h4>
            <DayTotal amount={sumAmounts(list.filter((e) => kindOf(e) !== 'invested'))} />
          </header>
          <ul>
            {list.map((e) => <li key={e.id}>{row ? row(e) : <EntryRow entry={e} showCategory={showCategory} onOpen={onOpen} />}</li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** What left the accounts that day; nothing for a day of investments only. */
function DayTotal({ amount }: { amount: number }) {
  return amount > 0 ? <span className="fig text-sm text-fg-muted">−{formatNumber(amount)}</span> : null;
}
