import { useMemo } from 'react';
import type { Budget } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { accountBalances, leftByDay } from '@/utils/accounts';
import { monthProgress } from '@/utils/analysis';
import { formatMKD, formatMonthHeading } from '@/utils/format';
import { Panel } from '@/components/ui/Panel';
import { BigAmount } from '@/components/ui/BigAmount';
import { LeftChart } from '@/components/accounts/LeftChart';
import { t } from '@/i18n/t';

// What's left of the month's money across the accounts, day by day.
export function MoneyLeftCard({ month, budget, onOpen }: { month: string; budget: Budget; onOpen: () => void }) {
  const { accounts, forMonth, kindOf } = useHouseholdData();
  const { all } = forMonth(month);
  const { total } = useMemo(() => accountBalances(budget, accounts, all, kindOf), [budget, accounts, all, kindOf]);
  const progress = monthProgress(month);
  const points = useMemo(
    () => leftByDay(total.income, all, kindOf, progress.days, progress.isFuture ? 0 : progress.day),
    [total.income, all, kindOf, progress.days, progress.isFuture, progress.day],
  );
  const out = total.spent + total.saved;
  // The amount paid out is drawn in red, inside the sentence.
  const [before, after] = t('{out} of {income} paid out', { income: formatMKD(total.income) }).split('{out}');

  return (
    <Panel title={t('Money left')} subtitle={formatMonthHeading(month)} onOpen={onOpen} openLabel={t('Money left: open Accounts')}>
      <BigAmount amount={total.left} />
      <p className="money mt-2 text-sm text-fg-muted">
        {before}<span className="font-medium text-danger">↓ {formatMKD(out)}</span>{after}
      </p>
      <div className="mt-4"><LeftChart month={month} points={points} /></div>
    </Panel>
  );
}
