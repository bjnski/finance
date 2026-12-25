import { SummaryCards } from './SummaryCards';
import { SpendingChart } from './SpendingChart';
import { QuickAddForm } from './QuickAddForm';
import { CategoryBudgets } from './CategoryBudgets';
import { useHouseholdData } from '@/context/householdDataContext';
import { sumAmounts } from '@/utils/aggregate';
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
  const expenses = forMonth(month).all;
  const totalSpent = sumAmounts(expenses);

  return (
    <div className="space-y-8">
      <SummaryCards budget={budget} totalSpent={totalSpent} month={month} onSave={onSaveBudget} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
        <div className="space-y-6 lg:space-y-8">
          <div className="bg-white border border-rule rounded-lg p-5">
            <SpendingChart
              expenses={expenses}
              categories={categories}
              onSelectCategory={onSelectCategory}
            />
          </div>
          <CategoryBudgets
            categories={categories}
            expenses={expenses}
            onSelectCategory={onSelectCategory}
            onManageCategories={onManageCategories}
          />
        </div>
        <QuickAddForm month={month} />
      </div>
    </div>
  );
}
