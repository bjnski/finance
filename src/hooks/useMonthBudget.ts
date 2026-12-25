import { useState, useEffect } from 'react';
import { doc, onSnapshot, setDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { auth, firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import type { Budget, ExtraIncome } from '@/db/types';

export function useMonthBudget(month: string) {
  const [budget, setBudget] = useState<Budget | null | undefined>(undefined);

  useEffect(() => {
    const ref = doc(firestore, 'households', HOUSEHOLD_ID, 'budgets', month);
    return onSnapshot(ref, (snap) => {
      setBudget(snap.exists() ? ({ id: snap.id, ...snap.data() } as Budget) : null);
    });
  }, [month]);

  const ref = () => doc(firestore, 'households', HOUSEHOLD_ID, 'budgets', month);

  // Merge, so editing income or goal keeps the month's extras.
  async function saveBudget(income: number, savingsGoal: number) {
    await setDoc(ref(), { income, savingsGoal }, { merge: true });
  }

  async function addExtra(amount: number, note: string) {
    const user = auth.currentUser;
    const extra: ExtraIncome = {
      id: crypto.randomUUID(),
      amount: Math.round(amount),
      note: note.trim().slice(0, 100) || 'Extra income',
      ...(user ? { addedBy: user.displayName ?? user.email ?? undefined } : {}),
    };
    await updateDoc(ref(), { extras: arrayUnion(JSON.parse(JSON.stringify(extra))) });
  }

  async function removeExtra(id: string) {
    await updateDoc(ref(), { extras: (budget?.extras ?? []).filter((x) => x.id !== id) });
  }

  return { budget, saveBudget, addExtra, removeExtra };
}
