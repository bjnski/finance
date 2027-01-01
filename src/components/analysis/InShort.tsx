import type { ReactNode } from 'react';
import { Panel } from '@/components/ui/Panel';
import { richText } from '@/components/ui/richText';
import { formatMKD, prevMonth } from '@/utils/format';
import { stillDue, type CategoryBaseline, type MonthComparison, type Recurring, type ShopTotal } from '@/utils/analysis';
import { t, tn } from '@/i18n/t';
import { monthName } from './monthName';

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
  const prev = monthName(prevMonth(month));
  const lines: { key: string; tone?: 'danger' | 'success'; text: ReactNode }[] = [];

  const { total, prevTotal } = comparison;
  if (prevTotal > 0 && total > 0) {
    const pct = Math.round(((total - prevTotal) / prevTotal) * 100);
    const amounts = { pct: <F>{Math.abs(pct)}%</F>, total: <F>{formatMKD(total)}</F>, previous: <F>{formatMKD(prevTotal)}</F> };
    const sentence = pct === 0
      ? (inProgress ? t('Spending is the same as at this point in {month}.', { month: prev }) : t('Spending is the same as in {month}.', { month: prev }))
      : pct > 0
        ? (inProgress
          ? t('Spending is {pct} higher than at this point in {month}: {total} against {previous}.', { month: prev })
          : t('Spending is {pct} higher than in {month}: {total} against {previous}.', { month: prev }))
        : (inProgress
          ? t('Spending is {pct} lower than at this point in {month}: {total} against {previous}.', { month: prev })
          : t('Spending is {pct} lower than in {month}: {total} against {previous}.', { month: prev }));
    lines.push({ key: 'cmp', tone: pct === 0 ? undefined : pct > 0 ? 'danger' : 'success', text: richText(sentence, amounts) });
  }

  for (const row of baseline.filter((r) => r.flagged).slice(0, 2)) {
    const category = categoryName(row.categoryId);
    const amounts = { current: <F>{formatMKD(row.current)}</F>, usual: <F>{formatMKD(row.usual)}</F> };
    lines.push({
      key: `cat-${row.categoryId}`,
      tone: 'danger',
      text: richText(
        row.usual > 0
          ? (inProgress
            ? t('{category} is well above usual: {current} against a usual {usual} by this day.', { category })
            : t('{category} is well above usual: {current} against a usual {usual}.', { category }))
          : t('{category} is new this month: {current}.', { category }),
        amounts,
      ),
    });
  }

  if (topShop) {
    lines.push({
      key: 'shop',
      text: richText(
        tn(topShop.count, 'The most went to {shop}: {amount} over {n} visit.', 'The most went to {shop}: {amount} over {n} visits.', { shop: topShop.label }),
        { amount: <F>{formatMKD(topShop.amount)}</F> },
      ),
    });
  }

  const due = stillDue(recurring);
  if (inProgress && due.length > 0) {
    const sum = due.reduce((s, r) => s + r.monthly, 0);
    const names = due.map((r) => r.label).slice(0, 3).join(', ');
    lines.push({
      key: 'due',
      text: richText(
        due.length > 3
          ? t('Regular payments still to come: about {amount} ({names} and more).', { names })
          : t('Regular payments still to come: about {amount} ({names}).', { names }),
        { amount: <F>{formatMKD(sum)}</F> },
      ),
    });
  }

  if (lines.length === 0) return null;
  return (
    <Panel title={t('In short')}>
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
