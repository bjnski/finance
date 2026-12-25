import { useState } from 'react';
import type { Budget } from '@/db/types';
import { formatMKD } from '@/utils/format';
import { monthProgress, projectMonthEnd } from '@/utils/analysis';
import { Panel } from '@/components/ui/Panel';
import { ConfirmDialog } from '@/components/ConfirmDialog';

// The month's budget in full: income, goal, what's left, and where the
// month is heading. Income and goal are edited here.
export function BudgetPanel({ budget, totalSpent, notSpendingTotal, month, onSave }: {
  budget: Budget;
  totalSpent: number;
  notSpendingTotal: number; // paid to "not spending" shops: shown, not counted
  month: string;
  onSave: (income: number, savingsGoal: number) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [income, setIncome] = useState(String(budget.income));
  const [savingsGoal, setSavingsGoal] = useState(String(budget.savingsGoal));
  const [error, setError] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const spendable = budget.income - budget.savingsGoal;
  const remaining = spendable - totalSpent;
  const over = remaining < 0;
  // What actually ends up saved = income − spending, so overspending eats into the goal.
  const actualSaved = budget.income - totalSpent;
  const progress = monthProgress(month);
  const projected = projectMonthEnd(totalSpent, progress);
  const showProjection = progress.isCurrent && totalSpent > 0;

  function startEdit() {
    setIncome(String(budget.income));
    setSavingsGoal(String(budget.savingsGoal));
    setError('');
    setEditing(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const inc = parseFloat(income);
    const sav = parseFloat(savingsGoal);
    if (isNaN(inc) || inc < 0) { setError('Enter the income as a number of denars.'); return; }
    if (isNaN(sav) || sav < 0) { setError('Enter the savings goal as a number of denars.'); return; }
    if (sav > inc) { setError('The savings goal can’t be more than the income.'); return; }
    onSave(Math.round(inc), Math.round(sav)).catch((err) => console.error('Failed to save budget', err));
    setEditing(false);
  }

  function handleCancel() {
    const changed = parseFloat(income) !== budget.income || parseFloat(savingsGoal) !== budget.savingsGoal;
    if (changed) setConfirmDiscard(true);
    else setEditing(false);
  }

  return (
    <>
      <Panel
        title="Budget"
        aside={!editing && <button onClick={startEdit} className="hover:text-ink underline-offset-2 hover:underline transition-colors">Edit</button>}
      >
        {editing ? (
          <form onSubmit={handleSave} className="space-y-3">
            <EditRow id="budget-income" label="Income" value={income} onChange={setIncome} />
            <EditRow id="budget-goal" label="Savings goal" value={savingsGoal} onChange={setSavingsGoal} />
            {error && <p className="text-sm text-debit">{error}</p>}
            <div className="flex items-center gap-2 pt-1">
              <button type="submit" className="h-10 rounded-xl bg-note px-5 font-semibold text-white hover:bg-note-soft transition-colors">Save budget</button>
              <button type="button" onClick={handleCancel} className="h-10 rounded-xl px-4 text-ink-soft hover:text-ink transition-colors">Cancel</button>
            </div>
          </form>
        ) : (
          <dl className="-my-1">
            <Row label="Income" value={formatMKD(budget.income)} />
            <Row label="Savings goal" value={`− ${formatMKD(budget.savingsGoal)}`} />
            <Row label="To spend" value={formatMKD(spendable)} strong />
            <Row label="Spent" value={`− ${formatMKD(totalSpent)}`} />
            {notSpendingTotal > 0 && <Row label="Invested, not counted" value={formatMKD(notSpendingTotal)} soft />}
            <Row label={over ? 'Over budget' : 'Left'} value={formatMKD(Math.abs(remaining))} strong tone={over ? 'text-debit' : 'text-note'} />
            {showProjection && (
              <p className="pt-3 text-sm text-ink-soft">
                At this pace the month ends at <span className="fig text-ink">{formatMKD(projected)}</span>,{' '}
                {projected > spendable
                  ? <span className="text-debit">{formatMKD(projected - spendable)} over.</span>
                  : <span>{formatMKD(spendable - projected)} under.</span>}
              </p>
            )}
            {over && (
              <p className="pt-2 text-sm text-debit">
                {actualSaved >= 0
                  ? `You’ll save ${formatMKD(actualSaved)} of the ${formatMKD(budget.savingsGoal)} goal.`
                  : `Spending is ${formatMKD(-actualSaved)} more than the income.`}
              </p>
            )}
          </dl>
        )}
      </Panel>

      {confirmDiscard && (
        <ConfirmDialog
          message="Discard the changes to income and savings goal?"
          confirmLabel="Discard"
          onConfirm={() => { setEditing(false); setConfirmDiscard(false); }}
          onCancel={() => setConfirmDiscard(false)}
        />
      )}
    </>
  );
}

function Row({ label, value, strong, soft, tone }: { label: string; value: string; strong?: boolean; soft?: boolean; tone?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2 ${strong ? 'border-t border-rule-bold' : ''}`}>
      <dt className={soft ? 'text-ink-soft' : strong ? 'font-medium text-ink' : 'text-ink'}>{label}</dt>
      <dd className={`fig whitespace-nowrap ${strong ? 'text-xl font-semibold' : 'text-lg'} ${tone ?? (soft ? 'text-ink-soft' : 'text-ink')}`}>{value}</dd>
    </div>
  );
}

function EditRow({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <label htmlFor={id} className="text-ink">{label}</label>
      <input
        id={id} type="number" inputMode="numeric" min="0" step="1" value={value} onChange={(e) => onChange(e.target.value)}
        className="fig w-36 border-0 border-b-[1.5px] border-note bg-transparent pb-1 text-right text-xl focus:outline-none"
      />
    </div>
  );
}
