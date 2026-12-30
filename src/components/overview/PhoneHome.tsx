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
import { useCashFlow } from './useCashFlow';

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
    <div className="space-y-6">
      <BudgetRings month={month} budget={budget} spending={spending} onOpen={onOpenBudget} onOpenBudgets={() => onNavigate('budgets')} />

      <section>
        <FlowHeading shown={flow.shown} selected={flow.selected} onClear={() => flow.select(null)} stacked />
        <button type="button" onClick={() => onNavigate('cashflow')} className="mt-1 text-sm text-fg-muted hover:text-fg">
          Cash flow, {formatMonthLabel(flow.selected ?? month)} ›
        </button>
        <div className="mt-4"><MonthsChart data={flow.data} month={month} selected={flow.selected} onSelect={flow.select} /></div>
      </section>

      {all.length === 0 ? (
        <p className="rounded-card bg-surface px-4 py-8 text-center text-sm text-fg-muted">No entries in {formatMonthLabel(month)} yet. Tap + to add one.</p>
      ) : (
        <EntriesByDay entries={all} onOpen={setOpen} />
      )}
      {open && <EntryDetails entry={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
