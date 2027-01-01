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
import { t } from '@/i18n/t';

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
    if (v === null) { setError(t('Enter the goal in denars.')); return; }
    if (v > income) { setError(t('The goal can’t be more than the income.')); return; }
    actions.saveSavingsGoal(v).catch((err) => { console.error('Failed to save the goal', err); notify(t('Couldn’t save the goal'), 'danger'); });
    setEditing(false);
  }

  async function createSavingsCategory() {
    try {
      const id = await addCategory(SAVINGS_CATEGORY, 'savings');
      notify(t('Added a “{name}” category', { name: t(SAVINGS_CATEGORY) }));
      onRecordSavings(id);
    } catch (err) {
      console.error('Failed to add the savings category', err);
      notify(t('Couldn’t add the category'), 'danger');
    }
  }

  return (
    <Panel title={t('Savings')}>
      {editing ? (
        <form onSubmit={saveGoal} className="space-y-3 rounded-control bg-raised/60 p-3">
          <MoneyField label={t('Savings goal')} value={goal} onChange={setGoal} inline autoFocus />
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm">{t('Save goal')}</Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>{t('Cancel')}</Button>
          </div>
        </form>
      ) : (
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-fg">{t('Goal')}</span>
          <span className="flex items-baseline gap-3">
            <Button variant="link" icon="pencil" onClick={() => { setGoal(String(budget.savingsGoal)); setError(''); setEditing(true); }}>{t('Edit')}</Button>
            <span className="fig font-semibold text-fg">{formatMKD(budget.savingsGoal)}</span>
          </span>
        </div>
      )}

      <div className="mt-5">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span className="text-fg">{t('Put aside')}</span>
          <span className="fig text-lg font-bold text-success">{formatMKD(putAside)}</span>
        </div>
        {budget.savingsGoal > 0 && (
          <>
            <ProgressBar pct={Math.min(100, pct)} tone="success" label={t('{amount} of {goal} put aside', { amount: formatMKD(putAside), goal: formatMKD(budget.savingsGoal) })} />
            <p className="money mt-2 text-sm text-fg-muted">
              {putAside >= budget.savingsGoal
                ? putAside > budget.savingsGoal
                  ? t('Goal reached, {amount} over.', { amount: formatMKD(putAside - budget.savingsGoal) })
                  : t('Goal reached.')
                : t('{amount} to go, {percent}% of the goal.', { amount: formatMKD(budget.savingsGoal - putAside), percent: pct })}
            </p>
          </>
        )}
        <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3">
          <span className="text-fg-muted">{t('Not spent yet')}</span>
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
          ? <Button variant="secondary" icon="plus" onClick={() => onRecordSavings(savingsCategory.id!)}>{t('Record money saved')}</Button>
          : (
            <div className="space-y-2">
              <p className="text-sm text-fg-muted">{t('To track money you actually put aside, add a savings category. Entries in it count as saved, not spent.')}</p>
              <Button variant="secondary" icon="plus" onClick={createSavingsCategory}>{t('Add a “{name}” category', { name: t(SAVINGS_CATEGORY) })}</Button>
            </div>
          )}
      </div>
      {open && <EntryDetails entry={open} onClose={() => setOpen(null)} />}
    </Panel>
  );
}
