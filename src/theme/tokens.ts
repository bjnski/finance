import { tx } from '@/i18n/t';
// Colour tokens as CSS variables, for code that styles outside class names:
// chart fills and strokes, inline styles. The values live in
// src/styles/theme.css; nothing here repeats them.

export const COLOR_TOKENS = [
  'canvas', 'surface', 'raised', 'overlay',
  'fg', 'fg-muted',
  'line', 'line-strong',
  'accent', 'accent-strong', 'on-accent',
  'highlight', 'success', 'warning', 'danger', 'transfer',
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];

/** `var(--color-…)` for a token, usable in SVG attributes and inline styles. */
export const color = (token: ColorToken) => `var(--color-${token})`;

/** How many category colours theme.css defines (`--color-cat-1` …). */
export const CATEGORY_COLOR_COUNT = 12;

/** What each category colour slot looks like, for labels (matches theme.css). */
/** Shown through t(). */
export const CATEGORY_COLOR_NAMES = [
  tx('Orange'), tx('Blue'), tx('Purple'), tx('Teal'), tx('Yellow'), tx('Pink'), tx('Indigo'), tx('Lime'), tx('Coral'), tx('Sky'), tx('Tan'), tx('Grey'),
] as const satisfies readonly string[] & { length: typeof CATEGORY_COLOR_COUNT };

/** The category colour in slot `slot` (wraps around). */
export const categoryColor = (slot: number) =>
  `var(--color-cat-${(((slot % CATEGORY_COLOR_COUNT) + CATEGORY_COLOR_COUNT) % CATEGORY_COLOR_COUNT) + 1})`;

/** A colour at `percent`% strength over transparent, e.g. a tinted icon backdrop. */
export const tint = (cssColor: string, percent: number) =>
  `color-mix(in srgb, ${cssColor} ${percent}%, transparent)`;
