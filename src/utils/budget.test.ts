import { describe, expect, it } from 'vitest';
import { extrasTotal, incomeByAccount, spendableOf, startingIncomes, totalIncome } from './budget';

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

describe('budget with accounts', () => {
  const accounts = [
    { id: 'me', name: 'Marko', pay: 70000 },
    { id: 'you', name: 'Ana', pay: 60000 },
  ];
  const b = {
    income: 130000,
    incomes: { me: 72000, you: 60000 },
    savingsGoal: 40000,
    extras: [
      { id: 'x', amount: 20000, note: 'Bonus', accountId: 'me' },
      { id: 'y', amount: 3000, note: 'Gift' },
      { id: 'z', amount: 1000, note: 'Refund', accountId: 'gone' },
    ],
  };

  it('adds up each account’s pay for the month, not the stored single income', () => {
    expect(totalIncome(b)).toBe(72000 + 60000 + 24000);
    expect(spendableOf(b)).toBe(156000 - 40000);
  });

  it('splits the income by account, leaving unassigned extras to the household', () => {
    const split = incomeByAccount(b, accounts);
    expect(split.accounts.map((r) => [r.account.name, r.pay, r.total])).toEqual([['Marko', 72000, 92000], ['Ana', 60000, 60000]]);
    expect(split.household.map((x) => x.note)).toEqual(['Gift', 'Refund']);
  });

  it('starts a new month from each account’s regular pay', () => {
    expect(startingIncomes(accounts)).toEqual({ me: 70000, you: 60000 });
  });

  it('falls back to the single income for months from before accounts', () => {
    expect(totalIncome({ income: 100000 })).toBe(100000);
    expect(incomeByAccount({ income: 100000 }, accounts).accounts.map((r) => r.pay)).toEqual([0, 0]);
  });
});
