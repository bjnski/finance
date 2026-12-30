import { describe, expect, it } from 'vitest';
import type { Category } from '@/db/types';
import { makeHouseholdData } from './makeHouseholdData';

const data = (categories: Category[]) => makeHouseholdData({ categories, expensesLoading: false });

describe('income categories', () => {
  const groceries: Category = { id: 'g', name: 'Groceries', isDefault: true };
  const rainyDay: Category = { id: 's', name: 'Rainy day', isDefault: false, kind: 'savings' };

  it('shows the defaults until the household saves its own', () => {
    const d = data([groceries, rainyDay]);
    expect(d.incomeCategoriesSaved).toBe(false);
    expect(d.incomeCategories.map((c) => c.id)).toContain('salary');
    expect(d.incomeCategoryName(undefined)).toBe('Extra income');
  });

  it('keeps them out of the spending and savings list', () => {
    const d = data([groceries, rainyDay, { id: 'salary', name: 'Pay', isDefault: true, kind: 'income' }, { id: 'other', name: 'Other', isDefault: true, kind: 'income' }]);
    expect(d.categories.map((c) => c.id)).toEqual(['g', 's']);
    expect(d.categoryById.has('salary')).toBe(false);
    expect(d.incomeCategoriesSaved).toBe(true);
    expect(d.incomeCategoryName('salary')).toBe('Pay');
  });

  it('counts income from a deleted category as Other', () => {
    const d = data([{ id: 'salary', name: 'Salary', isDefault: true, kind: 'income' }, { id: 'other', name: 'Other', isDefault: true, kind: 'income' }]);
    expect(d.incomeCategoryOf('gifts')).toBe('other');
    expect(d.incomeCategoryName('gifts')).toBe('Other');
  });
});

describe('category looks', () => {
  it('uses what was picked, and the name for the rest', () => {
    const d = makeHouseholdData({ categories: [
      { id: 'g', name: 'Groceries', isDefault: true, icon: 'gift', colorSlot: 2 },
      { id: 'd', name: 'Dining Out', isDefault: true, colorSlot: 1 },
    ], expensesLoading: false });
    expect(d.categoryStyleOf('Groceries')).toEqual({ icon: 'gift', color: 'var(--color-cat-3)' });
    expect(d.categoryStyleOf('groceries').icon).toBe('gift');
    expect(d.categoryStyleOf('Dining Out')).toEqual({ icon: 'utensils', color: 'var(--color-cat-2)' });
    expect(d.categoryStyleOf('Transport').icon).toBe('car');
  });

  it('ignores a pick that is no longer valid', () => {
    const d = makeHouseholdData({ categories: [{ id: 'g', name: 'Groceries', isDefault: true, icon: 'nope', colorSlot: 40 }], expensesLoading: false });
    expect(d.categoryStyleOf('Groceries')).toEqual({ icon: 'cart', color: 'var(--color-cat-8)' });
  });
});
