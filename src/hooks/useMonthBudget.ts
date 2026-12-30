import { useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { auth, firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import type { Budget, ExtraIncome, ForeignAmount, Transfer } from '@/db/types';
import { regularIncome } from '@/utils/budget';
import { defaultDateForMonth } from '@/utils/format';
import { DEFAULT_INCOME_CATEGORY, incomeCategoryName } from '@/config/categories';

const MAX_NOTE = 100;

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
  const [budget, setBudget] = useState<Budget | null | undefined>(undefined);

  useEffect(() => {
    const ref = doc(firestore, 'households', HOUSEHOLD_ID, 'budgets', month);
    return onSnapshot(ref, (snap) => {
      setBudget(snap.exists() ? ({ id: snap.id, ...snap.data() } as Budget) : null);
    });
  }, [month]);

  const ref = () => doc(firestore, 'households', HOUSEHOLD_ID, 'budgets', month);

  /** Sets up the month (or overwrites income and goal), keeping any extras. */
  async function createBudget(setup: BudgetSetup) {
    const income = setup.incomes ? withIncomeTotal(setup.incomes) : { income: Math.round(setup.income ?? 0) };
    await setDoc(ref(), { ...income, savingsGoal: Math.round(setup.savingsGoal) }, { merge: true });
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
    const incomes = { ...(budget?.incomes ?? {}) };
    if (pay === null) delete incomes[accountId];
    else incomes[accountId] = Math.round(pay);
    await setDoc(ref(), withIncomeTotal(incomes), { merge: true });
  }

  /** Money in on top of pay: a bonus, a gift, a refund. Without a date it's today, or the 1st for another month. */
  async function addExtra({ amount, note, accountId, categoryId = DEFAULT_INCOME_CATEGORY, date, original }: NewExtra) {
    const user = auth.currentUser;
    const extra: ExtraIncome = {
      id: crypto.randomUUID(),
      amount: Math.round(amount),
      note: note.trim().slice(0, MAX_NOTE) || incomeCategoryName(categoryId),
      categoryId,
      date: date ?? defaultDateForMonth(month),
      ...(user ? { addedBy: user.displayName ?? user.email ?? undefined } : {}),
      ...(accountId ? { accountId } : {}),
      ...(original ? { original } : {}),
    };
    await updateDoc(ref(), { extras: arrayUnion(JSON.parse(JSON.stringify(extra))) });
  }

  async function removeExtra(id: string) {
    await updateDoc(ref(), { extras: (budget?.extras ?? []).filter((x) => x.id !== id) });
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
    await updateDoc(ref(), { transfers: (budget?.transfers ?? []).filter((t) => t.id !== id) });
  }

  return { budget, createBudget, saveSavingsGoal, saveIncome, saveAccountPay, addExtra, removeExtra, addTransfer, removeTransfer };
}

export type MonthBudget = ReturnType<typeof useMonthBudget>;
