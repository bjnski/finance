import { describe, expect, it } from 'vitest';
import type { Expense } from '@/db/types';
import { autofillFor } from './autofill';

let n = 0;
const entry = (description: string, categoryId: string, amount: number, date: string, accountId?: string): Expense =>
  ({ id: `e${n++}`, description, categoryId, amount, date, month: date.slice(0, 7), accountId });

const spending = new Set(['groceries', 'subscriptions', 'dining']);

const entries = [
  entry('Vero market', 'groceries', 1240, '2026-12-01', 'acc-marko'),
  entry('vero market', 'groceries', 860, '2026-12-10', 'acc-ana'),
  entry('Vero market', 'dining', 300, '2026-11-20'),
  entry('Netflix', 'subscriptions', 699, '2026-10-05', 'acc-ana'),
  entry('Netflix', 'subscriptions', 699, '2026-11-05', 'acc-ana'),
  entry('Netflix', 'subscriptions', 699, '2026-12-05', 'acc-ana'),
  entry('Pizza Venezia', 'dining', 900, '2026-12-12'),
  entry('Savings jar', 'savings', 5000, '2026-12-01'),
];

describe('autofill from past entries', () => {
  it('suggests nothing for one letter', () => {
    expect(autofillFor(entries, 'v', spending)).toEqual([]);
  });

  it('puts memos that start with the text first, then the most used', () => {
    const found = autofillFor(entries, 've', spending).map((s) => s.description);
    expect(found).toEqual(['vero market', 'Pizza Venezia']);
  });

  it('groups a memo however it was capitalised, and files it as usual', () => {
    const [vero] = autofillFor(entries, 'ver', spending);
    expect(vero).toMatchObject({ description: 'vero market', categoryId: 'groceries', uses: 3, accountId: 'acc-ana' });
  });

  it('fills the amount only when it never changes', () => {
    expect(autofillFor(entries, 'net', spending)[0]).toMatchObject({ amount: 699, categoryId: 'subscriptions' });
    expect(autofillFor(entries, 'ver', spending)[0].amount).toBeUndefined();
  });

  it('matches Latin typing against Cyrillic memos', () => {
    const cyrillic = [entry('ВЕРО МАРКЕТ', 'groceries', 500, '2026-12-02')];
    expect(autofillFor(cyrillic, 'vero', spending)[0]?.description).toBe('ВЕРО МАРКЕТ');
  });

  it('leaves out other kinds of entry, and a memo already typed in full', () => {
    expect(autofillFor(entries, 'sav', spending)).toEqual([]);
    expect(autofillFor(entries, 'netflix', spending)).toEqual([]);
  });
});
