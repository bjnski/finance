import { describe, expect, it } from 'vitest';
import { categoryPalette, colors } from './palette.js';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('palette', () => {
  it('keeps every category colour readable on white', () => {
    for (const c of categoryPalette) expect(contrast(c, '#FFFFFF')).toBeGreaterThanOrEqual(3);
  });
  it('has no duplicates', () => {
    expect(new Set(categoryPalette).size).toBe(categoryPalette.length);
  });
  it('keeps body ink readable on paper', () => {
    expect(contrast(colors.ink, colors.paper)).toBeGreaterThanOrEqual(7);
    expect(contrast(colors.inkSoft, colors.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.inkSoft, colors.panel)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.debit, colors.panel)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.caution, colors.panel)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps text readable on the green note', () => {
    expect(contrast('#FFFFFF', colors.note)).toBeGreaterThanOrEqual(7);
    expect(contrast(colors.brass, colors.note)).toBeGreaterThanOrEqual(3);
  });
});
