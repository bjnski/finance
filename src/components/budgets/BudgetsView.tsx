import type { Budget } from '@/db/types';
import type { MonthBudget } from '@/hooks/useMonthBudget';
import { useHouseholdData } from '@/context/householdDataContext';
import { sumAmounts } from '@/utils/aggregate';
import { spendableOf } from '@/utils/budget';
import { dailyAllowance, monthProgress } from '@/utils/analysis';
import { todayISO } from '@/utils/format';
import { Panel } from '@/components/ui/Panel';
import { RemainingCircle } from './RemainingCircle';
import { BudgetProgress } from './BudgetProgress';
import { BudgetDetails } from './BudgetDetails';
import { CategoryBudgets } from './CategoryBudgets';
import { IncomePanel } from './IncomePanel';
import { SavingsPanel } from './SavingsPanel';
import { t } from '@/i18n/t';

export type BudgetActions = Omit<MonthBudget, 'budget'>;

interface BudgetsViewProps {
  month: string;
  budget: Budget;
  actions: BudgetActions;
  onSelectCategory: (id: string) => void;
  onAddEntry: (categoryId: string) => void;
}

// The month's budget: what's left overall and how the month is going, the
// money coming in account by account, savings, and a limit per category.
export function BudgetsView({ month, budget, actions, onSelectCategory, onAddEntry }: BudgetsViewProps) {
  const { forMonth } = useHouseholdData();
  const { spending, notSpending } = forMonth(month);
  const spendable = spendableOf(budget);
  const spent = sumAmounts(spending);
  const progress = monthProgress(month);
  const allowance = dailyAllowance(spendable - spent, progress);

  return (
    <div className="space-y-4">
      <Panel title={t('Total budget')}>
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <RemainingCircle
            remaining={spendable - spent} spendable={spendable} perDay={allowance?.perDay} daysLeft={allowance?.daysLeft}
            pace={progress.isCurrent ? 1 - progress.day / progress.days : undefined}
            spentToday={sumAmounts(spending.filter((e) => e.date === todayISO()))}
          />
          <BudgetProgress month={month} spending={spending} spendable={spendable} />
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <BudgetDetails budget={budget} totalSpent={spent} notSpendingTotal={sumAmounts(notSpending)} month={month} />
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <IncomePanel month={month} budget={budget} actions={actions} />
        <SavingsPanel month={month} budget={budget} actions={actions} onRecordSavings={onAddEntry} />
      </div>

      <CategoryBudgets month={month} spendable={spendable} spending={spending} onSelectCategory={onSelectCategory} />
    </div>
  );
}
