import { describe, expect, it } from 'vitest';
import type { Expense } from '@/db/types';
import { dayEffect, monthActivity } from './activity';

const entry = (id: string, date: string, at: number): Expense => ({ id, amount: 100, categoryId: 'g', description: id, date, month: date.slice(0, 7), createdAt: at });

describe('a month’s activity', () => {
  it('lists entries, income and transfers together, newest first', () => {
    const items = monthActivity('2026-12', [entry('a', '2026-12-10', 1), entry('b', '2026-12-20', 2), entry('c', '2026-12-20', 3)], {
      extras: [{ id: 'x', amount: 3000, note: 'Birthday', categoryId: 'gifts', date: '2026-12-15' }, { id: 'old', amount: 500, note: 'From before dates' }],
      transfers: [{ id: 't', amount: 2000, date: '2026-12-20', fromAccountId: 'me', toAccountId: 'you' }],
    }, (e) => e.createdAt as number);
    expect(items.map((i) => i.key)).toEqual(['e-c', 'e-b', 't-t', 'i-x', 'e-a', 'i-old']);
    expect(items.find((i) => i.key === 'i-old')?.date).toBe('2026-12-01');
  });

  it('lists each account’s pay on the 1st only when asked', () => {
    const budget = { income: 90000, incomes: { me: 50000, you: 40000, gone: 0 }, extras: [], transfers: [] };
    expect(monthActivity('2026-12', [], budget, () => 0)).toEqual([]);
    const pay = monthActivity('2026-12', [entry('a', '2026-12-01', 1)], budget, () => 0, { withPay: true });
    expect(pay.map((i) => i.key)).toEqual(['e-a', 'p-me', 'p-you']);
    expect(pay[1]).toMatchObject({ kind: 'pay', date: '2026-12-01', amount: 50000, accountId: 'me' });
    expect(monthActivity('2026-12', [], { income: 60000 }, () => 0, { withPay: true }).map((i) => i.key)).toEqual(['p-all']);
  });

  it('is just the entries without a budget', () => {
    expect(monthActivity('2026-12', [entry('a', '2026-12-10', 1)], null, () => 0).map((i) => i.kind)).toEqual(['entry']);
  });
});

describe('what a row adds to its day', () => {
  const kindOf = (e: Expense) => (e.id === 'inv' ? 'invested' as const : 'spending' as const);
  it('adds money in, takes spending away, and leaves investments and transfers out', () => {
    const items = monthActivity('2026-12', [entry('a', '2026-12-05', 1), entry('inv', '2026-12-05', 2)], {
      income: 1000, extras: [{ id: 'x', amount: 300, note: 'Gift', date: '2026-12-05' }],
      transfers: [{ id: 't', amount: 2000, date: '2026-12-05' }],
    }, () => 0, { withPay: true });
    expect(Object.fromEntries(items.map((i) => [i.key, dayEffect(i, kindOf)]))).toEqual({ 'e-a': -100, 'e-inv': 0, 'i-x': 300, 't-t': 0, 'p-all': 1000 });
  });
});
