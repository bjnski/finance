// How the app looks: light, dark, the device's setting, or a custom theme
// built on one of them. The choice is kept on this device. The palettes live
// in src/styles/theme.css (dark) and theme-light.css; a custom theme only
// overrides a few of their tokens and derives the rest from them.

export type ThemeMode = 'system' | 'light' | 'dark' | 'custom';
export type ThemeBase = 'light' | 'dark';

/** The colours someone picked for a custom theme; anything left out comes from its base. */
export interface CustomTheme {
  base: ThemeBase;
  accent?: string;
  canvas?: string;
  surface?: string;
  fg?: string;
}

/** The colours a custom theme can set, in the order they're offered. */
export const CUSTOM_COLORS = ['accent', 'canvas', 'surface', 'fg'] as const;
export type CustomColor = (typeof CUSTOM_COLORS)[number];

export interface Appearance {
  mode: ThemeMode;
  custom: CustomTheme;
}

export const DEFAULT_APPEARANCE: Appearance = { mode: 'dark', custom: { base: 'dark' } };

export const STORAGE_KEY = 'appearance';
const MODES: readonly ThemeMode[] = ['system', 'light', 'dark', 'custom'];
const HEX = /^#[0-9a-f]{6}$/i;

/** Reads a stored appearance, keeping only what's valid. */
export function parseAppearance(raw: string | null): Appearance {
  try {
    const data = JSON.parse(raw ?? 'null') as Partial<Appearance> | null;
    if (!data || typeof data !== 'object') return DEFAULT_APPEARANCE;
    const mode = MODES.includes(data.mode as ThemeMode) ? (data.mode as ThemeMode) : DEFAULT_APPEARANCE.mode;
    const c = (data.custom ?? {}) as Partial<CustomTheme>;
    const custom: CustomTheme = { base: c.base === 'light' ? 'light' : 'dark' };
    for (const key of CUSTOM_COLORS) {
      const value = c[key];
      if (typeof value === 'string' && HEX.test(value)) custom[key] = value.toLowerCase();
    }
    return { mode, custom };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

/** The palette a mode starts from. */
export function resolveBase(appearance: Appearance, prefersDark: boolean): ThemeBase {
  switch (appearance.mode) {
    case 'light': return 'light';
    case 'dark': return 'dark';
    case 'system': return prefersDark ? 'dark' : 'light';
    case 'custom': return appearance.custom.base;
  }
}

const mix = (a: string, percent: number, b: string) => `color-mix(in srgb, ${a} ${percent}%, ${b})`;
const v = (token: string) => `var(--color-${token})`;

/**
 * The CSS variables a custom theme sets. Picked colours are used as they are;
 * the tokens that go with them (hover, borders, muted text, text on buttons)
 * are mixed from them so they stay in step.
 */
export function customThemeVars(custom: CustomTheme): Record<string, string> {
  const vars: Record<string, string> = {};
  if (custom.accent) {
    vars['--color-accent'] = custom.accent;
    vars['--color-accent-strong'] = mix(custom.accent, 85, custom.base === 'dark' ? 'white' : 'black');
    vars['--color-on-accent'] = luminance(custom.accent) > 0.4 ? 'black' : 'white';
  }
  if (custom.canvas) vars['--color-canvas'] = custom.canvas;
  if (custom.surface) vars['--color-surface'] = custom.surface;
  if (custom.fg) vars['--color-fg'] = custom.fg;
  if (custom.surface || custom.fg) {
    vars['--color-raised'] = mix(v('surface'), 92, v('fg'));
    vars['--color-line'] = mix(v('surface'), 90, v('fg'));
    vars['--color-line-strong'] = mix(v('surface'), 80, v('fg'));
    vars['--color-fg-muted'] = mix(v('fg'), 62, v('surface'));
  }
  return vars;
}

/** Every variable a custom theme may set, so switching away clears them all. */
const CUSTOM_VARS = [
  '--color-accent', '--color-accent-strong', '--color-on-accent', '--color-canvas', '--color-surface',
  '--color-fg', '--color-raised', '--color-line', '--color-line-strong', '--color-fg-muted',
];

/** Relative luminance of a #rrggbb colour (0 black … 1 white). */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours (1 … 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// In the browser.

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

export function loadAppearance(): Appearance {
  return parseAppearance(localStorage.getItem(STORAGE_KEY));
}

export function saveAppearance(appearance: Appearance) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
}

/** Puts a theme on the page: the base palette, any custom colours, and the browser bar's colour. */
export function applyAppearance(appearance: Appearance) {
  const root = document.documentElement;
  root.dataset.theme = resolveBase(appearance, darkQuery().matches);
  for (const name of CUSTOM_VARS) root.style.removeProperty(name);
  if (appearance.mode === 'custom') {
    for (const [name, value] of Object.entries(customThemeVars(appearance.custom))) root.style.setProperty(name, value);
  }
  const canvas = getComputedStyle(root).getPropertyValue('--color-canvas').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', canvas);
}

const CHANGE_EVENT = 'appearancechange';

/** Applies and saves a theme, and tells everything showing it. */
export function setAppearance(next: Appearance) {
  applyAppearance(next);
  saveAppearance(next);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Calls `onChange` when the theme changes: here, in another tab, or the device's light or dark setting. */
export function subscribeAppearance(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY) onChange(); };
  const query = darkQuery();
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  query.addEventListener('change', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
    query.removeEventListener('change', onChange);
  };
}

/** Applies the saved theme, and keeps it applied as the device setting or another tab changes it. */
export function startAppearance() {
  applyAppearance(loadAppearance());
  subscribeAppearance(() => applyAppearance(loadAppearance()));
}

/** Whether the page is dark right now. */
export function isDarkNow(appearance: Appearance): boolean {
  return resolveBase(appearance, darkQuery().matches) === 'dark';
}

/**
 * Light or dark, from a quick switch: a custom theme keeps its colours and
 * changes its base; any other choice becomes plain light or dark.
 */
export function withDark(appearance: Appearance, dark: boolean): Appearance {
  const base: ThemeBase = dark ? 'dark' : 'light';
  return appearance.mode === 'custom' ? { ...appearance, custom: { ...appearance.custom, base } } : { ...appearance, mode: base };
}

/** A token's current value on the page, as a hex colour. */
export function currentColor(token: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${token}`).trim();
}
