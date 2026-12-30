import type { Budget } from '@/db/types';
import { spendableOf, totalIncome } from '@/utils/budget';
import { formatMKD } from '@/utils/format';
import { monthProgress, projectMonthEnd } from '@/utils/analysis';

// The month's budget line by line: income, goal, what there is to spend, what's
// spent and what's left, and where the month is heading. Income is edited in
// the Income panel and the goal in the Savings panel.
export function BudgetDetails({ budget, totalSpent, notSpendingTotal, month }: {
  budget: Budget;
  totalSpent: number;
  notSpendingTotal: number; // paid to "not spending" shops: shown, not counted
  month: string;
}) {
  const income = totalIncome(budget);
  const spendable = spendableOf(budget);
  const remaining = spendable - totalSpent;
  const over = remaining < 0;
  // What ends up saved = income − spending, so overspending eats into the goal.
  const actualSaved = income - totalSpent;
  const progress = monthProgress(month);
  const projected = projectMonthEnd(totalSpent, progress);
  const showProjection = progress.isCurrent && totalSpent > 0;

  return (
    <dl className="-my-1">
      <Row label="Income" value={formatMKD(income)} />
      <Row label="Savings goal" value={`− ${formatMKD(budget.savingsGoal)}`} />
      <Row label="To spend" value={formatMKD(spendable)} strong />
      <Row label="Spent" value={`− ${formatMKD(totalSpent)}`} />
      {notSpendingTotal > 0 && <Row label="Invested, not counted" value={formatMKD(notSpendingTotal)} soft />}
      <Row label={over ? 'Over budget' : 'Left'} value={formatMKD(Math.abs(remaining))} strong tone={over ? 'text-danger' : 'text-success'} />
      {showProjection && (
        <p className="pt-3 text-sm text-fg-muted">
          At this pace the month ends at <span className="fig text-fg">{formatMKD(projected)}</span>,{' '}
          {projected > spendable
            ? <span className="money text-danger">{formatMKD(projected - spendable)} over.</span>
            : <span className="money">{formatMKD(spendable - projected)} under.</span>}
        </p>
      )}
      {over && (
        <p className="money pt-2 text-sm text-danger">
          {actualSaved >= 0
            ? `You’ll save ${formatMKD(actualSaved)} of the ${formatMKD(budget.savingsGoal)} goal.`
            : `Spending is ${formatMKD(-actualSaved)} more than the income.`}
        </p>
      )}
    </dl>
  );
}

function Row({ label, value, strong, soft, tone }: { label: string; value: string; strong?: boolean; soft?: boolean; tone?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2 ${strong ? 'border-t border-line' : ''}`}>
      <dt className={soft ? 'text-fg-muted' : strong ? 'font-medium text-fg' : 'text-fg'}>{label}</dt>
      <dd className={`fig whitespace-nowrap ${strong ? 'text-lg font-bold' : 'font-semibold'} ${tone ?? (soft ? 'text-fg-muted' : 'text-fg')}`}>{value}</dd>
    </div>
  );
}
