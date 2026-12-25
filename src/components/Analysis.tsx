import { spendableOf } from '@/utils/budget';
import { useMemo } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, formatMonthLabel, prevMonth } from '@/utils/format';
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
import { InShort } from './analysis/InShort';
import { Panel } from './ui/Panel';

interface AnalysisProps {
  month: string;
  budget: Budget;
}

// Every figure here counts spending only: payments to "not spending" shops
// (investments, savings) are left out, as on the Overview.
export function Analysis({ month, budget }: AnalysisProps) {
  const { forMonth, expenses: allLoaded, graph, categoryName } = useHouseholdData();
  const expenses = forMonth(month).spending;
  const prevExpenses = forMonth(prevMonth(month)).spending;
  const progress = monthProgress(month);

  const comparison = compareWithPrevious(expenses, prevExpenses, progress);
  const baseline = categoryVsAverage((m) => forMonth(m).spending, month, progress);
  const shops = topShops(expenses, prevExpenses, graph);
  const recurring = useMemo(() => findRecurring(allLoaded, graph, month), [allLoaded, graph, month]);
  const total = sumAmounts(expenses);

  return (
    <div className="space-y-7 lg:grid lg:grid-cols-2 lg:gap-8 lg:space-y-0 lg:items-start">
      <div className="space-y-7">
        {expenses.length > 0 && (
          <InShort
            month={month}
            inProgress={progress.isCurrent}
            comparison={comparison}
            baseline={baseline.rows}
            topShop={shops.rows[0]}
            recurring={recurring}
            categoryName={categoryName}
          />
        )}
        <SpendingTrend month={month} />
        {expenses.length === 0 ? (
          <Panel title="This month">
            <p className="text-sm text-ink-soft">Nothing spent this month yet. Entries you add show up here with comparisons and patterns.</p>
          </Panel>
        ) : (
          <>
            <CategoryVsAverage rows={baseline.rows} monthsCounted={baseline.monthsCounted} inProgress={progress.isCurrent} categoryName={categoryName} />
            <MonthComparison month={month} comparison={comparison} categoryName={categoryName} />
          </>
        )}
      </div>

      <div className="space-y-7">
        {expenses.length > 0 && <TopShops {...shops} total={total} />}
        <RecurringPayments items={recurring} inProgress={progress.isCurrent} categoryName={categoryName} />
        <SavingsTracker month={month} />
        {expenses.length > 0 && (
          <>
            <section>
              <h2 className="section-title px-2 mb-2.5">More about {formatMonthLabel(month).split(' ')[0]}</h2>
              <HighlightCards expenses={expenses} categoryName={categoryName} />
            </section>
            <WhoSpent expenses={expenses} />
            <p className="text-xs text-ink-soft px-2">
              Analysis of <span className="fig text-ink">{formatMKD(total)}</span> spent out of{' '}
              <span className="fig text-ink">{formatMKD(spendableOf(budget))}</span> to spend in {formatMonthLabel(month).split(' ')[0]}. Investments aren’t counted.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
