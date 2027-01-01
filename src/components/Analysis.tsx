import { spendableOf } from '@/utils/budget';
import { Fragment, useMemo, type ReactNode } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, formatMonthLabel, prevMonth, formatMonthHeading } from '@/utils/format';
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
import { YearOverview } from './analysis/YearOverview';
import { CardBoard } from './arrange/CardBoard';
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
  /** Opens the whole year. */
  onOpenYear?: () => void;
}

// Every figure here counts spending only: payments to "not spending" shops
// (investments, savings) are left out, as on the Overview.
export function Analysis({ month, budget, onOpenShop, onOpenShops, onOpenYear = () => {} }: AnalysisProps) {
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

  const has = expenses.length > 0;
  return (
    <>
      <CardBoard screen="analysis" layout="columns" cards={[
        {
          id: 'inShort', label: t('In short'), node: has && (
            <InShort
              month={month}
              inProgress={progress.isCurrent}
              comparison={comparison}
              baseline={baseline.rows}
              topShop={shops.rows[0]}
              recurring={recurring}
              categoryName={categoryName}
            />
          ),
        },
        { id: 'shops', label: t('Top shops'), node: has && <TopShops {...shops} total={total} onOpen={onOpenShop} onOpenAll={onOpenShops} /> },
        { id: 'trend', label: t('Spending trend'), node: <SpendingTrend month={month} /> },
        { id: 'recurring', label: t('Recurring payments'), node: <RecurringPayments month={month} items={recurring} inProgress={progress.isCurrent} categoryName={categoryName} /> },
        { id: 'year', label: t('The year'), node: <YearOverview month={month} onOpen={onOpenYear} /> },
        { id: 'savings', label: t('Savings'), node: <SavingsTracker month={month} /> },
        {
          id: 'empty', label: t('This month'), node: !has && (
            <Panel title={formatMonthHeading(month)}>
              <p className="text-sm text-fg-muted">{t('Nothing spent this month yet. Entries you add show up here with comparisons and patterns.')}</p>
            </Panel>
          ),
        },
        { id: 'vsUsual', label: t('Categories vs usual'), node: has && <CategoryVsAverage rows={baseline.rows} monthsCounted={baseline.monthsCounted} inProgress={progress.isCurrent} categoryName={categoryName} /> },
        {
          id: 'more', label: t('More about the month'), node: has && (
            <Panel title={t('More about {month}', { month: formatMonthLabel(month).split(' ')[0] })}>
              <HighlightCards expenses={expenses} categoryName={categoryName} />
            </Panel>
          ),
        },
        { id: 'comparison', label: t('Against last month'), node: has && <MonthComparison month={month} comparison={comparison} categoryName={categoryName} /> },
        { id: 'who', label: t('Who spent what'), node: has && <WhoSpent expenses={expenses} /> },
      ]} />
      {has && (
        <p className="mt-4 px-1 text-xs text-fg-muted">
          {withNodes(t('Analysis of {spent} spent out of {spendable} to spend in {month}. Investments aren’t counted.', { month: formatMonthLabel(month).split(' ')[0] }), {
            spent: <span className="fig text-fg">{formatMKD(total)}</span>,
            spendable: <span className="fig text-fg">{formatMKD(spendableOf(budget))}</span>,
          })}
        </p>
      )}
    </>
  );
}
