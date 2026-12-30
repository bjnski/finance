import { useAccounts } from '@/hooks/useAccounts';
import type { MonthBudget } from '@/hooks/useMonthBudget';
import type { Account } from '@/db/types';
import { useToast } from '@/components/ui/toastContext';
import { useHouseholdData } from '@/context/householdDataContext';
import { auth } from '@/db/firebase';
import { householdPeople } from '@/utils/accounts';
import type { PaySave } from './AccountForms';

export type AccountBudgetActions = Pick<MonthBudget, 'saveAccountPay'>;

// Account changes that touch both the account and this month's budget, each
// reporting a failure as a toast. Used by Budgets and by Accounts.
export function useAccountActions(actions: AccountBudgetActions) {
  const { accounts, mine, addAccount, updateAccount, removeAccount } = useAccounts();
  const notify = useToast();
  const { expenses, profiles } = useHouseholdData();
  const me = auth.currentUser;
  const people = householdPeople(me ? { uid: me.uid, name: me.displayName ?? me.email ?? 'Me' } : null, expenses, profiles);
  const fail = (what: string) => (err: unknown) => { console.error(`Failed to ${what}`, err); notify(`Couldn’t ${what}`, 'danger'); };

  /** This month's pay; `forFuture` also makes it the account's usual pay. */
  function savePay(account: Account, v: PaySave) {
    actions.saveAccountPay(account.id!, v.pay).catch(fail('save the pay'));
    const owner = v.ownerUid !== (account.ownerUid ?? null);
    if (v.forFuture || v.name !== account.name || owner) {
      updateAccount(account.id!, {
        name: v.name, ...(v.forFuture ? { pay: v.pay } : {}), ...(owner ? { ownerUid: v.ownerUid } : {}),
      }).catch(fail('update the account'));
    }
  }

  /** Sign-ins an account can belong to: anyone not already owning another account. */
  function peopleFor(account: Account): Map<string, string> {
    const taken = new Set(accounts.filter((a) => a.id !== account.id && a.ownerUid).map((a) => a.ownerUid));
    return new Map([...people].filter(([uid]) => !taken.has(uid)));
  }

  async function create(v: { name: string; pay: number; isMine: boolean }) {
    try {
      const id = await addAccount(v.name, v.pay, v.isMine);
      await actions.saveAccountPay(id, v.pay);
      notify(`Added ${v.name}’s account`);
    } catch (err) { fail('add the account')(err); }
  }

  /** Takes the pay out of this month; earlier months keep it. */
  function remove(account: Account) {
    Promise.all([actions.saveAccountPay(account.id!, null), removeAccount(account.id!)]).catch(fail('remove the account'));
  }

  return { accounts, mine, savePay, peopleFor, create, remove, fail };
}
