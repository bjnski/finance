import { describe, expect, it } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import { ExpenseState } from './expenseState';
import type { Expense } from './types';

const at = (ms: number) => Timestamp.fromMillis(ms);
const entry = (id: string, amount: number, updated?: number): Expense => ({
  id, amount, categoryId: 'c', description: id, date: '2027-01-02', month: '2027-01',
  ...(updated !== undefined ? { updatedAt: at(updated) } : {}),
});
const amounts = (s: ExpenseState) => s.list().map((e) => `${e.id}:${e.amount}`);

describe('ExpenseState', () => {
  it('keeps the newest copy of each entry the server sends', () => {
    const s = new ExpenseState();
    s.receive([entry('b', 1, 2000), entry('a', 1)]);
    s.receive([entry('b', 0, 1000)]); // an older copy, e.g. from the offline cache
    expect(amounts(s)).toEqual(['a:1', 'b:1']);
    expect(s.syncedAt).toBe(2000);
    s.receive([entry('b', 2, 3000)]);
    expect(amounts(s)).toEqual(['a:1', 'b:2']);
    expect(s.syncedAt).toBe(3000);
  });

  it('takes the server’s whole list over what the cache showed', () => {
    const s = new ExpenseState();
    s.receive([entry('stale', 1), entry('a', 1)]);
    s.note('mine', { kind: 'set', data: entry('mine', 2) });
    s.replaceAll([entry('a', 3, 1000), entry('b', 1)]);
    expect(amounts(s)).toEqual(['a:3', 'b:1', 'mine:2']);
    expect(s.syncedAt).toBe(1000);
  });

  it('drops deleted entries, but not one saved again after the deletion', () => {
    const s = new ExpenseState();
    s.receive([entry('a', 1, 1000), entry('b', 1, 5000)]);
    s.receiveDeletions([{ id: 'a', deletedAt: 2000 }, { id: 'b', deletedAt: 2000 }, { id: 'never-here', deletedAt: 4000 }]);
    expect(amounts(s)).toEqual(['b:1']);
    expect(s.deletionsSyncedAt).toBe(4000);
  });

  it('shows changes made here on top of the server’s copy until they settle', () => {
    const s = new ExpenseState();
    s.receive([entry('a', 1, 1000), { ...entry('b', 1, 1000), savingsAccountId: 'sv' }]);
    const one = s.note('n', { kind: 'set', data: { ...entry('n', 9) } });
    s.note('b', { kind: 'update', data: { amount: 5 }, unset: ['savingsAccountId'] });
    const three = s.note('a', { kind: 'delete' });
    expect(amounts(s)).toEqual(['b:5', 'n:9']);
    expect(s.get('b')?.savingsAccountId).toBeUndefined();

    // The server's copy changes underneath: the pending change still applies on top.
    s.receive([{ ...entry('b', 2, 2000), savingsAccountId: 'sv', description: 'renamed' }]);
    expect(s.get('b')).toMatchObject({ amount: 5, description: 'renamed' });

    s.settle(one);
    expect(amounts(s)).toEqual(['b:5']); // n isn't on the server yet in this test
    s.settle(three);
    expect(amounts(s)).toEqual(['a:1', 'b:2']);
  });

  it('shows an update to an entry it doesn’t have yet only once the entry arrives', () => {
    const s = new ExpenseState();
    s.note('x', { kind: 'update', data: { amount: 3 }, unset: [] });
    expect(s.list()).toEqual([]);
    s.receive([entry('x', 1, 1000)]);
    expect(amounts(s)).toEqual(['x:3']);
  });

  it('saves and restores, timestamps included, keeping changes made meanwhile', () => {
    const s = new ExpenseState();
    s.receive([{ ...entry('a', 1, 1000), createdAt: at(500) }]);
    s.note('p', { kind: 'set', data: { ...entry('p', 4), createdAt: at(900) } });
    s.receiveDeletions([{ id: 'gone', deletedAt: 1500 }]);
    const saved = structuredClone(s.toSaved());

    const t = new ExpenseState();
    const now = t.note('q', { kind: 'set', data: entry('q', 7) });
    t.restore(saved);
    expect(amounts(t)).toEqual(['a:1', 'p:4', 'q:7']);
    expect(t.get('a')?.createdAt).toBeInstanceOf(Timestamp);
    expect((t.get('p')?.createdAt as Timestamp).toMillis()).toBe(900);
    expect([t.syncedAt, t.deletionsSyncedAt]).toEqual([1000, 1500]);
    // Changes from last time settle with anything settled now.
    t.settle(now);
    expect(amounts(t)).toEqual(['a:1']);
  });
});
