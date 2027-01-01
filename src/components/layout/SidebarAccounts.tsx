import { useMemo } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { accountBalances, type AccountBalance } from '@/utils/accounts';
import { formatNumber } from '@/utils/format';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { SidebarSection } from './SidebarSection';
import { t } from '@/i18n/t';

// The sidebar's accounts: what's left in each this month, Household first, folding away.
export function SidebarAccounts({ month, onOpen }: { month: string; onOpen: () => void }) {
  const { budgets, accounts, forMonth, kindOf } = useHouseholdData();
  const { all } = forMonth(month);
  const { rows, shared, total } = useMemo(
    () => accountBalances(budgets[month], accounts, all, kindOf),
    [budgets, month, accounts, all, kindOf],
  );
  const amount = (n: number) => <span className={`fig text-sm ${n < 0 ? 'text-danger' : 'text-fg-muted'}`}>{n < 0 ? '−' : ''}{formatNumber(Math.abs(n))}</span>;

  const item = (r: AccountBalance) => (
    <li key={r.key}>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-2.5 rounded-control px-3 py-1.5 text-left hover:bg-raised">
        {r.key === total.key ? <Icon name="wallet" className="size-5 text-accent" />
          : r.account ? <Avatar name={r.name} size="xs" /> : <Icon name="household" className="size-5 text-fg-muted" />}
        <span className={`flex-1 truncate text-sm text-fg ${r.key === total.key ? 'font-semibold' : ''}`}>{r.name}</span>
        {amount(r.left)}
      </button>
    </li>
  );

  return (
    <SidebarSection title={t('Accounts')} whenClosed={<ul className="mt-0.5">{item(total)}</ul>}>
      <ul className="mt-0.5 space-y-0.5">
        {[total, ...rows, ...(shared ? [shared] : [])].map(item)}
        <li>
          <button type="button" onClick={onOpen} className="flex w-full items-center gap-2.5 rounded-control px-3 py-1.5 text-left text-sm text-fg-muted hover:bg-raised hover:text-fg">
            <Icon name="plus" className="size-5" />
            {accounts.length === 0 ? t('Add your accounts') : t('Add an account')}
          </button>
        </li>
      </ul>
    </SidebarSection>
  );
}
