import { useState } from 'react';
import { AllowanceNote } from './overview/AllowanceNote';
import { BudgetSheet, type BudgetTarget } from './budgets/BudgetSheet';
import { BudgetRings } from './overview/BudgetRings';
import { CashFlow } from './overview/CashFlow';
import { IncomeCard } from './overview/IncomeCard';
import { MoneyLeftCard } from './overview/MoneyLeftCard';
import { SpendingDonut } from './overview/SpendingDonut';
import { Latest } from './overview/Latest';
import { PhoneHome } from './overview/PhoneHome';
import { useHouseholdData } from '@/context/householdDataContext';
import { sumAmounts } from '@/utils/aggregate';
import { prevMonth } from '@/utils/format';
import type { Budget } from '@/db/types';
import type { View } from '@/navigation';

interface DashboardProps {
  month: string;
  budget: Budget;
  onSelectCategory: (id: string) => void;
  onNavigate: (view: View) => void;
  /** Opens Transactions showing only investments. */
  onShowInvested: () => void;
}

// The Overview. On wide screens: the budgets as rings, then cards for money
// left, cash flow, expenses and income, then today's allowance and the latest
// entries; each card opens the screen with the full story. On phones: the
// home screen (PhoneHome).
export function Dashboard({ month, budget, onSelectCategory, onNavigate, onShowInvested }: DashboardProps) {
  const { forMonth, categoryName } = useHouseholdData();
  const { all, spending, notSpending } = forMonth(month);
  const [openBudget, setOpenBudget] = useState<BudgetTarget | null>(null);

  return (
    <>
      <div className="lg:hidden">
        <PhoneHome month={month} budget={budget} onNavigate={onNavigate} onOpenBudget={setOpenBudget} />
      </div>
      <div className="hidden space-y-4 lg:block">
        <BudgetRings month={month} budget={budget} spending={spending} onOpen={setOpenBudget} onOpenBudgets={() => onNavigate('budgets')} />
        <div className="grid grid-cols-2 gap-4">
          <MoneyLeftCard month={month} budget={budget} onOpen={() => onNavigate('accounts')} />
          <CashFlow month={month} invested={sumAmounts(notSpending)} onOpen={() => onNavigate('cashflow')} onShowInvested={onShowInvested} />
          <SpendingDonut
            month={month} spending={spending} previousTotal={sumAmounts(forMonth(prevMonth(month)).spending)}
            categoryName={categoryName} onSelectCategory={onSelectCategory} onOpen={() => onNavigate('analysis')}
          />
          <IncomeCard month={month} budget={budget} onOpen={() => onNavigate('budgets')} />
          <AllowanceNote month={month} budget={budget} spending={spending} onOpen={() => onNavigate('budgets')} />
          <Latest month={month} expenses={all} budget={budget} onShowAll={() => onNavigate('transactions')} />
        </div>
      </div>
      {openBudget && (
        <BudgetSheet
          target={openBudget} month={month} budget={budget} onClose={() => setOpenBudget(null)}
          onEditBudget={() => { setOpenBudget(null); onNavigate('budgets'); }}
        />
      )}
    </>
  );
}
