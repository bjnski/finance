import { useEffect, useMemo, useState } from 'react';
import { addDoc, deleteDoc, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { householdCol } from '@/db/householdRef';
import type { Expense, SavingsAccount } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { useExchangeRates } from '@/hooks/useExchangeRates';
import { savingsBalances, startFor, type SavingsBalance } from '@/utils/savings';
import { todayISO } from '@/utils/format';

const col = () => householdCol('savingsAccounts');

export type NewSavingsAccount = Pick<SavingsAccount, 'name' | 'currency'> & { balance: number };

// The household's savings accounts with their balances, and their writes.
// Balances count every entry ever put into an account, so this listens to
// those entries alone, beyond the months the rest of the app has loaded.
export function useSavingsAccounts() {
  const { savingsAccounts } = useHouseholdData();
  const { rates } = useExchangeRates();
  const [deposits, setDeposits] = useState<Expense[] | null>(null);

  useEffect(() => onSnapshot(
    query(householdCol('expenses'), where('savingsAccountId', '>', '')),
    (snap) => setDeposits(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense))),
    (err) => { console.error('Couldn’t load the savings deposits', err); setDeposits([]); },
  ), []);

  const balances: SavingsBalance[] = useMemo(
    () => savingsBalances(savingsAccounts, deposits ?? [], rates),
    [savingsAccounts, deposits, rates],
  );

  async function addSavingsAccount({ name, currency, balance }: NewSavingsAccount): Promise<string> {
    const ref = await addDoc(col(), { name: name.trim(), currency, startBalance: balance, since: todayISO(), createdAt: serverTimestamp() });
    return ref.id;
  }

  /** Renames the account, or sets what's in it now. */
  async function updateSavingsAccount(b: SavingsBalance, patch: { name?: string; balance?: number }) {
    await updateDoc(doc(col(), b.account.id!), {
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.balance !== undefined ? { startBalance: startFor(patch.balance, b.added, b.account.currency) } : {}),
    });
  }

  /** The entries put into it stay, as savings in no account. */
  async function removeSavingsAccount(id: string) {
    await deleteDoc(doc(col(), id));
  }

  return { savingsAccounts, balances, loading: deposits === null, addSavingsAccount, updateSavingsAccount, removeSavingsAccount };
}
