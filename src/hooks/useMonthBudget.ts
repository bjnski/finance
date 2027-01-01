import { householdDoc } from '@/db/householdRef';
import { useState, useEffect } from 'react';
import { onSnapshot, runTransaction, setDoc, updateDoc, arrayUnion } from 'firebase/firestore';

import { auth, firestore } from '@/db/firebase';
import { deleteExtra, deleteTransfer, savePay } from '@/db/monthMoney';
import type { Budget, ExtraIncome, ForeignAmount, Transfer } from '@/db/types';
import { regularIncome } from '@/utils/budget';
import { defaultDateForMonth } from '@/utils/format';
import { DEFAULT_INCOME_CATEGORY } from '@/config/categories';

export const MAX_NOTE = 100;

/** A new month's budget: each account's pay (or one income) and the savings goal. */
export interface BudgetSetup {
  incomes?: Record<string, number>;
  income?: number;
  savingsGoal: number;
}

// The writes keep `income` equal to the accounts' pay added up, so a copy of
// the app from before accounts still shows the right total.
const withIncomeTotal = (incomes: Record<string, number>) => ({ incomes, income: regularIncome({ income: 0, incomes }) });

/** Money in on top of pay. Without a category it's Extra income; without a date, today (or the 1st of another month). */
export interface NewExtra {
  amount: number; // in denars
  note: string;
  accountId?: string;
  categoryId?: string;
  date?: string;
  original?: ForeignAmount;
}

/** Money moved between two accounts; '' for the shared pot. */
export interface NewTransfer {
  amount: number; // in denars
  fromAccountId: string;
  toAccountId: string;
  date: string;
  note: string;
  original?: ForeignAmount;
}

export function useMonthBudget(month: string) {
  // Kept with its month, so another month shows as loading until its own budget arrives.
  const [loaded, setLoaded] = useState<{ month: string; budget: Budget | null; failed?: boolean } | undefined>(undefined);
  const mine = loaded?.month === month ? loaded : undefined;
  const budget = mine && !mine.failed ? mine.budget : undefined;
  const loadFailed = !!mine?.failed;

  useEffect(() => {
    const ref = householdDoc('budgets', month);
    return onSnapshot(ref, { includeMetadataChanges: true }, (snap) => {
      // "No budget" from this device's offline copy only means it hasn't heard
      // from the server yet: wait, rather than ask to set up a month that has one.
      if (!snap.exists() && snap.metadata.fromCache && navigator.onLine) return;
      setLoaded({ month, budget: snap.exists() ? ({ id: snap.id, ...snap.data() } as Budget) : null });
    }, (err) => {
      console.error(`Could not load the budget for ${month}`, err);
      setLoaded({ month, budget: null, failed: true });
    });
  }, [month]);

  const ref = () => householdDoc('budgets', month);

  /** Sets up the month (or overwrites income and goal), keeping any extras. */
  async function createBudget(setup: BudgetSetup) {
    const income = setup.incomes ? withIncomeTotal(setup.incomes) : { income: Math.round(setup.income ?? 0) };
    const target = ref();
    // Saved straight to the server and waited for, not queued: a refused
    // save then fails here, in this tab, with its reason, instead of showing
    // the month for a moment and silently taking it back.
    await runTransaction(firestore, async (tx) => {
      await tx.get(target);
      tx.set(target, { ...income, savingsGoal: Math.round(setup.savingsGoal) }, { merge: true });
    });
  }

  async function saveSavingsGoal(savingsGoal: number) {
    await setDoc(ref(), { savingsGoal: Math.round(savingsGoal) }, { merge: true });
  }

  /** The month's single income, for a household without accounts. */
  async function saveIncome(income: number) {
    await setDoc(ref(), { income: Math.round(income) }, { merge: true });
  }

  /** One account's pay this month; null takes the account out of the month. */
  async function saveAccountPay(accountId: string, pay: number | null) {
    await savePay(month, budget, accountId, pay);
  }

  /** Money in on top of pay: a bonus, a gift, a refund. Without a date it's today, or the 1st for another month. */
  async function addExtra({ amount, note, accountId, categoryId = DEFAULT_INCOME_CATEGORY, date, original }: NewExtra) {
    const user = auth.currentUser;
    const extra: ExtraIncome = {
      id: crypto.randomUUID(),
      amount: Math.round(amount),
      note: note.trim().slice(0, MAX_NOTE),
      categoryId,
      date: date ?? defaultDateForMonth(month),
      ...(user ? { addedBy: user.displayName ?? user.email ?? undefined } : {}),
      ...(accountId ? { accountId } : {}),
      ...(original ? { original } : {}),
    };
    await updateDoc(ref(), { extras: arrayUnion(JSON.parse(JSON.stringify(extra))) });
  }

  async function removeExtra(id: string) {
    await deleteExtra(month, budget?.extras ?? [], id);
  }

  /** Moves money between two accounts ('' for the shared pot) on a day of this month. */
  async function addTransfer({ amount, fromAccountId, toAccountId, date, note, original }: NewTransfer) {
    const user = auth.currentUser;
    const transfer: Transfer = {
      id: crypto.randomUUID(),
      amount: Math.round(amount),
      date,
      ...(fromAccountId ? { fromAccountId } : {}),
      ...(toAccountId ? { toAccountId } : {}),
      ...(note.trim() ? { note: note.trim().slice(0, MAX_NOTE) } : {}),
      ...(user ? { addedBy: user.displayName ?? user.email ?? undefined } : {}),
      ...(original ? { original } : {}),
    };
    await updateDoc(ref(), { transfers: arrayUnion(JSON.parse(JSON.stringify(transfer))) });
  }

  async function removeTransfer(id: string) {
    await deleteTransfer(month, budget?.transfers ?? [], id);
  }

  return { budget, loadFailed, createBudget, saveSavingsGoal, saveIncome, saveAccountPay, addExtra, removeExtra, addTransfer, removeTransfer };
}

export type MonthBudget = ReturnType<typeof useMonthBudget>;
