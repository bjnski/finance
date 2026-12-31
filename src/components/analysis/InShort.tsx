import type { ReactNode } from 'react';
import { Panel } from '@/components/ui/Panel';
import { formatMKD, formatMonthLabel, prevMonth } from '@/utils/format';
import { stillDue, type CategoryBaseline, type MonthComparison, type Recurring, type ShopTotal } from '@/utils/analysis';

const F = ({ children }: { children: ReactNode }) => <span className="fig font-semibold text-fg">{children}</span>;

// The few things worth knowing about the month, in plain sentences, before
// the charts and tables that back them up.
export function InShort({ month, inProgress, comparison, baseline, topShop, recurring, categoryName }: {
  month: string;
  inProgress: boolean;
  comparison: MonthComparison;
  baseline: CategoryBaseline[];
  topShop?: ShopTotal;
  recurring: Recurring[];
  categoryName: (id: string) => string;
}) {
  const prev = formatMonthLabel(prevMonth(month)).split(' ')[0];
  const lines: { key: string; tone?: 'danger' | 'success'; text: ReactNode }[] = [];

  const { total, prevTotal } = comparison;
  if (prevTotal > 0 && total > 0) {
    const pct = Math.round(((total - prevTotal) / prevTotal) * 100);
    const when = inProgress ? `at this point in ${prev}` : `in ${prev}`;
    lines.push(pct === 0
      ? { key: 'cmp', text: <>Spending is the same as {when}.</> }
      : { key: 'cmp', tone: pct > 0 ? 'danger' : 'success', text: <>Spending is <F>{Math.abs(pct)}%</F> {pct > 0 ? 'higher' : 'lower'} than {when}: <F>{formatMKD(total)}</F> against <F>{formatMKD(prevTotal)}</F>.</> });
  }

  for (const row of baseline.filter((r) => r.flagged).slice(0, 2)) {
    lines.push({
      key: `cat-${row.categoryId}`,
      tone: 'danger',
      text: row.usual > 0
        ? <>{categoryName(row.categoryId)} is well above usual: <F>{formatMKD(row.current)}</F> against a usual <F>{formatMKD(row.usual)}</F>{inProgress ? ' by this day' : ''}.</>
        : <>{categoryName(row.categoryId)} is new this month: <F>{formatMKD(row.current)}</F>.</>,
    });
  }

  if (topShop) {
    lines.push({ key: 'shop', text: <>The most went to {topShop.label}: <F>{formatMKD(topShop.amount)}</F> over {topShop.count} visit{topShop.count === 1 ? '' : 's'}.</> });
  }

  const due = stillDue(recurring);
  if (inProgress && due.length > 0) {
    const sum = due.reduce((s, r) => s + r.monthly, 0);
    lines.push({ key: 'due', text: <>Regular payments still to come: about <F>{formatMKD(sum)}</F> ({due.map((r) => r.label).slice(0, 3).join(', ')}{due.length > 3 ? ' and more' : ''}).</> });
  }

  if (lines.length === 0) return null;
  return (
    <Panel title="In short">
      <ul className="-my-1 divide-y divide-line">
        {lines.map((l) => (
          <li key={l.key} className="flex gap-3 py-2 leading-relaxed">
            <span aria-hidden className={`mt-[0.55em] size-2 shrink-0 rounded-full ${l.tone === 'danger' ? 'bg-danger' : l.tone === 'success' ? 'bg-success' : 'bg-line-strong'}`} />
            <span className="text-fg-muted">{l.text}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
