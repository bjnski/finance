import { describe, expect, it } from 'vitest';
import { entryTime, inWorkHours, learnCategories } from './categoryGuess';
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
  const { guess } = learnCategories(past, g);

  it('falls back to the shop the graph knows when history has nothing', () => {
    expect(guess('POS 1234 TINEX SKOPJE MK')).toMatchObject({ categoryId: 'groceries', basis: 'shop', confidence: 1 });
  });

  it('prefers how the household files a shop over the shop\'s own category', () => {
    const lunches = [1, 2, 3].map((i) => expense({ amount: 200, date: `2026-10-1${i}`, description: 'Tinex', categoryId: 'work' }));
    expect(learnCategories(lunches, g).guess('TINEX SKOPJE')).toMatchObject({ categoryId: 'work', basis: 'history' });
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
    expect(guess('APTEKA', {}, (id) => id !== 'health')).toBeNull();
  });
});

// 08:00–16:30 on weekdays. 2026-12-14 is a Monday, 2026-12-19 a Saturday.
const at = (iso: string) => new Date(iso);
const typedAt = (iso: string) => ({ seconds: at(iso).getTime() / 1000 });

describe('context: who, amount and working hours', () => {
  // A takes small coffees at work; B has coffee out in the evening.
  const coffees = [
    ...[1, 2, 3, 4, 5].map((i) => expense({ amount: 150, date: `2026-11-0${i + 1}`, description: 'Kafe', categoryId: 'work', createdBy: 'a', createdByName: 'Ana T', createdAt: typedAt(`2026-11-0${i + 1}T10:30`) })),
    ...[1, 2, 3, 4, 5, 6].map((i) => expense({ amount: 520, date: `2026-11-1${i}`, description: 'Kafe', categoryId: 'dining', createdBy: 'b', createdByName: 'Bo T', createdAt: typedAt(`2026-11-1${i}T20:00`) })),
    ...[1, 2, 3].map((i) => expense({ amount: 200, date: `2026-11-2${i}`, description: 'Gricko', categoryId: 'work', createdBy: 'a', createdByName: 'Ana T' })),
  ];
  const { suggest } = learnCategories(coffees, g);

  it('lets the context pick between the categories a place is filed under', () => {
    const forA = suggest('Kafe', { who: 'a', amount: 140, paidAt: at('2026-12-14T11:00') });
    expect(forA.pick).toMatchObject({ categoryId: 'work', basis: 'history' });
    expect(forA.pick!.reasons).toEqual(['usual for Ana', 'small amount', 'weekday working hours']);
    expect(suggest('Kafe', { who: 'b', amount: 600, paidAt: at('2026-12-19T21:00') }).pick?.categoryId).toBe('dining');
  });

  it('asks, offering both, when the context is split', () => {
    const s = suggest('Kafe', {});
    expect(s.pick).toBeNull();
    expect(s.likely.sort()).toEqual(['dining', 'work']);
  });

  it('never moves a place with one habit to another category', () => {
    expect(suggest('Gricko', { who: 'b', amount: 900, paidAt: at('2026-12-19T21:00') }).pick?.categoryId).toBe('work');
  });

  it('reads working hours as weekdays 08:00 to 16:30', () => {
    expect(inWorkHours(at('2026-12-14T08:00'))).toBe(true);
    expect(inWorkHours(at('2026-12-14T16:29'))).toBe(true);
    expect(inWorkHours(at('2026-12-14T16:30'))).toBe(false);
    expect(inWorkHours(at('2026-12-14T07:59'))).toBe(false);
    expect(inWorkHours(at('2026-12-19T12:00'))).toBe(false); // Saturday
  });

  it('takes the time an entry was typed only when typed on its own day', () => {
    expect(entryTime({ date: '2026-12-14', createdAt: typedAt('2026-12-14T12:00') })?.getHours()).toBe(12);
    expect(entryTime({ date: '2026-12-13', createdAt: typedAt('2026-12-14T12:00') })).toBeNull();
    expect(entryTime({ date: '2026-12-14', createdAt: null })).toBeNull();
  });
});
