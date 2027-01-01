import { describe, expect, it } from 'vitest';
import { arrangeCards, moveCard, parseLayouts, reorderShown } from './cardOrder';

describe('arranging cards', () => {
  const defaults = ['rings', 'left', 'flow', 'donut', 'income'];

  it('keeps the default order until someone arranges them', () => {
    expect(arrangeCards(defaults, undefined)).toEqual(defaults);
  });

  it('follows a saved order, dropping cards the screen no longer has', () => {
    expect(arrangeCards(defaults, { order: ['income', 'gone', 'donut', 'rings', 'flow', 'left'], hidden: [] }))
      .toEqual(['income', 'donut', 'rings', 'flow', 'left']);
  });

  it('puts a new card after the one it follows by default', () => {
    expect(arrangeCards(defaults, { order: ['income', 'flow', 'rings'], hidden: [] }))
      .toEqual(['income', 'flow', 'donut', 'rings', 'left']);
    expect(arrangeCards(['new', ...defaults], { order: ['flow'], hidden: [] })[0]).toBe('new');
  });

  it('moves a card', () => {
    expect(moveCard(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveCard(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });

  it('reads only well-formed arrangements', () => {
    expect(parseLayouts({ overview: { order: ['a', 7, 'b c', 'd'], hidden: ['x'] }, 'bad key!': { order: [] }, analysis: 'no' }))
      .toEqual({ overview: { order: ['a', 'd'], hidden: ['x'] } });
    expect(parseLayouts(null)).toEqual({});
  });
});

describe('moving the cards on screen', () => {
  it('keeps cards that aren’t shown in their places', () => {
    expect(reorderShown(['a', 'x', 'b', 'c', 'y'], ['c', 'a', 'b'])).toEqual(['c', 'x', 'a', 'b', 'y']);
  });
});

describe('the security rules', () => {
  it('let members save the layout of every screen that has cards', async () => {
    const { readFileSync, readdirSync, statSync } = await import('node:fs');
    const { join } = await import('node:path');
    const rules = readFileSync('firestore.rules', 'utf8');
    const allowed = rules.match(/data\.layout\.keys\(\)\.hasOnly\(\[([^\]]*)\]/)![1];
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : p.endsWith('.tsx') ? [p] : [];
    });
    const screens = new Set(files('src').flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/<CardBoard screen="([^"]+)"/g)].map((m) => m[1])));
    expect(screens.size).toBeGreaterThan(5);
    for (const screen of screens) {
      expect(allowed, screen).toContain(`'${screen}'`);
      expect(rules, screen).toContain(`cardLayoutOk(data.layout, '${screen}')`);
    }
  });
});
