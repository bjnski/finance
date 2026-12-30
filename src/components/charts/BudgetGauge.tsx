import type { ReactNode } from 'react';
import { color as token } from '@/theme';
import { useGlow } from './useGlow';

const VIEW = 100;
const C = VIEW / 2;
const R = 42; // the arc's radius
const STROKE = 6;
const INNER = 33; // the disc in the middle
const START = 135; // degrees, clockwise from 3 o'clock: bottom left
const SWEEP = 270; // open at the bottom

const point = (deg: number) => {
  const rad = (deg * Math.PI) / 180;
  return { x: C + R * Math.cos(rad), y: C + R * Math.sin(rad) };
};

/** An arc clockwise from `from` to `to` degrees. */
function arc(from: number, to: number) {
  const a = point(from);
  const b = point(to);
  return `M ${a.x} ${a.y} A ${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

// A budget as a gauge: a glowing arc of what's left, running out from the
// bottom left as money is spent; a white knob marks how far spending has got.
// Whatever goes in the middle sits on a dark disc.
export function BudgetGauge({ used, color, size = 80, children }: {
  /** The share of the budget spent, 0–1 (more is over). */
  used: number;
  color: string;
  size?: number;
  children?: ReactNode;
}) {
  const glow = useGlow();
  const share = Math.max(0, Math.min(1, used));
  const at = START + share * SWEEP;
  const knob = point(at);
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="absolute inset-0 overflow-visible" aria-hidden>
        {glow.defs}
        <path d={arc(START, START + SWEEP)} fill="none" stroke={token('raised')} strokeWidth={STROKE} strokeLinecap="round" />
        {share < 1 && <path d={arc(at, START + SWEEP)} fill="none" stroke={color} strokeWidth={STROKE} strokeLinecap="round" filter={glow.filter} />}
        {used > 1 && <path d={arc(START, START + SWEEP)} fill="none" stroke={color} strokeWidth={STROKE} strokeLinecap="round" filter={glow.filter} opacity={0.55} />}
        <circle cx={C} cy={C} r={INNER} fill={token('raised')} />
        <circle cx={knob.x} cy={knob.y} r={STROKE * 0.85} fill={token('fg')} stroke={token('canvas')} strokeWidth={1.5} />
      </svg>
      <span className="relative flex flex-col items-center">{children}</span>
    </span>
  );
}
