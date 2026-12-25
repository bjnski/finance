import { Panel } from '@/components/ui/Panel';
import { formatMKD, formatMonthLabel, prevMonth } from '@/utils/format';
import type { MonthComparison as Comparison } from '@/utils/analysis';
import { Delta } from './Delta';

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
  const title = `Against ${formatMonthLabel(prev).split(' ')[0]}`;
  const aside = cutoffDay ? `Days 1–${cutoffDay} of each` : 'Whole months';

  return (
    <Panel title={title} aside={aside}>
      {prevTotal === 0 && total === 0 ? (
        <p className="text-sm text-ink-soft">No spending in either period yet.</p>
      ) : prevTotal === 0 ? (
        <p className="text-sm text-ink-soft">No spending recorded {cutoffDay ? 'by this date ' : ''}last month to compare against.</p>
      ) : (
        <>
          <div className="flex items-baseline justify-between border-b border-rule pb-3 mb-3">
            <span className="text-sm text-ink">{cutoffDay ? 'Spent so far' : 'Total spend'}</span>
            <span className="whitespace-nowrap">
              <span className="fig text-lg font-semibold text-ink">{formatMKD(total)}</span>
              <Delta value={delta} pct={pct} className="ml-2" />
            </span>
          </div>
          {movers.length > 0 && (
            <>
              <p className="eyebrow mb-1.5">Biggest changes</p>
              <ul className="space-y-1.5">
                {movers.map(({ categoryId, delta: d }) => (
                  <li key={categoryId} className="flex items-center justify-between text-sm">
                    <span className="text-ink">{categoryName(categoryId)}</span>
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
