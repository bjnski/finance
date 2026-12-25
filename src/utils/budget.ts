import type { Budget } from '@/db/types';

// A month's money in: the regular income plus any extras (bonuses, gifts).
// Extras raise what there is to spend; the savings goal stays as set.
export const extrasTotal = (b: Pick<Budget, 'extras'>) => (b.extras ?? []).reduce((s, x) => s + x.amount, 0);
export const totalIncome = (b: Pick<Budget, 'income' | 'extras'>) => b.income + extrasTotal(b);
export const spendableOf = (b: Pick<Budget, 'income' | 'extras' | 'savingsGoal'>) => totalIncome(b) - b.savingsGoal;
