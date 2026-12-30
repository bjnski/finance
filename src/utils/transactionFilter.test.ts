import { describe, expect, it } from 'vitest';
import type { Expense } from '@/db/types';
import { NO_FILTER, amountTerm, filterTransactions } from './transactionFilter';

const e = (id: string, amount: number, date: string, description: string, extra: Partial<Expense> = {}): Expense =>
  ({ id, amount, date, description, categoryId: 'food', month: date.slice(0, 7), ...extra });

const list = [
  e('a', 500, '2026-12-03', 'Vero Aerodrom'),
  e('b', 1500, '2026-12-10', 'Pizzeria', { categoryId: 'dining', accountId: 'me' }),
  e('c', 10000, '2026-12-01', 'Savings', { categoryId: 'save' }),
  e('d', 220, '2026-12-05', 'KAFE 22'),
];
const opts = {
  kindOf: (x: Expense) => (x.categoryId === 'save' ? 'saved' as const : 'spending' as const),
  searchable: (x: Expense) => `${x.description} ${x.categoryId}`,
};
const ids = (f: Partial<typeof NO_FILTER>) => filterTransactions(list, { ...NO_FILTER, ...f }, opts).map((x) => x.id);

describe('filterTransactions', () => {
  it('sorts newest first by default, or oldest, or largest', () => {
    expect(ids({})).toEqual(['b', 'd', 'a', 'c']);
    expect(ids({ sort: 'oldest' })).toEqual(['c', 'a', 'd', 'b']);
    expect(ids({ sort: 'largest' })).toEqual(['c', 'b', 'a', 'd']);
  });

  it('finds every typed word, in any order, across memo and category', () => {
    expect(ids({ text: 'aerodrom vero' })).toEqual(['a']);
    expect(ids({ text: 'dining' })).toEqual(['b']);
    expect(ids({ text: 'vero pizzeria' })).toEqual([]);
  });

  it('narrows by category, account and kind', () => {
    expect(ids({ categoryId: 'food' })).toEqual(['d', 'a']);
    expect(ids({ accountId: 'me' })).toEqual(['b']);
    expect(ids({ kind: 'saved' })).toEqual(['c']);
  });
});

describe('searching by amount', () => {
  it('finds an exact amount however it is typed', () => {
    for (const text of ['1500', '1.500', '1,500', '1500ден', '1.500 ден']) expect(ids({ text })).toEqual(['b']);
  });

  it('finds amounts over, under or between', () => {
    expect(ids({ text: '>1000' })).toEqual(['b', 'c']);
    expect(ids({ text: '<500' })).toEqual(['d']);
    expect(ids({ text: '<=500' })).toEqual(['d', 'a']);
    expect(ids({ text: '400-2.000' })).toEqual(['b', 'a']);
  });

  it('still finds a number in a name, and mixes amounts with words', () => {
    expect(ids({ text: '22' })).toEqual(['d']); // "KAFE 22", though no entry is 22 ден
    expect(ids({ text: 'pizzeria >1000' })).toEqual(['b']);
    expect(ids({ text: 'vero >1000' })).toEqual([]);
  });

  it('reads only number-like words as amounts', () => {
    expect(amountTerm('vero')).toBeNull();
    expect(amountTerm('>abc')).toBeNull();
    expect(amountTerm('2.000')?.(2000)).toBe(true);
  });
});
