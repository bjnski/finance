import { CardBoard } from '@/components/arrange/CardBoard';
import { useState } from 'react';
import type { Budget, Expense } from '@/db/types';
import type { View } from '@/navigation';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMonthLabel } from '@/utils/format';
import { EntriesByDay } from '@/components/entries/EntriesByDay';
import { EntryDetails } from '@/components/entries/EntryDetails';
import { BudgetRings } from './BudgetRings';
import type { BudgetTarget } from '@/components/budgets/BudgetSheet';
import { MonthsChart } from './MonthsChart';
import { FlowHeading } from './FlowHeading';
import { useCashFlow, weekTick, weekTitle } from './useCashFlow';
import { t } from '@/i18n/t';

// The Overview on a phone: budgets as rings, the month's cash flow against
// the months before, then every entry of the month by day.
export function PhoneHome({ month, budget, onNavigate, onOpenBudget }: {
  month: string;
  budget: Budget;
  onNavigate: (view: View) => void;
  onOpenBudget: (target: BudgetTarget) => void;
}) {
  const { forMonth } = useHouseholdData();
  const [open, setOpen] = useState<Expense | null>(null);
  const { all, spending } = forMonth(month);
  const flow = useCashFlow(month);

  return (
    <>
      {/* The budget rings always lead; only the cards under them move. */}
      <div className="mb-4">
        <BudgetRings month={month} budget={budget} spending={spending} onOpen={onOpenBudget} onOpenBudgets={() => onNavigate('budgets')} />
      </div>
      <CardBoard screen="home" cards={[
        {
          id: 'cashflow', label: t('Cash flow'), node: (
      <section>
        <FlowHeading shown={flow.shown} selected={flow.selected} onClear={() => flow.select(null)} labelOf={weekTitle} stacked />
        <p className="mt-1 text-sm text-fg-muted">{t('Cash flow, {month}', { month: flow.selected ? weekTitle(flow.selected) : formatMonthLabel(month) })}</p>
        <div className="mt-4"><MonthsChart data={flow.data} month={flow.current} selected={flow.selected} onSelect={flow.select} tickLabel={weekTick} titleOf={weekTitle} /></div>
      </section>
          ),
        },
        {
          id: 'entries', label: t('Entries'), node: all.length === 0 ? (
            <p className="rounded-card bg-surface px-4 py-8 text-center text-sm text-fg-muted">{t('No entries in {month} yet. Tap + to add one.', { month: formatMonthLabel(month) })}</p>
          ) : (
            <EntriesByDay entries={all} onOpen={setOpen} />
          ),
        },
      ]} />
      {open && <EntryDetails entry={open} onClose={() => setOpen(null)} />}
    </>
  );
}
