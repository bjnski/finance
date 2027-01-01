import { spendableOf } from '@/utils/budget';
import { Fragment, useMemo, type ReactNode } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, formatMonthLabel, prevMonth } from '@/utils/format';
import { sumAmounts } from '@/utils/aggregate';
import { categoryVsAverage, compareWithPrevious, findRecurring, monthProgress, topShops, withSkipped } from '@/utils/analysis';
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
import { t } from '@/i18n/t';

/** A translated sentence with nodes put where its {braces} stand. */
function withNodes(text: string, nodes: Record<string, ReactNode>): ReactNode[] {
  return text.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{nodes[part]}</Fragment> : part));
}

interface AnalysisProps {
  month: string;
  budget: Budget;
  /** Opens a shop's (or chain's) page. */
  onOpenShop: (key: string, label: string) => void;
  /** Opens every shop spent at. */
  onOpenShops: () => void;
}

// Every figure here counts spending only: payments to "not spending" shops
// (investments, savings) are left out, as on the Overview.
export function Analysis({ month, budget, onOpenShop, onOpenShops }: AnalysisProps) {
  const { forMonth, expenses: allLoaded, graph, categoryName, savingsCategories } = useHouseholdData();
  const expenses = forMonth(month).spending;
  const prevExpenses = forMonth(prevMonth(month)).spending;
  const progress = monthProgress(month);

  const comparison = compareWithPrevious(expenses, prevExpenses, progress);
  const baseline = categoryVsAverage((m) => forMonth(m).spending, month, progress);
  const shops = topShops(expenses, prevExpenses, graph);
  const found = useMemo(() => findRecurring(allLoaded, graph, month, { savingsCategories }), [allLoaded, graph, month, savingsCategories]);
  const recurring = useMemo(() => withSkipped(found, budget.skippedRecurring), [found, budget.skippedRecurring]);
  const total = sumAmounts(expenses);

  return (
    <div className="flex flex-col gap-4 sm:gap-6 lg:grid lg:grid-cols-2 lg:items-start">
      <div className="flex flex-col gap-4 sm:gap-6">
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
          <Panel title={t('This month')}>
            <p className="text-sm text-fg-muted">{t('Nothing spent this month yet. Entries you add show up here with comparisons and patterns.')}</p>
          </Panel>
        ) : (
          <>
            <CategoryVsAverage rows={baseline.rows} monthsCounted={baseline.monthsCounted} inProgress={progress.isCurrent} categoryName={categoryName} />
            <MonthComparison month={month} comparison={comparison} categoryName={categoryName} />
          </>
        )}
      </div>

      <div className="flex flex-col gap-4 sm:gap-6">
        {expenses.length > 0 && <TopShops {...shops} total={total} onOpen={onOpenShop} onOpenAll={onOpenShops} />}
        <RecurringPayments month={month} items={recurring} inProgress={progress.isCurrent} categoryName={categoryName} />
        <SavingsTracker month={month} />
        {expenses.length > 0 && (
          <>
            <Panel title={t('More about {month}', { month: formatMonthLabel(month).split(' ')[0] })}>
              <HighlightCards expenses={expenses} categoryName={categoryName} />
            </Panel>
            <WhoSpent expenses={expenses} />
            <p className="px-1 text-xs text-fg-muted">
              {withNodes(t('Analysis of {spent} spent out of {spendable} to spend in {month}. Investments aren’t counted.', { month: formatMonthLabel(month).split(' ')[0] }), {
                spent: <span className="fig text-fg">{formatMKD(total)}</span>,
                spendable: <span className="fig text-fg">{formatMKD(spendableOf(budget))}</span>,
              })}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
