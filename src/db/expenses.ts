import {
  addDoc, collection, deleteDoc, deleteField, doc, serverTimestamp, updateDoc,
} from 'firebase/firestore';
import { commitInChunks } from '@/db/batch';
import { auth, firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import type { Expense } from '@/db/types';

// Writes for expenses. Reading goes through HouseholdDataProvider, so
// components don't each open their own listener.

const expensesCol = () => collection(firestore, 'households', HOUSEHOLD_ID, 'expenses');

export type NewExpense = Pick<Expense, 'amount' | 'categoryId' | 'description' | 'date'>
  & Partial<Pick<Expense, 'shopId' | 'bankRef' | 'accountId'>>;

export async function addExpense(data: NewExpense) {
  const user = auth.currentUser;
  await addDoc(expensesCol(), {
    ...data,
    month: data.date.slice(0, 7),
    createdBy: user?.uid ?? null,
    createdByName: user?.displayName ?? user?.email ?? null,
    createdAt: serverTimestamp(),
  });
}

/** Changes an entry; `original: null` drops what it was paid in another currency (its amount was changed in denars). */
export async function updateExpense(id: string, data: Partial<Omit<Expense, 'id' | 'month' | 'original'>> & { original?: Expense['original'] | null }) {
  const { original, ...rest } = data;
  const updates: Record<string, unknown> = { ...rest };
  if (data.date) updates.month = data.date.slice(0, 7);
  if (original === null) updates.original = deleteField();
  else if (original) updates.original = original;
  await updateDoc(doc(expensesCol(), id), updates);
}

export async function deleteExpense(id: string) {
  await deleteDoc(doc(expensesCol(), id));
}

/** Sets who paid each entry; `null` makes it shared (paid from no one account). */
export async function setPaidFrom(changes: { id: string; accountId: string | null }[]) {
  await commitInChunks(changes.map(({ id, accountId }) =>
    (batch) => batch.update(doc(expensesCol(), id), { accountId: accountId ?? deleteField() })));
}
