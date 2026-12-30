import type { ReactNode } from 'react';
import type { Expense } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { groupBy, sumAmounts } from '@/utils/aggregate';
import { formatDayHeading, formatNumber } from '@/utils/format';
import { EntryRow } from './EntryRow';

// Entries under a heading per day, newest day first, each day with what left
// the accounts (investments aside). `row` draws an entry differently, e.g. in
// columns on the Transactions screen.
export function EntriesByDay({ entries, showCategory = true, onOpen, row }: {
  entries: Expense[];
  showCategory?: boolean;
  onOpen: (entry: Expense) => void;
  row?: (entry: Expense) => ReactNode;
}) {
  const { kindOf } = useHouseholdData();
  const days = groupBy([...entries].sort((a, b) => b.date.localeCompare(a.date)), (e) => e.date);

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
