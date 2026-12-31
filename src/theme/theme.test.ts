import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readColorTokens } from './readTokens';
import { COLOR_TOKENS, CATEGORY_COLOR_COUNT } from './tokens';

const dark = readColorTokens();
const light = { ...dark, ...readColorTokens(readFileSync(join(__dirname, '../styles/theme-light.css'), 'utf8')) };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

it('gives the light theme its own value for every colour', () => {
  const own = readColorTokens(readFileSync(join(__dirname, '../styles/theme-light.css'), 'utf8'));
  for (const name of Object.keys(dark)) expect(own[name], name).toMatch(/^#/);
});

describe.each([['dark', dark], ['light', light]])('the %s theme', (_, t) => {
  const categories = Array.from({ length: CATEGORY_COLOR_COUNT }, (_, i) => t[`cat-${i + 1}`]);

  it('defines every token the code refers to', () => {
    for (const name of COLOR_TOKENS) expect(t[name], name).toMatch(/^#/);
    for (const c of categories) expect(c).toMatch(/^#/);
  });

  it('keeps text readable on every surface', () => {
    for (const bg of [t.canvas, t.surface, t.raised]) {
      expect(contrast(t.fg, bg)).toBeGreaterThanOrEqual(7);
      expect(contrast(t['fg-muted'], bg)).toBeGreaterThanOrEqual(4.5);
    }
    for (const tone of [t.accent, t.success, t.warning, t.danger, t.highlight, t.transfer]) {
      expect(contrast(tone, t.surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps labels readable on filled buttons and badges', () => {
    for (const fill of [t.accent, t.danger]) expect(contrast(t['on-accent'], fill)).toBeGreaterThanOrEqual(3);
  });

  it('has distinct category colours that read on cards', () => {
    expect(new Set(categories).size).toBe(categories.length);
    for (const c of categories) expect(contrast(c, t.surface)).toBeGreaterThanOrEqual(3);
  });
});

// Colours belong in theme.css. A hex value or rgb() in a component means a
// colour the theme doesn't know about.
describe('no hardcoded colours', () => {
  const ALLOWED = new Set(['src/components/ui/GoogleLogo.tsx']); // Google's brand colours
  const src = join(__dirname, '..');
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
  });

  it('keeps colour values out of components and utilities', () => {
    const offenders = files(src)
      .map((f) => ({ f: relative(join(src, '..'), f), text: readFileSync(f, 'utf8') }))
      .filter(({ f }) => !ALLOWED.has(f))
      .flatMap(({ f, text }) => [...text.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|rgba?\(/g)].map((m) => `${f}: ${m[0]}`));
    expect(offenders).toEqual([]);
  });
});
