import { arrayRemove, arrayUnion, deleteField, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { householdDoc } from '@/db/householdRef';
import type { Budget, ExtraIncome, Transfer } from '@/db/types';
import { regularIncome } from '@/utils/budget';

// Changing money in and transfers on a month's budget, whichever month it is.
// Extras and transfers are lists on the month. A change takes out the item
// exactly as it was saved and puts the new one in, in one write, so an item
// someone else added or changed meanwhile is left alone (also when the change
// was made offline and is sent later).

const budgetRef = (month: string) => householdDoc('budgets', month);

/** Firestore refuses `undefined`: a field left empty is dropped instead. */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

type ListField = 'extras' | 'transfers';

/** Replaces (or, without `next`, removes) the item with this id in a month's list. */
function changeItem<T extends { id: string }>(month: string, field: ListField, saved: readonly T[], id: string, next?: T) {
  const before = saved.find((x) => x.id === id);
  const batch = writeBatch(firestore);
  if (before) batch.update(budgetRef(month), { [field]: arrayRemove(before) });
  if (next) batch.update(budgetRef(month), { [field]: arrayUnion(plain(next)) });
  return batch.commit();
}

export const saveExtra = (month: string, extras: readonly ExtraIncome[], next: ExtraIncome) =>
  changeItem(month, 'extras', extras, next.id, next);

export const deleteExtra = (month: string, extras: readonly ExtraIncome[], id: string) =>
  changeItem(month, 'extras', extras, id);

export const saveTransfer = (month: string, transfers: readonly Transfer[], next: Transfer) =>
  changeItem(month, 'transfers', transfers, next.id, next);

export const deleteTransfer = (month: string, transfers: readonly Transfer[], id: string) =>
  changeItem(month, 'transfers', transfers, id);

/** Marks a recurring payment as skipped for the month, or expected again. */
export const setRecurringSkipped = (month: string, key: string, skipped: boolean) =>
  updateDoc(budgetRef(month), { skippedRecurring: skipped ? arrayUnion(key) : arrayRemove(key) });

/**
 * An account's pay for the month, or the one sum when pay isn't split by
 * account; null takes the account's pay out. Only that account's pay is
 * written, so two people changing different accounts don't overwrite each
 * other. The month's total follows.
 */
export function savePay(month: string, budget: Pick<Budget, 'incomes'> | null | undefined, accountId: string | undefined, amount: number | null) {
  if (!accountId) return setDoc(budgetRef(month), { income: Math.round(amount ?? 0) }, { merge: true });
  const incomes = { ...(budget?.incomes ?? {}) };
  if (amount === null) delete incomes[accountId];
  else incomes[accountId] = Math.round(amount);
  return setDoc(budgetRef(month), {
    incomes: { [accountId]: amount === null ? deleteField() : Math.round(amount) },
    income: regularIncome({ income: 0, incomes }),
  }, { merge: true });
}
