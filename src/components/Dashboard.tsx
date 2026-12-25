import { QuickAddForm } from './QuickAddForm';
import { AllowanceNote } from './overview/AllowanceNote';
import { WhereItWent } from './overview/WhereItWent';
import { Latest } from './overview/Latest';
import { BudgetPanel } from './overview/BudgetPanel';
import { useHouseholdData } from '@/context/householdDataContext';
import { sumAmounts } from '@/utils/aggregate';
import { monthProgress, pacePct } from '@/utils/analysis';
import type { Budget } from '@/db/types';

interface DashboardProps {
  month: string;
  budget: Budget;
  onSaveBudget: (income: number, savingsGoal: number) => Promise<void>;
  onAddExtra: (amount: number, note: string) => Promise<void>;
  onRemoveExtra: (id: string) => Promise<void>;
  onSelectCategory: (id: string) => void;
  onManageCategories: () => void;
  onShowTransactions: () => void;
}

// Phones read top to bottom: the allowance, a new entry, where it went, the
// latest entries, the budget. On wide screens the two column wrappers become
// columns; on phones they're `contents`, so `order` interleaves their children.
export function Dashboard({ month, budget, onSaveBudget, onAddExtra, onRemoveExtra, onSelectCategory, onManageCategories, onShowTransactions }: DashboardProps) {
  const { forMonth, categories } = useHouseholdData();
  const { all, spending, notSpending } = forMonth(month);

  return (
    <div className="flex flex-col gap-7 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
      <div className="contents lg:col-span-7 lg:flex lg:flex-col lg:gap-8">
        <div className="order-1 lg:order-none">
          <AllowanceNote month={month} budget={budget} spending={spending} />
        </div>
        <div className="order-3 lg:order-none">
          <WhereItWent
            categories={categories}
            spending={spending}
            pace={pacePct(monthProgress(month))}
            onSelectCategory={onSelectCategory}
            onManageCategories={onManageCategories}
          />
        </div>
        <div className="order-5 lg:order-none">
          <BudgetPanel
            budget={budget}
            totalSpent={sumAmounts(spending)}
            notSpendingTotal={sumAmounts(notSpending)}
            month={month}
            onSave={onSaveBudget}
            onAddExtra={onAddExtra}
            onRemoveExtra={onRemoveExtra}
          />
        </div>
      </div>

      <div className="contents lg:col-span-5 lg:flex lg:flex-col lg:gap-8 lg:sticky lg:top-20">
        <div className="order-2 lg:order-none">
          <QuickAddForm month={month} />
        </div>
        <div className="order-4 lg:order-none">
          <Latest expenses={all} onSelectCategory={onSelectCategory} onShowAll={onShowTransactions} />
        </div>
      </div>
    </div>
  );
}
