import { Panel } from '@/components/ui/Panel';
import { formatMKD, prevMonth } from '@/utils/format';
import type { MonthComparison as Comparison } from '@/utils/analysis';
import { Delta } from './Delta';
import { monthName } from './monthName';
import { t } from '@/i18n/t';

// This month against last month. While the month is in progress both are cut
// at today's date, so it's like for like.
export function MonthComparison({ month, comparison, categoryName }: {
  month: string;
  comparison: Comparison;
  categoryName: (id: string) => string;
}) {
  const prev = prevMonth(month);
  const { total, prevTotal, cutoffDay, movers } = comparison;
  const delta = total - prevTotal;
  const pct = prevTotal > 0 ? Math.round((delta / prevTotal) * 100) : null;
  const title = t('Against {month}', { month: monthName(prev) });
  const aside = cutoffDay ? t('Days 1–{day} of each', { day: cutoffDay }) : t('Whole months');

  return (
    <Panel title={title} aside={aside}>
      {prevTotal === 0 && total === 0 ? (
        <p className="text-sm text-fg-muted">{t('No spending in either period yet.')}</p>
      ) : prevTotal === 0 ? (
        <p className="text-sm text-fg-muted">{cutoffDay ? t('No spending recorded by this date last month to compare against.') : t('No spending recorded last month to compare against.')}</p>
      ) : (
        <>
          <div className="flex items-baseline justify-between border-b border-line pb-3 mb-3">
            <span className="text-sm text-fg">{cutoffDay ? t('Spent so far') : t('Total spend')}</span>
            <span className="whitespace-nowrap">
              <span className="fig text-xl font-semibold text-fg">{formatMKD(total)}</span>
              <Delta value={delta} pct={pct} className="ml-2" />
            </span>
          </div>
          {movers.length > 0 && (
            <>
              <p className="eyebrow mb-1.5">{t('Biggest changes')}</p>
              <ul className="space-y-1.5">
                {movers.map(({ categoryId, delta: d }) => (
                  <li key={categoryId} className="flex items-center justify-between text-sm">
                    <span className="text-fg">{categoryName(categoryId)}</span>
                    <Delta value={d} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Panel>
  );
}
