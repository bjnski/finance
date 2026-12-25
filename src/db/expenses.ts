import {
  addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc,
} from 'firebase/firestore';
import { auth, firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import type { Expense } from '@/db/types';

// Writes for expenses. Reading goes through HouseholdDataProvider, so
// components don't each open their own listener.

const expensesCol = () => collection(firestore, 'households', HOUSEHOLD_ID, 'expenses');

export type NewExpense = Pick<Expense, 'amount' | 'categoryId' | 'description' | 'date'>
  & Partial<Pick<Expense, 'shopId' | 'bankRef'>>;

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

export async function updateExpense(id: string, data: Partial<Omit<Expense, 'id' | 'month'>>) {
  const updates: Partial<Expense> = { ...data };
  if (data.date) updates.month = data.date.slice(0, 7);
  await updateDoc(doc(expensesCol(), id), updates);
}

export async function deleteExpense(id: string) {
  await deleteDoc(doc(expensesCol(), id));
}
