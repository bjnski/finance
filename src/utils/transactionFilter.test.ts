import { describe, expect, it } from 'vitest';
import type { Expense } from '@/db/types';
import { INCOME_PREFIX, NO_FILTER, amountTerm, filterTransactions, isFiltered, withFlow, type FilterFacts } from './transactionFilter';

const e = (id: string, amount: number, date: string, description: string, extra: Partial<Expense> = {}): Expense =>
  ({ id, amount, date, description, categoryId: 'food', month: date.slice(0, 7), ...extra });

const list = [
  e('a', 500, '2026-12-03', 'Vero Aerodrom'),
  e('b', 1500, '2026-12-10', 'Pizzeria', { categoryId: 'dining', accountId: 'me' }),
  e('c', 10000, '2026-12-01', 'Savings', { categoryId: 'save' }),
  e('d', 220, '2026-12-05', 'KAFE 22'),
];
const facts = (x: Expense): FilterFacts => ({
  date: x.date, amount: x.amount, categoryId: x.categoryId, accountIds: [x.accountId],
  kind: x.categoryId === 'save' ? 'saved' : 'spending',
  text: `${x.description} ${x.categoryId}`,
});
const ids = (f: Partial<typeof NO_FILTER>) => filterTransactions(list, { ...NO_FILTER, ...f }, facts).map((x) => x.id);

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

  it('mixes in income and transfers, found by kind, category and either account', () => {
    type Row = { id: string } & FilterFacts;
    const rows: Row[] = [
      { id: 'pay', date: '2026-12-01', amount: 50000, kind: 'income', categoryId: `${INCOME_PREFIX}salary`, accountIds: ['me'], text: 'Salary' },
      { id: 'move', date: '2026-12-04', amount: 2000, kind: 'transfer', accountIds: ['me', 'you'], text: 'Transfer' },
      { id: 'food', date: '2026-12-04', amount: 300, kind: 'spending', categoryId: 'food', accountIds: ['you'], text: 'Vero' },
    ];
    const pick = (f: Partial<typeof NO_FILTER>) => filterTransactions(rows, { ...NO_FILTER, ...f }, (r) => r).map((r) => r.id);
    expect(pick({})).toEqual(['move', 'food', 'pay']); // same day: as they came
    expect(pick({ flow: 'in' })).toEqual(['pay']);
    expect(pick({ flow: 'out' })).toEqual(['food']);
    expect(pick({ flow: 'transfer' })).toEqual(['move']);
    expect(pick({ flow: 'out', kind: 'saved' })).toEqual([]);
    expect(pick({ categoryId: `${INCOME_PREFIX}salary` })).toEqual(['pay']);
    expect(pick({ accountId: 'you' })).toEqual(['move', 'food']);
    expect(pick({ sort: 'largest' })).toEqual(['pay', 'move', 'food']);
  });
});

describe('switching between spending and income', () => {
  it('keeps a category only where it belongs, and kinds only with Spending', () => {
    const food = { ...NO_FILTER, flow: 'out' as const, kind: 'invested' as const, categoryId: 'food' };
    expect(withFlow(food, 'in')).toMatchObject({ flow: 'in', kind: '', categoryId: '' });
    expect(withFlow(food, '')).toMatchObject({ flow: '', kind: '', categoryId: 'food' });
    const salary = { ...NO_FILTER, flow: 'in' as const, categoryId: `${INCOME_PREFIX}salary` };
    expect(withFlow(salary, 'out').categoryId).toBe('');
    expect(withFlow(salary, 'transfer').categoryId).toBe('');
    expect(isFiltered(NO_FILTER)).toBe(false);
    expect(isFiltered({ ...NO_FILTER, sort: 'largest' })).toBe(false);
    expect(isFiltered({ ...NO_FILTER, flow: 'in' })).toBe(true);
  });
});

describe('searching in either alphabet', () => {
  it('finds Latin text typed in Cyrillic, and the other way round, without accents', () => {
    expect(ids({ text: 'веро' })).toEqual(['a']);
    expect(ids({ text: 'PIZZERÍA' })).toEqual(['b']);
    const cyr = [e('z', 100, '2026-12-01', 'ТИНЕКС Скопје')];
    expect(filterTransactions(cyr, { ...NO_FILTER, text: 'tinex' }, facts).map((x) => x.id)).toEqual([]); // "tineks": spelled differently
    expect(filterTransactions(cyr, { ...NO_FILTER, text: 'skopje' }, facts).map((x) => x.id)).toEqual(['z']);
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
