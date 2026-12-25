import { useMemo } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, prevMonth } from '@/utils/format';
import { sumAmounts } from '@/utils/aggregate';
import { categoryVsAverage, compareWithPrevious, findRecurring, monthProgress, topShops } from '@/utils/analysis';
import type { Budget } from '@/db/types';
import { SpendingTrend } from './SpendingTrend';
import { SavingsTracker } from './SavingsTracker';
import { HighlightCards } from './analysis/HighlightCards';
import { MonthComparison } from './analysis/MonthComparison';
import { CategoryVsAverage } from './analysis/CategoryVsAverage';
import { TopShops } from './analysis/TopShops';
import { RecurringPayments } from './analysis/RecurringPayments';
import { WhoSpent } from './analysis/WhoSpent';
import { OverLimit } from './analysis/OverLimit';

interface AnalysisProps {
  month: string;
  budget: Budget;
}

// Every figure here counts spending only: payments to "not spending" shops
// (investments, savings) are left out, as on the Overview.
export function Analysis({ month, budget }: AnalysisProps) {
  const { forMonth, expenses: allLoaded, graph, categoryName, categoryById } = useHouseholdData();
  const expenses = forMonth(month).spending;
  const prevExpenses = forMonth(prevMonth(month)).spending;
  const progress = monthProgress(month);

  const comparison = compareWithPrevious(expenses, prevExpenses, progress);
  const baseline = categoryVsAverage((m) => forMonth(m).spending, month, progress);
  const shops = topShops(expenses, prevExpenses, graph);
  const recurring = useMemo(() => findRecurring(allLoaded, graph, month), [allLoaded, graph, month]);
  const total = sumAmounts(expenses);

  return (
    <div className="space-y-4">
      <SpendingTrend month={month} />
      <SavingsTracker month={month} />

      {expenses.length === 0 ? (
        <div className="bg-white rounded-lg border border-rule p-8 text-center">
          <p className="text-sm text-ink-soft">No expenses this month yet — add some to see the analysis.</p>
        </div>
      ) : (
        <>
          <HighlightCards expenses={expenses} categoryName={categoryName} />
          <MonthComparison month={month} comparison={comparison} categoryName={categoryName} />
          <CategoryVsAverage rows={baseline.rows} monthsCounted={baseline.monthsCounted} inProgress={progress.isCurrent} categoryName={categoryName} />
          <TopShops {...shops} total={total} />
        </>
      )}

      <RecurringPayments items={recurring} inProgress={progress.isCurrent} categoryName={categoryName} />

      {expenses.length > 0 && (
        <>
          <WhoSpent expenses={expenses} />
          <OverLimit expenses={expenses} categoryById={categoryById} />
          <p className="text-xs text-ink-soft px-1">
            Analysis for <span className="font-mono">{formatMKD(total)}</span> spent of{' '}
            <span className="font-mono">{formatMKD(budget.income - budget.savingsGoal)}</span> budget this month.
          </p>
        </>
      )}
    </div>
  );
}
