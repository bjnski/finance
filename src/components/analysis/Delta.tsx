import { formatMKD } from '@/utils/format';
import { t } from '@/i18n/t';

// "▲ 1.200 ден" in coral for more spending, "▼" in green for less. For money
// where more is better (income), `upIsGood` swaps the colours.
export function Delta({ value, pct, upIsGood = false, size = 'xs', className = '' }: { value: number; pct?: number | null; upIsGood?: boolean; size?: 'xs' | 'sm'; className?: string }) {
  const text = size === 'sm' ? 'text-sm' : 'text-xs';
  if (value === 0) return <span className={`${text} text-fg-muted ${className}`}>{t('no change')}</span>;
  const up = value > 0;
  return (
    <span className={`money ${text} font-medium whitespace-nowrap ${up === upIsGood ? 'text-success' : 'text-danger'} ${className}`}>
      {up ? '▲' : '▼'} {formatMKD(Math.abs(value))}
      {pct !== undefined && pct !== null && ` (${up ? '+' : '−'}${Math.abs(pct)}%)`}
    </span>
  );
}
