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
import { CardBoard } from './arrange/CardBoard';
import { t } from '@/i18n/t';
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
        <PhoneHome month={month} budget={budget} onNavigate={onNavigate} onOpenBudget={setOpenBudget} onSelectCategory={onSelectCategory} />
      </div>
      <div className="hidden lg:block">
        {/* The budget rings always lead; only the cards under them move. */}
        <div className="mb-4">
          <BudgetRings month={month} budget={budget} spending={spending} onOpen={setOpenBudget} onOpenBudgets={() => onNavigate('budgets')} />
        </div>
        <CardBoard screen="overview" layout="grid" cards={[
          { id: 'left', label: t('Money left'), node: <MoneyLeftCard month={month} budget={budget} onOpen={() => onNavigate('accounts')} /> },
          { id: 'cashflow', label: t('Cash flow'), node: <CashFlow month={month} invested={sumAmounts(notSpending)} onOpen={() => onNavigate('cashflow')} onShowInvested={onShowInvested} /> },
          {
            id: 'expenses', label: t('Expenses'), node: (
              <SpendingDonut
                month={month} spending={spending} previousTotal={sumAmounts(forMonth(prevMonth(month)).spending)}
                categoryName={categoryName} onSelectCategory={onSelectCategory} onOpen={() => onNavigate('analysis')}
              />
            ),
          },
          { id: 'income', label: t('Income'), node: <IncomeCard month={month} budget={budget} onOpen={() => onNavigate('budgets')} /> },
          { id: 'allowance', label: t('To spend a day'), node: <AllowanceNote month={month} budget={budget} spending={spending} onOpen={() => onNavigate('budgets')} /> },
          { id: 'latest', label: t('Latest'), node: <Latest month={month} expenses={all} budget={budget} onShowAll={() => onNavigate('transactions')} /> },
        ]} />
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
