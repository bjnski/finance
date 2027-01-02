import {
  addDoc, updateDoc, deleteDoc, deleteField, writeBatch,
} from 'firebase/firestore';
import { firestore } from '@/db/firebase';
import { householdCol, householdDoc } from '@/db/householdRef';
import { DEFAULT_INCOME_CATEGORIES, FALLBACK_CATEGORY } from '@/config/categories';
import type { Category, CategoryKind } from '@/db/types';
import type { LimitSetting } from '@/utils/budget';
import { commitInChunks, type BatchOp } from '@/db/batch';
import { currentExpenses } from '@/db/expenseSync';
import { patchExpense } from '@/db/expenses';
import { GraphWrite } from '@/db/graphStore';
import { useHouseholdData } from '@/context/householdDataContext';

const categoryDoc = (id: string) => householdDoc('categories', id);

// The household's categories (from the shared listener) and their writes.
export function useCategories() {
  const { categories, categoryById, categoryName, incomeCategories, incomeCategoriesSaved, graph } = useHouseholdData();
  const isIncome = (id: string) => incomeCategories.some((c) => c.id === id);

  // Income categories are shown from the defaults until the household changes
  // one; then the defaults are saved first, under their fixed ids, so income
  // already filed under them keeps its category.
  async function saveDefaultIncomeCategories() {
    if (incomeCategoriesSaved) return;
    const batch = writeBatch(firestore);
    for (const c of DEFAULT_INCOME_CATEGORIES) batch.set(categoryDoc(c.id), { name: c.name, isDefault: true, kind: 'income' });
    await batch.commit();
  }

  async function addCategory(name: string, kind: CategoryKind = 'spending'): Promise<string> {
    if (kind === 'income') await saveDefaultIncomeCategories();
    const ref = await addDoc(householdCol('categories'), {
      name: name.trim(),
      isDefault: false,
      ...(kind !== 'spending' ? { kind } : {}),
    });
    return ref.id;
  }

  /** Savings categories hold money put aside: counted as saved, not spent. */
  async function setCategoryKind(id: string, kind: Exclude<CategoryKind, 'income'>) {
    await updateDoc(categoryDoc(id), {
      kind: kind === 'savings' ? kind : deleteField(),
    });
  }

  /** Sets the icon and colour picked by hand; a part left out comes from the name again. */
  async function setCategoryLook(id: string, look: { icon?: string; colorSlot?: number }) {
    if (isIncome(id)) await saveDefaultIncomeCategories();
    await updateDoc(categoryDoc(id), {
      icon: look.icon ?? deleteField(),
      colorSlot: look.colorSlot ?? deleteField(),
    });
  }

  async function renameCategory(id: string, name: string) {
    if (isIncome(id)) await saveDefaultIncomeCategories();
    await updateDoc(categoryDoc(id), { name: name.trim() });
  }

  // Sets a limit as an amount or a percentage (clearing the other), or removes it.
  async function setCategoryLimit(id: string, limit: LimitSetting | null) {
    await updateDoc(categoryDoc(id), {
      monthlyLimit: limit?.kind === 'amount' ? Math.round(limit.amount) : deleteField(),
      limitPercent: limit?.kind === 'percent' ? limit.percent : deleteField(),
    });
  }

  async function deleteCategory(id: string) {
    // Income keeps the id of a deleted category, and is counted as Other.
    if (isIncome(id)) {
      await saveDefaultIncomeCategories();
      await deleteDoc(categoryDoc(id));
      return;
    }
    const other = categories.find((c) => (c.storedName ?? c.name) === FALLBACK_CATEGORY);
    if (other?.id && other.id !== id) {
      const otherId = other.id;
      const expenses = (await currentExpenses()).filter((e) => e.categoryId === id);
      // Expenses and the shops/chains filed under this category move to "Other".
      const g = new GraphWrite();
      for (const e of graph.edgesTouching(id)) {
        if (e.rel === 'IN_CATEGORY' && e.to === id) g.putEdge(e.id, { from: e.from, rel: e.rel, to: otherId });
      }
      const ops: BatchOp[] = expenses.map((e) => (b) => patchExpense(b, e.id!, { categoryId: otherId }));
      if (!g.isEmpty) ops.push((b) => g.apply(b));
      await commitInChunks(ops);
    }
    await deleteDoc(categoryDoc(id));
  }

  function getCategoryById(id: string): Category | undefined {
    return categoryById.get(id);
  }

  return { categories, incomeCategories, addCategory, renameCategory, setCategoryLook, setCategoryKind, deleteCategory, getCategoryById, categoryName, setCategoryLimit };
}
