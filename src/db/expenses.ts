import { householdCol } from '@/db/householdRef';
import {
  addDoc, deleteDoc, deleteField, doc, serverTimestamp, updateDoc,
} from 'firebase/firestore';
import { commitInChunks } from '@/db/batch';
import { auth } from '@/db/firebase';
import type { Expense } from '@/db/types';

// Writes for expenses. Reading goes through HouseholdDataProvider, so
// components don't each open their own listener.

const expensesCol = () => householdCol('expenses');

export type NewExpense = Pick<Expense, 'amount' | 'categoryId' | 'description' | 'date'>
  & Partial<Pick<Expense, 'shopId' | 'bankRef' | 'accountId' | 'savingsAccountId' | 'original'>>;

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

/**
 * Changes an entry; `original: null` drops what it was paid in another
 * currency (its amount was changed in denars), `savingsAccountId: null`
 * takes it out of its savings account.
 */
export async function updateExpense(id: string, data: Partial<Omit<Expense, 'id' | 'month' | 'original' | 'savingsAccountId'>> & {
  original?: Expense['original'] | null;
  savingsAccountId?: string | null;
}) {
  const { original, savingsAccountId, ...rest } = data;
  const updates: Record<string, unknown> = { ...rest };
  if (savingsAccountId !== undefined) updates.savingsAccountId = savingsAccountId ?? deleteField();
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
