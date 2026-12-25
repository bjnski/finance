import { describe, expect, it } from 'vitest';
import { amountScore, bankRef, dateScore, findLikelyDuplicate, reconcile, type BankRow } from './reconcile';
import { expense, testGraph } from '@/test/fixtures';

const graph = testGraph();

describe('amountScore', () => {
  it('is 1 for the same amount', () => {
    expect(amountScore(178, 178)).toBe(1);
    expect(amountScore(178.4, 178)).toBe(1);
  });
  it('accepts rounding', () => {
    expect(amountScore(178, 180)).toBe(0.9);
    expect(amountScore(1249, 1250)).toBe(0.9);
  });
  it('falls off with the difference', () => {
    expect(amountScore(1000, 1040)).toBe(0.5);
    expect(amountScore(1000, 1300)).toBe(0);
  });
});

describe('dateScore', () => {
  it('drops with each day apart and stops after the window', () => {
    expect(dateScore('2026-12-01', '2026-12-01')).toBe(1);
    expect(dateScore('2026-12-01', '2026-12-03')).toBe(0.7);
    expect(dateScore('2026-12-01', '2026-12-06')).toBe(0);
  });
  it('works across a month boundary', () => {
    expect(dateScore('2026-11-30', '2026-12-01')).toBe(0.85);
  });
});

describe('bankRef', () => {
  const row = { date: '2026-12-01', amount: 120, description: 'Cafe Bar' };
  it('is stable for the same row', () => {
    expect(bankRef(row)).toBe(bankRef({ ...row }));
    expect(bankRef(row)).toMatch(/^b[0-9a-f]{16}$/);
  });
  it('tells identical rows apart by occurrence', () => {
    expect(bankRef(row, 1)).not.toBe(bankRef(row));
  });
  it('ignores case and punctuation in the description', () => {
    expect(bankRef({ ...row, description: 'CAFE-BAR' })).toBe(bankRef(row));
  });
});

describe('reconcile', () => {
  const row = (id: string, date: string, amount: number, description: string): BankRow => ({ id, date, amount, description });

  it('matches, asks, links and reports missing rows', () => {
    const rows = [
      row('r1', '2026-12-02', 178, 'POS TINEX DOOEL SKOPJE'),
      row('r2', '2026-12-05', 2500, 'MAKPETROL 44'),
      row('r3', '2026-12-07', 640, 'Unknown bakery'),
      row('r4', '2026-12-08', 300, 'Vero 12'),
    ];
    const expenses = [
      expense({ amount: 180, date: '2026-12-01', description: 'Tinex groceries' }),
      expense({ amount: 2500, date: '2026-12-05', description: '', categoryId: 'other' }),
      expense({ amount: 300, date: '2026-12-08', description: 'Vero', bankRef: bankRef(rows[3]) }),
      expense({ amount: 999, date: '2026-12-03', description: 'Cash at the market' }),
    ];
    const { results, unmatchedExpenses } = reconcile(rows, expenses, graph);
    // r2: no memo to compare, but the only 2.500 entry around that date.
    expect(results.map((r) => r.status)).toEqual(['matched', 'matched', 'missing', 'linked']);
    expect(results[0].match?.expense.id).toBe(expenses[0].id);
    expect(results[1].match?.reasons.map((r) => r.label)).toContain('The only entry like this around that date');
    expect(unmatchedExpenses.map((e) => e.id)).toEqual([expenses[3].id]);
  });

  it('still asks when another entry could be meant', () => {
    const rows = [row('r', '2026-12-05', 150, 'CAFFE BAR 22')];
    const expenses = [
      expense({ amount: 150, date: '2026-12-05', description: 'Kafe', categoryId: 'dining' }),
      expense({ amount: 150, date: '2026-12-06', description: 'Kafe', categoryId: 'work' }),
    ];
    expect(reconcile(rows, expenses, graph).results[0].status).toBe('unsure');
  });

  it('never auto-links two different shops', () => {
    const rows = [row('r', '2026-12-05', 640, 'TINEX 05')];
    const expenses = [expense({ amount: 640, date: '2026-12-05', description: 'Vero' })];
    expect(reconcile(rows, expenses, graph).results[0].status).not.toBe('matched');
  });

  it('never lets two rows claim the same expense', () => {
    const rows = [row('a', '2026-12-02', 180, 'Tinex'), row('b', '2026-12-02', 180, 'Tinex')];
    const expenses = [expense({ amount: 180, date: '2026-12-02', description: 'Tinex' })];
    const { results } = reconcile(rows, expenses, graph);
    expect(results.filter((r) => r.match).length).toBe(1);
  });
});

describe('findLikelyDuplicate', () => {
  it('finds a bank-imported entry for a hand-typed one', () => {
    const imported = expense({ amount: 178, date: '2026-12-02', description: 'POS TINEX DOOEL', bankRef: 'b1' });
    const hit = findLikelyDuplicate({ amount: 180, date: '2026-12-02', description: 'Tinex', categoryId: 'groceries' }, [imported], graph);
    expect(hit?.expense.id).toBe(imported.id);
  });
  it('ignores entries that were not imported', () => {
    const typed = expense({ amount: 180, date: '2026-12-02', description: 'Tinex' });
    expect(findLikelyDuplicate({ amount: 180, date: '2026-12-02', description: 'Tinex', categoryId: 'groceries' }, [typed], graph)).toBeNull();
  });
});
