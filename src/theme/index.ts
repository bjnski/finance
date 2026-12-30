import type { CSSProperties } from 'react';
import { color } from './tokens';

export { color, categoryColor, tint, type ColorToken } from './tokens';

// Shared Recharts styling, so every chart reads as one system. Recharts draws
// SVG, whose presentation attributes accept CSS variables.
export const chart = {
  tooltip: {
    borderRadius: '12px',
    border: `1px solid ${color('line-strong')}`,
    background: color('raised'),
    boxShadow: 'var(--shadow-pop)',
    fontSize: '13px',
    padding: '8px 12px',
    color: color('fg'),
  } satisfies CSSProperties,
  tooltipLabel: { color: color('fg-muted'), marginBottom: 2 },
  tooltipItem: { color: color('fg'), padding: 0 },
  axisTick: { fontSize: 12, fill: color('fg-muted') },
  axisLine: { stroke: color('line-strong') },
  grid: { stroke: color('line'), strokeDasharray: '3 4' },
  cursor: { fill: color('raised') },
  label: { fontSize: 12, fill: color('fg-muted') },
};

// How a figure stands: over a limit, ahead of pace, or fine.
export type Tone = 'danger' | 'warning' | 'success';
export const toneText: Record<Tone, string> = { danger: 'text-danger', warning: 'text-warning', success: 'text-success' };
export const toneBg: Record<Tone, string> = { danger: 'bg-danger', warning: 'bg-warning', success: 'bg-accent-strong' };

// The usual tone for spending against a limit: red past it, amber from 80%.
export const LIMIT_WARNING_PCT = 80;
export function limitTone(pct: number): Tone {
  return pct > 100 ? 'danger' : pct >= LIMIT_WARNING_PCT ? 'warning' : 'success';
}
