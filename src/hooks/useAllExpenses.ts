import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import { commitInChunks } from '@/db/batch';
import type { Expense } from '@/db/types';

const expenses = () => collection(firestore, 'households', HOUSEHOLD_ID, 'expenses');

// Every expense of every month, kept live. Only for screens that need the
// whole history (matching past entries to shops), not for the dashboard.
export function useAllExpenses() {
  const [list, setList] = useState<Expense[] | undefined>(undefined);

  useEffect(() => onSnapshot(expenses(), (snap) => {
    setList(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense)));
  }), []);

  async function updateMany(updates: { id: string; data: Partial<Pick<Expense, 'shopId' | 'categoryId'>> }[]) {
    await commitInChunks(updates.map(({ id, data }) => (b) => b.update(doc(expenses(), id), data)));
  }

  return { expenses: list ?? [], loading: list === undefined, updateMany };
}
