import { describe, expect, it } from 'vitest';
import { isSpending, splitSpending } from './spending';
import { expense, testGraph } from '@/test/fixtures';

const graph = testGraph();

describe('isSpending', () => {
  it('follows the linked shop', () => {
    expect(isSpending({ shopId: 'broker', description: 'Tinex' }, graph)).toBe(false);
    expect(isSpending({ shopId: 'tinex', description: 'Trading 212' }, graph)).toBe(true);
  });
  it('falls back to the shop the memo names', () => {
    expect(isSpending({ description: 'Top-up Trading 212' }, graph)).toBe(false);
    expect(isSpending({ description: 'Groceries' }, graph)).toBe(true);
  });
  it('falls back to the memo when the linked shop was deleted', () => {
    expect(isSpending({ shopId: 'gone', description: 'Trading 212' }, graph)).toBe(false);
  });
});

describe('splitSpending', () => {
  it('splits a list in two', () => {
    const list = [expense({ amount: 1, date: '2026-12-01', description: 'Tinex' }), expense({ amount: 2, date: '2026-12-01', shopId: 'broker' })];
    const { spending, notSpending } = splitSpending(list, graph);
    expect(spending.map((e) => e.amount)).toEqual([1]);
    expect(notSpending.map((e) => e.amount)).toEqual([2]);
  });
});
