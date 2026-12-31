import { arrayRemove, arrayUnion, updateDoc } from 'firebase/firestore';
import { householdDoc } from '@/db/householdRef';
import type { Budget, ExtraIncome, Transfer } from '@/db/types';
import { regularIncome } from '@/utils/budget';

// Changing money in and transfers on a month's budget, whichever month it is.
// Extras and transfers are lists on the month: a change writes the list back
// with that one item replaced or taken out.

const budgetRef = (month: string) => householdDoc('budgets', month);

/** Firestore refuses `undefined`: a field left empty is dropped instead. */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const replaced = <T extends { id: string }>(list: readonly T[], next: T) => list.map((x) => (x.id === next.id ? plain(next) : x));

export const saveExtra = (month: string, extras: readonly ExtraIncome[], next: ExtraIncome) =>
  updateDoc(budgetRef(month), { extras: replaced(extras, next) });

export const deleteExtra = (month: string, extras: readonly ExtraIncome[], id: string) =>
  updateDoc(budgetRef(month), { extras: extras.filter((x) => x.id !== id) });

export const saveTransfer = (month: string, transfers: readonly Transfer[], next: Transfer) =>
  updateDoc(budgetRef(month), { transfers: replaced(transfers, next) });

export const deleteTransfer = (month: string, transfers: readonly Transfer[], id: string) =>
  updateDoc(budgetRef(month), { transfers: transfers.filter((x) => x.id !== id) });

/** Marks a recurring payment as skipped for the month, or expected again. */
export const setRecurringSkipped = (month: string, key: string, skipped: boolean) =>
  updateDoc(budgetRef(month), { skippedRecurring: skipped ? arrayUnion(key) : arrayRemove(key) });

/**
 * An account's pay for the month, or the one sum when pay isn't split by
 * account; null takes the account's pay out. The month's total follows.
 */
export function savePay(month: string, budget: Pick<Budget, 'incomes'>, accountId: string | undefined, amount: number | null) {
  if (!accountId) return updateDoc(budgetRef(month), { income: Math.round(amount ?? 0) });
  const incomes = { ...(budget.incomes ?? {}) };
  if (amount === null) delete incomes[accountId];
  else incomes[accountId] = Math.round(amount);
  return updateDoc(budgetRef(month), { incomes, income: regularIncome({ income: 0, incomes }) });
}
