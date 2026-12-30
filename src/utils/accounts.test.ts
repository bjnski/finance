import { describe, expect, it } from 'vitest';
import type { Expense } from '@/db/types';
import { accountBalances, accountOfMember, entriesOfRow, guessPayer, householdPeople, leftByDay, transfersOfRow } from './accounts';

const entry = (amount: number, date: string, extra: Partial<Expense> = {}): Expense =>
  ({ id: `${amount}${date}`, amount, date, month: date.slice(0, 7), description: '', categoryId: 'c', ...extra }) as Expense;
const kindOf = (e: Expense) => (e.categoryId === 'save' ? 'saved' : e.categoryId === 'inv' ? 'invested' : 'spending');
const accounts = [{ id: 'me', name: 'Marko', pay: 32000 }, { id: 'you', name: 'Ana', pay: 28000 }];

describe('account balances', () => {
  const budget = { income: 60000, incomes: { me: 32000, you: 28000 }, extras: [{ id: 'b', amount: 10000, note: 'Bonus', accountId: 'me' }, { id: 'g', amount: 2000, note: 'Gift' }] };
  const entries = [
    entry(5000, '2026-12-02', { accountId: 'me', categoryId: 'save' }),
    entry(1200, '2026-12-10', { accountId: 'me' }),
    entry(4000, '2026-12-08', { accountId: 'you' }),
    entry(1499, '2026-12-05'),
    entry(10000, '2026-12-01', { accountId: 'me', categoryId: 'inv' }),
  ];

  it('gives each account its pay and extras in, and its own entries out', () => {
    const { rows, shared, total } = accountBalances(budget, accounts, entries, kindOf);
    expect(rows.map((r) => [r.name, r.income, r.spent, r.saved, r.left])).toEqual([
      ['Marko', 42000, 1200, 5000, 35800],
      ['Ana', 28000, 4000, 0, 24000],
    ]);
    expect(shared).toMatchObject({ income: 2000, spent: 1499, left: 501 });
    expect(total).toMatchObject({ income: 72000, spent: 6699, saved: 5000, left: 60301, entries: 4 });
  });

  it('puts everything in the shared row when there are no accounts, and has no income without a budget', () => {
    expect(accountBalances({ income: 50000 }, [], entries, kindOf).shared).toMatchObject({ income: 50000, left: 50000 - 1200 - 4000 - 1499 - 5000 });
    expect(accountBalances(null, accounts, [], kindOf)).toMatchObject({ shared: null, total: { income: 0, left: 0 } });
  });
});

describe('left by day', () => {
  it('takes each day’s payments off the income and leaves days to come empty', () => {
    const days = leftByDay(10000, [entry(1000, '2026-12-02'), entry(500, '2026-12-02'), entry(2000, '2026-12-04'), entry(9000, '2026-12-01', { categoryId: 'inv' })], kindOf, 5, 3);
    expect(days).toEqual([
      { day: 1, left: 10000 }, { day: 2, left: 8500 }, { day: 3, left: 8500 }, { day: 4, left: null }, { day: 5, left: null },
    ]);
  });
});

describe('who paid', () => {
  const linked = [{ id: 'me', name: 'Marko', pay: 1, ownerUid: 'u-marko' }, { id: 'you', name: 'Ana', pay: 1, ownerUid: 'u-ana' }, { id: 'x', name: 'Old', pay: 1 }];
  it('finds a member’s own account', () => {
    expect(accountOfMember(linked, 'u-ana')?.id).toBe('you');
    expect(accountOfMember(linked, undefined)).toBeUndefined();
  });
  it('guesses the payer from who added the entry, and doesn’t guess without an account', () => {
    expect(guessPayer({ createdBy: 'u-marko' }, linked)).toBe('me');
    expect(guessPayer({ createdBy: 'u-guest' }, linked)).toBeUndefined();
    expect(guessPayer({}, linked)).toBeUndefined();
  });
});

describe('household people', () => {
  it('lists whoever is signed in and everyone who added entries, by first name, once each', () => {
    const people = householdPeople({ uid: 'u1', name: 'Marko Markov' }, [
      { createdBy: 'u2', createdByName: 'Ana Petrova' }, { createdBy: 'u2', createdByName: 'Ana P' }, { createdBy: 'u1', createdByName: 'Other' }, {},
    ]);
    expect([...people]).toEqual([['u1', 'Marko'], ['u2', 'Ana']]);
  });
});

describe('the household account', () => {
  it('adds up every account and the shared row, and covers every entry', () => {
    const entries = [
      entry(1000, '2026-12-01', { accountId: 'me' }), entry(500, '2026-12-02', { accountId: 'you' }), entry(300, '2026-12-03'),
    ];
    const { rows, shared, total } = accountBalances({ income: 60000, incomes: { me: 32000, you: 28000 } }, accounts, entries, kindOf);
    expect(total.name).toBe('Household');
    expect(total.left).toBe([...rows, shared!].reduce((s, r) => s + r.left, 0));
    expect(total.spent).toBe(1800);
    expect(entriesOfRow('household', accounts, entries)).toHaveLength(3);
    expect(entriesOfRow('shared', accounts, entries).map((e) => e.amount)).toEqual([300]);
    expect(entriesOfRow('me', accounts, entries).map((e) => e.amount)).toEqual([1000]);
  });
});

describe('transfers between accounts', () => {
  const budget = {
    income: 60000, incomes: { me: 32000, you: 28000 },
    transfers: [
      { id: 't1', amount: 5000, date: '2026-12-10', fromAccountId: 'me', toAccountId: 'you' },
      { id: 't2', amount: 1000, date: '2026-12-12', fromAccountId: 'you' }, // into the shared pot
    ],
  };
  it('moves money out of one account and into the other, leaving the household total alone', () => {
    const { rows, shared, total } = accountBalances(budget, accounts, [], kindOf);
    expect(rows.map((r) => [r.name, r.moved, r.left])).toEqual([['Marko', -5000, 27000], ['Ana', 4000, 32000]]);
    expect(shared).toMatchObject({ moved: 1000, left: 1000 });
    expect(total).toMatchObject({ moved: 0, left: 60000 });
  });
  it('shows a transfer on its day in an account’s money left', () => {
    const moves = transfersOfRow('you', budget.transfers, accounts);
    expect(moves).toEqual([{ date: '2026-12-10', amount: 5000 }, { date: '2026-12-12', amount: -1000 }]);
    const days = leftByDay(28000, [], kindOf, 31, 31, moves);
    expect([days[8].left, days[9].left, days[11].left]).toEqual([28000, 33000, 32000]);
    expect(transfersOfRow('household', budget.transfers, accounts)).toEqual([]);
  });
});
