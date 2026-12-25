import { SummaryCards } from './SummaryCards';
import { SpendingChart } from './SpendingChart';
import { QuickAddForm } from './QuickAddForm';
import { CategoryBudgets } from './CategoryBudgets';
import { useHouseholdData } from '@/context/householdDataContext';
import { sumAmounts } from '@/utils/aggregate';
import { monthProgress, pacePct } from '@/utils/analysis';
import type { Budget } from '@/db/types';

interface DashboardProps {
  month: string;
  budget: Budget;
  onSaveBudget: (income: number, savingsGoal: number) => Promise<void>;
  onSelectCategory: (id: string) => void;
  onManageCategories: () => void;
}

export function Dashboard({ month, budget, onSaveBudget, onSelectCategory, onManageCategories }: DashboardProps) {
  const { forMonth, categories } = useHouseholdData();
  const { spending, notSpending } = forMonth(month);

  // Phones: new entry first (it's what the app is opened for), then the summary,
  // chart and limits. Desktop: summary across the top, chart and limits on the
  // left, new entry on the right.
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
      <div className="order-2 lg:order-1 lg:col-span-2">
        <SummaryCards
          budget={budget}
          totalSpent={sumAmounts(spending)}
          notSpendingTotal={sumAmounts(notSpending)}
          month={month}
          onSave={onSaveBudget}
        />
      </div>

      <div className="order-3 lg:order-2 space-y-6 lg:space-y-8">
        <div className="bg-white border border-rule rounded-lg p-5">
          <SpendingChart expenses={spending} categories={categories} onSelectCategory={onSelectCategory} />
        </div>
        <CategoryBudgets
          categories={categories}
          expenses={spending}
          pace={pacePct(monthProgress(month))}
          onSelectCategory={onSelectCategory}
          onManageCategories={onManageCategories}
        />
      </div>

      <div className="order-1 lg:order-3">
        <QuickAddForm month={month} />
      </div>
    </div>
  );
}
