import { householdCol, householdDoc } from '@/db/householdRef';
import { deleteField, doc, serverTimestamp, type WriteBatch } from 'firebase/firestore';
import { commitInChunks } from '@/db/batch';
import { auth } from '@/db/firebase';
import { noteExpenseWrite } from '@/db/expenseSync';
import type { Expense } from '@/db/types';

// Every write to an entry goes through here. Each one stamps `updatedAt` with
// the server's time and each deletion leaves a marker, so other devices can
// ask for just what changed (see expenseSync). The security rules refuse
// writes that don't. Reading goes through useExpenses / HouseholdDataProvider.

const expensesCol = () => householdCol('expenses');
const expenseRef = (id: string) => doc(expensesCol(), id);

/** A new entry's id. */
export const newExpenseId = () => doc(expensesCol()).id;

/** Saves a whole entry (new, or replacing one). */
export function putExpense(batch: WriteBatch, id: string, data: Record<string, unknown>) {
  const full = { ...data, updatedAt: serverTimestamp() };
  batch.set(expenseRef(id), full);
  noteExpenseWrite(id, { set: full });
}

/** Changes some of an entry's fields (`deleteField()` takes one away). */
export function patchExpense(batch: WriteBatch, id: string, data: Record<string, unknown>) {
  const update = { ...data, updatedAt: serverTimestamp() };
  batch.update(expenseRef(id), update);
  noteExpenseWrite(id, { update });
}

/** Deletes an entry and leaves the marker other devices learn of it by. Two writes. */
export function removeExpense(batch: WriteBatch, id: string) {
  batch.delete(expenseRef(id));
  batch.set(householdDoc('deletions', id), { deletedAt: serverTimestamp() });
  noteExpenseWrite(id, 'delete');
}

export type NewExpense = Pick<Expense, 'amount' | 'categoryId' | 'description' | 'date'>
  & Partial<Pick<Expense, 'shopId' | 'bankRef' | 'accountId' | 'savingsAccountId' | 'original'>>;

export async function addExpense(data: NewExpense) {
  const user = auth.currentUser;
  await commitInChunks([(b) => putExpense(b, newExpenseId(), {
    ...data,
    month: data.date.slice(0, 7),
    createdBy: user?.uid ?? null,
    createdByName: user?.displayName ?? user?.email ?? null,
    createdAt: serverTimestamp(),
  })]);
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
  await commitInChunks([(b) => patchExpense(b, id, updates)]);
}

export async function deleteExpense(id: string) {
  await commitInChunks([(b) => removeExpense(b, id)]);
}

/** Sets who paid each entry; `null` makes it shared (paid from no one account). */
export async function setPaidFrom(changes: { id: string; accountId: string | null }[]) {
  await commitInChunks(changes.map(({ id, accountId }) =>
    (batch) => patchExpense(batch, id, { accountId: accountId ?? deleteField() })));
}
