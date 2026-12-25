import { formatMKD } from '@/utils/format';

// "▲ 1.200 ден" in red for more spending, "▼" in green for less.
export function Delta({ value, pct, className = '' }: { value: number; pct?: number | null; className?: string }) {
  if (value === 0) return <span className={`text-xs text-ink-soft ${className}`}>no change</span>;
  const up = value > 0;
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${up ? 'text-debit' : 'text-note-soft'} ${className}`}>
      {up ? '▲' : '▼'} {formatMKD(Math.abs(value))}
      {pct !== undefined && pct !== null && ` (${up ? '+' : '−'}${Math.abs(pct)}%)`}
    </span>
  );
}
