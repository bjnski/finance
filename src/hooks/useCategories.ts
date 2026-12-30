import {
  collection, query, where,
  addDoc, updateDoc, deleteDoc, doc, getDocs, deleteField, type WriteBatch,
} from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { HOUSEHOLD_ID } from '@/config/household';
import { FALLBACK_CATEGORY } from '@/config/categories';
import type { Category, CategoryKind } from '@/db/types';
import type { LimitSetting } from '@/utils/budget';
import { commitInChunks } from '@/db/batch';
import { useHouseholdData } from '@/context/householdDataContext';

// The household's categories (from the shared listener) and their writes.
export function useCategories() {
  const { categories, categoryById, categoryName } = useHouseholdData();

  async function addCategory(name: string, kind: CategoryKind = 'spending'): Promise<string> {
    const ref = await addDoc(collection(firestore, 'households', HOUSEHOLD_ID, 'categories'), {
      name: name.trim(),
      isDefault: false,
      ...(kind === 'savings' ? { kind } : {}),
    });
    return ref.id;
  }

  /** Savings categories hold money put aside: counted as saved, not spent. */
  async function setCategoryKind(id: string, kind: CategoryKind) {
    await updateDoc(doc(firestore, 'households', HOUSEHOLD_ID, 'categories', id), {
      kind: kind === 'savings' ? kind : deleteField(),
    });
  }

  async function renameCategory(id: string, name: string) {
    await updateDoc(doc(firestore, 'households', HOUSEHOLD_ID, 'categories', id), { name: name.trim() });
  }

  // Sets a limit as an amount or a percentage (clearing the other), or removes it.
  async function setCategoryLimit(id: string, limit: LimitSetting | null) {
    await updateDoc(doc(firestore, 'households', HOUSEHOLD_ID, 'categories', id), {
      monthlyLimit: limit?.kind === 'amount' ? Math.round(limit.amount) : deleteField(),
      limitPercent: limit?.kind === 'percent' ? limit.percent : deleteField(),
    });
  }

  async function deleteCategory(id: string) {
    const other = categories.find((c) => c.name === FALLBACK_CATEGORY);
    if (other?.id && other.id !== id) {
      const expensesRef = collection(firestore, 'households', HOUSEHOLD_ID, 'expenses');
      const edgesRef = collection(firestore, 'households', HOUSEHOLD_ID, 'kgEdges');
      const [expenses, edges] = await Promise.all([
        getDocs(query(expensesRef, where('categoryId', '==', id))),
        getDocs(query(edgesRef, where('to', '==', id))),
      ]);
      // Expenses and the shops/chains filed under this category move to "Other".
      await commitInChunks([
        ...expenses.docs.map((d) => (b: WriteBatch) => b.update(d.ref, { categoryId: other.id })),
        ...edges.docs
          .filter((d) => d.data().rel === 'IN_CATEGORY')
          .map((d) => (b: WriteBatch) => b.update(d.ref, { to: other.id })),
      ]);
    }
    await deleteDoc(doc(firestore, 'households', HOUSEHOLD_ID, 'categories', id));
  }

  function getCategoryById(id: string): Category | undefined {
    return categoryById.get(id);
  }

  return { categories, addCategory, renameCategory, setCategoryKind, deleteCategory, getCategoryById, categoryName, setCategoryLimit };
}
