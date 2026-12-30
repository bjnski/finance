import { useState } from 'react';
import type { Expense } from '@/db/types';
import { createdAtToDate } from '@/hooks/useRecentExpenses';
import { formatShortDate, firstName } from '@/utils/format';
import { Panel } from '@/components/ui/Panel';
import { EntryRow } from '@/components/entries/EntryRow';
import { EntryDetails } from '@/components/entries/EntryDetails';
import { KIND_NOTE } from '@/components/entries/kindNote';
import { useHouseholdData } from '@/context/householdDataContext';

const LIMIT = 5;
const stamp = (e: Expense) => createdAtToDate(e.createdAt)?.getTime() ?? 0;

// The month's most recent entries, newest first; each opens its details.
export function Latest({ expenses, onShowAll }: { expenses: Expense[]; onShowAll: () => void }) {
  const { categoryName, kindOf } = useHouseholdData();
  const [open, setOpen] = useState<Expense | null>(null);
  const rows = [...expenses].sort((a, b) => b.date.localeCompare(a.date) || stamp(b) - stamp(a)).slice(0, LIMIT);

  const detail = (e: Expense) => [
    formatShortDate(e.date),
    KIND_NOTE[kindOf(e)] ?? (e.description ? categoryName(e.categoryId) : null),
    firstName(e.createdByName) ? `by ${firstName(e.createdByName)}` : null,
  ].filter(Boolean).join(', ');

  return (
    <Panel title="Latest" subtitle={`${expenses.length} this month`} onOpen={onShowAll} openLabel="Latest: open Transactions">
      {rows.length === 0 ? (
        <p className="text-sm text-fg-muted">No entries this month yet.</p>
      ) : (
        <ul className="-mx-2 -my-1">
          {rows.map((e) => <li key={e.id}><EntryRow entry={e} detail={detail(e)} onOpen={setOpen} /></li>)}
        </ul>
      )}
      {open && <EntryDetails entry={open} onClose={() => setOpen(null)} />}
    </Panel>
  );
}
