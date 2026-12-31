import { describe, expect, it } from 'vitest';
import { DEFAULT_APPEARANCE, contrast, customThemeVars, parseAppearance, resolveBase } from './appearance';

describe('the saved appearance', () => {
  it('falls back to the default for nothing or junk', () => {
    expect(parseAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance('not json')).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance('{"mode":"neon"}').mode).toBe(DEFAULT_APPEARANCE.mode);
  });

  it('keeps valid colours and drops the rest', () => {
    const a = parseAppearance(JSON.stringify({ mode: 'custom', custom: { base: 'light', accent: '#FF8800', fg: 'red', canvas: '#12' } }));
    expect(a).toEqual({ mode: 'custom', custom: { base: 'light', accent: '#ff8800' } });
  });
});

describe('which palette a mode uses', () => {
  it('follows the device for System, and the chosen base for Custom', () => {
    expect(resolveBase({ mode: 'system', custom: { base: 'dark' } }, true)).toBe('dark');
    expect(resolveBase({ mode: 'system', custom: { base: 'dark' } }, false)).toBe('light');
    expect(resolveBase({ mode: 'custom', custom: { base: 'light' } }, true)).toBe('light');
    expect(resolveBase({ mode: 'light', custom: { base: 'dark' } }, true)).toBe('light');
  });
});

describe('a custom theme', () => {
  it('sets nothing until a colour is picked', () => {
    expect(customThemeVars({ base: 'dark' })).toEqual({});
  });

  it('derives hover and button text from the accent', () => {
    const vars = customThemeVars({ base: 'dark', accent: '#2a4bd7' });
    expect(vars['--color-accent']).toBe('#2a4bd7');
    expect(vars['--color-accent-strong']).toContain('#2a4bd7');
    expect(vars['--color-on-accent']).toBe('white');
    expect(customThemeVars({ base: 'dark', accent: '#f5e663' })['--color-on-accent']).toBe('black');
  });

  it('keeps borders and muted text in step with picked cards and text', () => {
    const vars = customThemeVars({ base: 'light', surface: '#fdf6e3', fg: '#073642' });
    expect(vars['--color-surface']).toBe('#fdf6e3');
    expect(vars['--color-fg']).toBe('#073642');
    for (const derived of ['--color-raised', '--color-line', '--color-line-strong', '--color-fg-muted']) {
      expect(vars[derived]).toMatch(/^color-mix\(/);
    }
  });

  it('measures contrast as WCAG does', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrast('#777777', '#777777')).toBeCloseTo(1);
  });
});
