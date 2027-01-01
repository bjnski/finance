import { Delta } from '@/components/analysis/Delta';
import { formatMonthLabel, prevMonth } from '@/utils/format';
import { t } from '@/i18n/t';

// How a month's figure compares with the month before.
export function VsLastMonth({ month, current, previous, upIsGood = false }: { month: string; current: number; previous: number; upIsGood?: boolean }) {
  const before = formatMonthLabel(prevMonth(month)).split(' ')[0];
  if (previous <= 0) return <p className="mt-2 text-sm text-fg-muted">{t('Nothing to compare in {month}', { month: before })}</p>;
  const change = current - previous;
  return (
    <p className="mt-2 flex items-baseline gap-1.5 text-sm text-fg-muted">
      <Delta value={change} pct={Math.round((change / previous) * 100)} upIsGood={upIsGood} size="sm" />
      <span>{t('on {month}', { month: before })}</span>
    </p>
  );
}
