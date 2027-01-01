import type { Expense } from '@/db/types';
import { formatMKD, formatShortDate } from '@/utils/format';
import { maxEntry, sumAmounts, totalsBy } from '@/utils/aggregate';
import { t } from '@/i18n/t';

// Four quick facts about the month's spending.
export function HighlightCards({ expenses, categoryName }: { expenses: Expense[]; categoryName: (id: string) => string }) {
  const total = sumAmounts(expenses);
  const biggest = expenses.reduce((m, e) => (e.amount > m.amount ? e : m), expenses[0]);
  const [topCatId, topCatAmt] = maxEntry(totalsBy(expenses, (e) => e.categoryId)) ?? ['', 0];
  const [busyDay, busyAmt] = maxEntry(totalsBy(expenses, (e) => e.date)) ?? ['', 0];
  const topCatPct = total > 0 ? Math.round((topCatAmt / total) * 100) : 0;

  return (
    <div className="grid grid-cols-2 gap-3">
      <Card label={t('Biggest expense')} value={formatMKD(biggest.amount)} mono
        sub={`${biggest.description || categoryName(biggest.categoryId)}, ${formatShortDate(biggest.date)}`} />
      <Card label={t('Top category')} value={categoryName(topCatId)} moneySub sub={t('{amount}, {pct}% of spending', { amount: formatMKD(topCatAmt), pct: topCatPct })} />
      <Card label={t('Transactions')} value={String(expenses.length)} mono moneySub sub={t('{amount} average each', { amount: formatMKD(Math.round(total / expenses.length)) })} />
      <Card label={t('Busiest day')} value={busyDay ? formatShortDate(busyDay) : '—'} mono moneySub sub={formatMKD(busyAmt)} />
    </div>
  );
}

function Card({ label, value, sub, mono, moneySub }: {
  label: string;
  value: string;
  sub: string;
  mono?: boolean;
  /** The line under the value holds an amount, so it blurs with amounts hidden. */
  moneySub?: boolean;
}) {
  return (
    <div className="rounded-control bg-raised p-4">
      <p className="eyebrow">{label}</p>
      <p className={`mt-1 truncate text-fg ${mono ? 'fig text-headline font-semibold leading-tight' : 'py-0.5 text-lg font-semibold leading-tight'}`}>{value}</p>
      <p className={`mt-1 line-clamp-2 text-xs text-fg-muted ${moneySub ? 'money' : ''}`}>{sub}</p>
    </div>
  );
}
