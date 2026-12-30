import { describe, expect, it } from 'vitest';
import { coverage, duplicates, limitGaps, misfiled, outliers, transfers, unknownMemos } from './dataCheck';
import { expense, testGraph } from '@/test/fixtures';
import type { Category } from '@/db/types';

const g = testGraph();
const name = (id: string) => id;

describe('data check', () => {
  it('splits entries into linked, recognised and unknown', () => {
    const c = coverage([
      expense({ amount: 100, date: '2026-11-01', shopId: 'tinex', description: 'Tinex' }),
      expense({ amount: 200, date: '2026-11-02', description: 'Vero Market Centar' }),
      expense({ amount: 300, date: '2026-11-03', description: 'Kirbi' }),
    ], g);
    expect(c).toEqual({ entries: 3, amount: 600, linked: 1, recognised: 1, unknown: 1, unknownAmount: 300 });
  });

  it('lists repeated unknown memos by money, ignoring case and spelling of spaces', () => {
    const groups = unknownMemos([
      expense({ amount: 100, date: '2026-11-01', description: 'Teosa meso' }),
      expense({ amount: 150, date: '2026-11-08', description: 'Teosa Meso' }),
      expense({ amount: 900, date: '2026-11-09', description: 'One-off gift' }),
      expense({ amount: 50, date: '2026-11-10', description: 'Tinex' }),
    ], g);
    expect(groups).toEqual([{ key: 'teosa meso', memo: 'Teosa meso', count: 2, amount: 250 }]);
  });

  it('finds same-day double entries and same-shop pairs a day apart', () => {
    const a = expense({ amount: 390, date: '2026-11-29', description: 'Reptil' });
    const b = expense({ amount: 390, date: '2026-11-29', description: 'Reptil' });
    const c = expense({ amount: 640, date: '2026-11-03', description: 'Vero' });
    const d = expense({ amount: 640, date: '2026-11-04', description: 'VERO' });
    const notDup = expense({ amount: 640, date: '2026-11-04', description: 'Tinex' });
    const far = expense({ amount: 390, date: '2026-12-15', description: 'Reptil' });
    const pairs = duplicates([a, b, c, d, notDup, far], g);
    expect(pairs.map((p) => [p.keep.id, p.extra.id])).toEqual(expect.arrayContaining([[a.id, b.id]]));
    expect(pairs.some((p) => p.extra.id === far.id || p.extra.id === notDup.id || p.keep.id === notDup.id)).toBe(false);
  });

  it('flags amounts far above the usual at the same shop', () => {
    const list = [300, 320, 280, 310, 3100].map((amount, i) => expense({ amount, date: `2026-11-0${i + 1}`, description: 'Tinex' }));
    const out = outliers(list, g);
    expect(out).toHaveLength(1);
    expect(out[0].expense.amount).toBe(3100);
    expect(out[0].basis).toBe('Tinex');
    // Without a shop there's nothing like-for-like to compare with.
    expect(outliers([1, 2, 3, 4, 5].map((i) => expense({ amount: i === 5 ? 19000 : 300, date: `2026-11-0${i}`, description: 'Smeshtaj' })), g)).toEqual([]);
  });

  it('finds transfers and cash still counted as spending', () => {
    const out = transfers([
      expense({ amount: 6000, date: '2026-12-19', description: 'Prefrleni kaj Bojan' }),
      expense({ amount: 2000, date: '2026-11-23', description: 'Kesh' }),
      expense({ amount: 500, date: '2026-11-23', description: 'Keshirani kroasani' }),
      expense({ amount: 10000, date: '2026-11-23', description: 'Trading 212 transfer' }), // already not counted
    ], g);
    expect(out.map((e) => e.amount)).toEqual([6000, 2000]);
  });

  it('flags the odd category out at a shop with a clear habit', () => {
    const list = ['dining', 'dining', 'dining', 'dining', 'clothing'].map((categoryId, i) =>
      expense({ amount: 300, date: `2026-11-0${i + 1}`, description: 'Tinex', categoryId }));
    const out = misfiled(list, g, name);
    expect(out).toHaveLength(1);
    expect(out[0].expense.categoryId).toBe('clothing');
    expect(out[0].usual).toBe('dining');
  });

  it('takes an odd category as meant when its context fits it, like a work lunch', () => {
    const dinners = [1, 2, 3, 4].map((i) => expense({ amount: 900, date: `2026-11-0${i}`, description: 'Tinex', categoryId: 'dining', createdBy: 'b' }));
    const lunches = [1, 2, 3].map((i) => expense({ amount: 200, date: `2026-11-1${i}`, description: 'Gricko', categoryId: 'work', createdBy: 'a' }));
    const workAtTinex = expense({ amount: 220, date: '2026-11-20', description: 'Tinex', categoryId: 'work', createdBy: 'a' });
    expect(misfiled([...dinners, ...lunches, workAtTinex], g, name)).toEqual([]);
  });

  it('compares limits with the usual spend of complete months', () => {
    const cats: Category[] = [
      { id: 'clothing', name: 'Clothing', isDefault: true, monthlyLimit: 10000 },
      { id: 'work', name: 'Work', isDefault: true, monthlyLimit: 9000 },
      { id: 'groceries', name: 'Groceries', isDefault: true, monthlyLimit: 24000 },
    ];
    const spend = [
      expense({ amount: 16000, date: '2026-10-05', categoryId: 'clothing' }),
      expense({ amount: 15000, date: '2026-11-05', categoryId: 'clothing' }),
      expense({ amount: 4000, date: '2026-10-05', categoryId: 'work' }),
      expense({ amount: 5000, date: '2026-11-05', categoryId: 'work' }),
      expense({ amount: 23000, date: '2026-10-05', categoryId: 'groceries' }),
      expense({ amount: 24000, date: '2026-11-05', categoryId: 'groceries' }),
      expense({ amount: 90000, date: '2026-12-05', categoryId: 'clothing' }), // month in progress: ignored
    ];
    expect(limitGaps(spend, cats, ['2026-10', '2026-11'], (c) => c.monthlyLimit)).toEqual([
      { categoryId: 'clothing', limit: 10000, average: 15500, months: 2 },
      { categoryId: 'work', limit: 9000, average: 4500, months: 2 },
    ]);
  });
});
