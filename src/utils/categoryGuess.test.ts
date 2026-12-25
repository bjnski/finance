import { describe, expect, it } from 'vitest';
import { learnCategories } from './categoryGuess';
import { expense, testGraph } from '@/test/fixtures';

const g = testGraph();
const past = [
  expense({ amount: 300, date: '2026-10-01', description: 'Apteka Zegin', categoryId: 'health' }),
  expense({ amount: 200, date: '2026-10-05', description: 'Apteka', categoryId: 'health' }),
  expense({ amount: 450, date: '2026-10-09', description: 'Zegin vitamini', categoryId: 'health' }),
  expense({ amount: 150, date: '2026-10-02', description: 'Kafe', categoryId: 'work' }),
  expense({ amount: 180, date: '2026-10-03', description: 'Kafe', categoryId: 'dining' }),
  expense({ amount: 120, date: '2026-10-04', description: 'Kafe Stanica', categoryId: 'dining' }),
  expense({ amount: 900, date: '2026-10-06', description: 'Pizza Kantina', categoryId: 'dining' }),
];

describe('learnCategories', () => {
  const guess = learnCategories(past, g);

  it('falls back to the shop the graph knows when history has nothing', () => {
    expect(guess('POS 1234 TINEX SKOPJE MK')).toMatchObject({ categoryId: 'groceries', basis: 'shop', confidence: 1 });
  });

  it('prefers how the household files a shop over the shop\'s own category', () => {
    const lunches = [1, 2, 3].map((i) => expense({ amount: 200, date: `2026-10-1${i}`, description: 'Tinex', categoryId: 'work' }));
    expect(learnCategories(lunches, g)('TINEX SKOPJE')).toMatchObject({ categoryId: 'work', basis: 'history' });
  });

  it('guesses from words of past memos, in bank spelling', () => {
    expect(guess('ZEGIN APTEKA 23 SKOPJE MK')).toMatchObject({ categoryId: 'health', basis: 'history' });
    expect(guess('АПТЕКА ЗЕГИН')).toMatchObject({ categoryId: 'health' }); // Cyrillic
  });

  it('declines when the words are split between categories or too rare', () => {
    expect(guess('KAFE BAR')).toBeNull(); // kafe: work once, dining twice
    expect(guess('PIZZA HUT')).toBeNull(); // seen once only
    expect(guess('UNKNOWN THING DOO')).toBeNull();
  });

  it('skips categories that no longer exist', () => {
    expect(guess('APTEKA', (id) => id !== 'health')).toBeNull();
  });
});
