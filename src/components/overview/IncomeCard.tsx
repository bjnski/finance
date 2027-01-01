import type { Budget } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { incomeByAccount, regularIncome, totalIncome } from '@/utils/budget';
import { formatNumber, prevMonth, formatMonthHeading } from '@/utils/format';
import { sumAmounts } from '@/utils/aggregate';
import { Panel } from '@/components/ui/Panel';
import { BigAmount } from '@/components/ui/BigAmount';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { VsLastMonth } from './VsLastMonth';
import { t } from '@/i18n/t';

interface Source { key: string; name: string; note: string; amount: number; person: boolean }

// The month's income, against last month, and where it came from: each
// account's pay and extras, and shared extras.
export function IncomeCard({ month, budget, onOpen }: { month: string; budget: Budget; onOpen: () => void }) {
  const { accounts, budgets } = useHouseholdData();
  const income = totalIncome(budget);
  const before = budgets[prevMonth(month)];
  const split = incomeByAccount(budget, accounts);

  const sources: Source[] = accounts.length > 0
    ? split.accounts.map(({ account, pay, extras, total }) => ({
      key: account.id!, name: account.name, amount: total, person: true,
      note: extras.length ? t('Pay {pay}, extras {extras}', { pay: formatNumber(pay), extras: formatNumber(total - pay) }) : t('Pay'),
    }))
    : [{ key: 'pay', name: t('Pay'), note: t('Regular income'), amount: regularIncome(budget), person: false }];
  if (split.household.length) {
    sources.push({ key: 'shared', name: t('Shared extras'), note: split.household.map((x) => x.note).filter(Boolean).join(', '), amount: sumAmounts(split.household), person: false });
  }

  return (
    <Panel title={t('Income')} subtitle={formatMonthHeading(month)} onOpen={onOpen} openLabel={t('Income: open Budgets')}>
      <BigAmount amount={income} />
      <VsLastMonth month={month} current={income} previous={before ? totalIncome(before) : 0} upIsGood />
      <ul className="mt-5 space-y-3.5">
        {sources.map((s) => (
          <li key={s.key} className="flex items-center gap-3">
            {s.person ? <Avatar name={s.name} /> : (
              <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-success/15 text-success"><Icon name="banknote" className="size-5" /></span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium text-fg">{s.name}</span>
                <span className="fig font-semibold text-success">+{formatNumber(s.amount)}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-raised">
                <div className="h-full rounded-full bg-success" style={{ width: `${income > 0 ? (s.amount / income) * 100 : 0}%` }} />
              </div>
              <p className={`mt-1 truncate text-xs text-fg-muted ${s.person ? 'money' : ''}`}>{s.note}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
