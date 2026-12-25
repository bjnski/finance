import type { CSSProperties } from 'react';
import { categoryPalette, colors } from './palette.js';

export { categoryPalette, colors };

export const SANS = 'Golos Text, system-ui, sans-serif';
export const FIG = 'Spectral, Georgia, serif';

// Shared Recharts styling, so every chart reads as one system.
export const chart = {
  tooltip: {
    borderRadius: '10px',
    border: 'none',
    background: colors.note,
    boxShadow: '0 6px 20px rgba(18, 62, 51, 0.25)',
    fontSize: '13px',
    fontFamily: SANS,
    padding: '8px 12px',
    color: '#FFFFFF',
  } satisfies CSSProperties,
  tooltipLabel: { color: '#B9CBBF', marginBottom: 2 },
  tooltipItem: { color: '#FFFFFF', padding: 0 },
  axisTick: { fontSize: 12, fill: colors.inkSoft, fontFamily: SANS },
  axisLine: { stroke: colors.ruleBold },
  cursor: { fill: colors.ledgerbar },
  label: { fontSize: 12, fill: colors.inkSoft, fontFamily: FIG },
};

// Stable colour for the category at `index` in the name-ordered list.
export const categoryColor = (index: number) => categoryPalette[index % categoryPalette.length];

export type Tone = 'debit' | 'credit' | 'caution';
export const toneText: Record<Tone, string> = { debit: 'text-debit', credit: 'text-credit', caution: 'text-caution' };
export const toneBg: Record<Tone, string> = { debit: 'bg-debit', credit: 'bg-note-soft', caution: 'bg-brass' };

// The usual colour for spending against a limit: red past it, ochre from 80%.
export function limitTone(pct: number): Tone {
  return pct > 100 ? 'debit' : pct >= 80 ? 'caution' : 'credit';
}
