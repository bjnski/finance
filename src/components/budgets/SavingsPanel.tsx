import { useState } from 'react';
import type { Budget } from '@/db/types';
import type { MonthBudget } from '@/hooks/useMonthBudget';
import { useCategories } from '@/hooks/useCategories';
import { useHouseholdData } from '@/context/householdDataContext';
import { SAVINGS_CATEGORY } from '@/config/categories';
import { sumAmounts } from '@/utils/aggregate';
import { totalIncome } from '@/utils/budget';
import { formatMKD, parseDenars } from '@/utils/format';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { MoneyField } from '@/components/ui/MoneyField';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/toastContext';
import { EntryRow } from '@/components/entries/EntryRow';
import { EntryDetails } from '@/components/entries/EntryDetails';
import type { Expense } from '@/db/types';

// The savings goal next to what was actually put aside this month (entries
// in a savings category), and what's still unspent.
export function SavingsPanel({ month, budget, actions, onRecordSavings }: {
  month: string;
  budget: Budget;
  actions: Pick<MonthBudget, 'saveSavingsGoal'>;
  onRecordSavings: (categoryId: string) => void;
}) {
  const { forMonth, categories } = useHouseholdData();
  const { addCategory } = useCategories();
  const notify = useToast();
  const [editing, setEditing] = useState(false);
  const [goal, setGoal] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Expense | null>(null);

  const { spending, saved, notSpending } = forMonth(month);
  const income = totalIncome(budget);
  const putAside = sumAmounts(saved);
  const unspent = income - sumAmounts(spending) - putAside - sumAmounts(notSpending);
  const savingsCategory = categories.find((c) => c.kind === 'savings');
  const pct = budget.savingsGoal > 0 ? Math.round((putAside / budget.savingsGoal) * 100) : 0;

  function saveGoal(e: React.FormEvent) {
    e.preventDefault();
    const v = parseDenars(goal);
    if (v === null) { setError('Enter the goal in denars.'); return; }
    if (v > income) { setError('The goal can’t be more than the income.'); return; }
    actions.saveSavingsGoal(v).catch((err) => { console.error('Failed to save the goal', err); notify('Couldn’t save the goal', 'danger'); });
    setEditing(false);
  }

  async function createSavingsCategory() {
    try {
      const id = await addCategory(SAVINGS_CATEGORY, 'savings');
      notify(`Added a “${SAVINGS_CATEGORY}” category`);
      onRecordSavings(id);
    } catch (err) {
      console.error('Failed to add the savings category', err);
      notify('Couldn’t add the category', 'danger');
    }
  }

  return (
    <Panel title="Savings">
      {editing ? (
        <form onSubmit={saveGoal} className="space-y-3 rounded-control bg-raised/60 p-3">
          <MoneyField label="Savings goal" value={goal} onChange={setGoal} inline autoFocus />
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm">Save goal</Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-fg">Goal</span>
          <span className="flex items-baseline gap-3">
            <Button variant="link" icon="pencil" onClick={() => { setGoal(String(budget.savingsGoal)); setError(''); setEditing(true); }}>Edit</Button>
            <span className="fig font-semibold text-fg">{formatMKD(budget.savingsGoal)}</span>
          </span>
        </div>
      )}

      <div className="mt-5">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span className="text-fg">Put aside</span>
          <span className="fig text-lg font-bold text-success">{formatMKD(putAside)}</span>
        </div>
        {budget.savingsGoal > 0 && (
          <>
            <ProgressBar pct={Math.min(100, pct)} tone="success" label={`${formatMKD(putAside)} of ${formatMKD(budget.savingsGoal)} put aside`} />
            <p className="money mt-2 text-sm text-fg-muted">
              {putAside >= budget.savingsGoal
                ? `Goal reached${putAside > budget.savingsGoal ? `, ${formatMKD(putAside - budget.savingsGoal)} over` : ''}.`
                : `${formatMKD(budget.savingsGoal - putAside)} to go, ${pct}% of the goal.`}
            </p>
          </>
        )}
        <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3">
          <span className="text-fg-muted">Not spent yet</span>
          <span className={`fig font-semibold ${unspent < 0 ? 'text-danger' : 'text-fg'}`}>{formatMKD(unspent)}</span>
        </div>
      </div>

      {saved.length > 0 && (
        <ul className="-mx-2 mt-3">
          {saved.map((e) => <li key={e.id}><EntryRow entry={e} onOpen={setOpen} /></li>)}
        </ul>
      )}

      <div className="mt-4">
        {savingsCategory
          ? <Button variant="secondary" icon="plus" onClick={() => onRecordSavings(savingsCategory.id!)}>Record money saved</Button>
          : (
            <div className="space-y-2">
              <p className="text-sm text-fg-muted">To track money you actually put aside, add a savings category. Entries in it count as saved, not spent.</p>
              <Button variant="secondary" icon="plus" onClick={createSavingsCategory}>Add a “{SAVINGS_CATEGORY}” category</Button>
            </div>
          )}
      </div>
      {open && <EntryDetails entry={open} onClose={() => setOpen(null)} />}
    </Panel>
  );
}
