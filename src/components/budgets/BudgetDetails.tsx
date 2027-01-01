import { Fragment, type ReactNode } from 'react';
import type { Budget } from '@/db/types';
import { spendableOf, totalIncome } from '@/utils/budget';
import { formatMKD } from '@/utils/format';
import { forecastMonthEnd, monthProgress } from '@/utils/analysis';
import { useUsualPace } from '@/hooks/useUsualPace';
import { t } from '@/i18n/t';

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
  // Where the month is heading: as spending usually goes from here (earlier whole months), else at the pace so far.
  const usual = useUsualPace(month);
  const projected = forecastMonthEnd(totalSpent, progress, usual);
  const showProjection = progress.isCurrent && totalSpent > 0;

  return (
    <dl className="-my-1">
      <Row label={t('Income')} value={formatMKD(income)} />
      <Row label={t('Savings goal')} value={`− ${formatMKD(budget.savingsGoal)}`} />
      <Row label={t('To spend')} value={formatMKD(spendable)} strong />
      <Row label={t('Spent')} value={`− ${formatMKD(totalSpent)}`} />
      {notSpendingTotal > 0 && <Row label={t('Invested, not counted')} value={formatMKD(notSpendingTotal)} soft />}
      <Row label={over ? t('Over budget') : t('Left')} value={formatMKD(Math.abs(remaining))} strong tone={over ? 'text-danger' : 'text-success'} />
      {showProjection && (
        <p className="pt-3 text-sm text-fg-muted">
          {projected > spendable
            ? withNodes(usual ? t('As you usually spend, the month ends at {amount}, {difference} over.') : t('At this pace the month ends at {amount}, {difference} over.'), {
              amount: <span className="fig text-fg">{formatMKD(projected)}</span>,
              difference: <span className="money text-danger">{formatMKD(projected - spendable)}</span>,
            })
            : withNodes(usual ? t('As you usually spend, the month ends at {amount}, {difference} under.') : t('At this pace the month ends at {amount}, {difference} under.'), {
              amount: <span className="fig text-fg">{formatMKD(projected)}</span>,
              difference: <span className="money">{formatMKD(spendable - projected)}</span>,
            })}
        </p>
      )}
      {over && (
        <p className="money pt-2 text-sm text-danger">
          {actualSaved >= 0
            ? t('You’ll save {saved} of the {goal} goal.', { saved: formatMKD(actualSaved), goal: formatMKD(budget.savingsGoal) })
            : t('Spending is {amount} more than the income.', { amount: formatMKD(-actualSaved) })}
        </p>
      )}
    </dl>
  );
}

/** A translated sentence with nodes put where its {braces} stand. */
function withNodes(text: string, nodes: Record<string, ReactNode>): ReactNode[] {
  return text.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{nodes[part]}</Fragment> : part));
}

function Row({ label, value, strong, soft, tone }: { label: string; value: string; strong?: boolean; soft?: boolean; tone?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2 ${strong ? 'border-t border-line' : ''}`}>
      <dt className={soft ? 'text-fg-muted' : strong ? 'font-medium text-fg' : 'text-fg'}>{label}</dt>
      <dd className={`fig whitespace-nowrap ${strong ? 'text-lg font-bold' : 'font-semibold'} ${tone ?? (soft ? 'text-fg-muted' : 'text-fg')}`}>{value}</dd>
    </div>
  );
}
