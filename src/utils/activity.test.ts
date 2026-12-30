import { describe, expect, it } from 'vitest';
import type { Expense } from '@/db/types';
import { monthActivity } from './activity';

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

  it('is just the entries without a budget', () => {
    expect(monthActivity('2026-12', [entry('a', '2026-12-10', 1)], null, () => 0).map((i) => i.kind)).toEqual(['entry']);
  });
});
