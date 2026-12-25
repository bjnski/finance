import type { CSSProperties } from 'react';
import { categoryPalette, colors } from './palette.js';

export { categoryPalette, colors };

export const MONO = 'IBM Plex Mono, ui-monospace, monospace';

// Shared Recharts styling, so every chart reads as one system.
export const chart = {
  tooltip: {
    borderRadius: '6px',
    border: `1px solid ${colors.ruleBold}`,
    background: colors.paper,
    boxShadow: 'none',
    fontSize: '12px',
    fontFamily: MONO,
    padding: '6px 10px',
    color: colors.ink,
  } satisfies CSSProperties,
  axisTick: { fontSize: 11, fill: colors.inkSoft, fontFamily: MONO },
  axisLine: { stroke: colors.ruleBold },
  cursor: { fill: colors.ledgerbar },
  label: { fontSize: 10, fill: colors.inkSoft, fontFamily: MONO },
};

// Stable colour for the category at `index` in the name-ordered list.
export const categoryColor = (index: number) => categoryPalette[index % categoryPalette.length];

export type Tone = 'debit' | 'credit' | 'caution';
export const toneText: Record<Tone, string> = { debit: 'text-debit', credit: 'text-credit', caution: 'text-caution' };
export const toneBg: Record<Tone, string> = { debit: 'bg-debit', credit: 'bg-credit', caution: 'bg-caution' };

// The usual colour for spending against a limit: red past it, ochre from 80%.
export function limitTone(pct: number): Tone {
  return pct > 100 ? 'debit' : pct >= 80 ? 'caution' : 'credit';
}
