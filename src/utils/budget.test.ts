import { describe, expect, it } from 'vitest';
import { extrasTotal, spendableOf, totalIncome } from './budget';

describe('budget with extras', () => {
  const b = { income: 192000, savingsGoal: 60000, extras: [{ id: 'a', amount: 30000, note: 'Bonus' }, { id: 'b', amount: 5000, note: 'Gift' }] };

  it('adds extras to the income and to what there is to spend', () => {
    expect(extrasTotal(b)).toBe(35000);
    expect(totalIncome(b)).toBe(227000);
    expect(spendableOf(b)).toBe(167000);
  });

  it('works for months without extras', () => {
    expect(spendableOf({ income: 192000, savingsGoal: 60000 })).toBe(132000);
  });
});
