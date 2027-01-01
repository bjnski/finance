import { useState } from 'react';
import type { Budget, Expense } from '@/db/types';
import type { Activity } from '@/utils/activity';
import { createdAtToDate } from '@/hooks/useRecentExpenses';
import { monthActivity } from '@/utils/activity';
import { firstName, formatMonthLabel, formatShortDate, isCurrentMonth } from '@/utils/format';
import { Panel } from '@/components/ui/Panel';
import { EntryRow } from '@/components/entries/EntryRow';
import { ActivityDetails } from '@/components/entries/MoneyDetails';
import { IncomeRow, TransferRow } from '@/components/entries/MoneyMoveRow';
import { KIND_NOTE } from '@/components/entries/kindNote';
import { useHouseholdData } from '@/context/householdDataContext';
import { t } from '@/i18n/t';

const LIMIT = 5;
const stamp = (e: Expense) => createdAtToDate(e.createdAt)?.getTime() ?? 0;

// The month's most recent activity, newest first: entries, income added on
// top of pay, and transfers between accounts. Each opens its details.
export function Latest({ month, expenses, budget, onShowAll }: {
  month: string;
  expenses: Expense[];
  budget: Pick<Budget, 'extras' | 'transfers'> | null | undefined;
  onShowAll: () => void;
}) {
  const { categoryName, kindOf, accounts } = useHouseholdData();
  const [open, setOpen] = useState<Activity | null>(null);
  const activity = monthActivity(month, expenses, budget, stamp);
  const rows = activity.slice(0, LIMIT);

  // The category leads; the date, what it was and who added it sit under it.
  const detail = (e: Expense) => [
    formatShortDate(e.date),
    e.description || null,
    kindOf(e) === 'invested' && KIND_NOTE.invested ? t(KIND_NOTE.invested) : null,
    firstName(e.createdByName) ? t('by {name}', { name: firstName(e.createdByName)! }) : null,
  ].filter(Boolean).join(', ');

  return (
    <Panel title={t('Latest')} subtitle={isCurrentMonth(month) ? t('{n} this month', { n: activity.length }) : t('{n} in {month}', { n: activity.length, month: formatMonthLabel(month) })} onOpen={onShowAll} openLabel={t('Latest: open Transactions')}>
      {rows.length === 0 ? (
        <p className="text-sm text-fg-muted">{t('Nothing this month yet.')}</p>
      ) : (
        <ul className="-mx-2 -my-1">
          {rows.map((item) => (
            <li key={item.key}>
              {item.kind === 'entry' && <EntryRow entry={item.entry} title={categoryName(item.entry.categoryId)} detail={detail(item.entry)} onOpen={() => setOpen(item)} />}
              {item.kind === 'income' && <IncomeRow extra={item.extra} accounts={accounts} onOpen={() => setOpen(item)} />}
              {item.kind === 'transfer' && <TransferRow transfer={item.transfer} accounts={accounts} onOpen={() => setOpen(item)} />}
            </li>
          ))}
        </ul>
      )}
      {open && <ActivityDetails item={open} onClose={() => setOpen(null)} />}
    </Panel>
  );
}
