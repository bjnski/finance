import type { Expense } from '@/db/types';
import { formatMKD, formatShortDate } from '@/utils/format';
import { maxEntry, sumAmounts, totalsBy } from '@/utils/aggregate';

// Four quick facts about the month's spending.
export function HighlightCards({ expenses, categoryName }: { expenses: Expense[]; categoryName: (id: string) => string }) {
  const total = sumAmounts(expenses);
  const biggest = expenses.reduce((m, e) => (e.amount > m.amount ? e : m), expenses[0]);
  const [topCatId, topCatAmt] = maxEntry(totalsBy(expenses, (e) => e.categoryId)) ?? ['', 0];
  const [busyDay, busyAmt] = maxEntry(totalsBy(expenses, (e) => e.date)) ?? ['', 0];
  const topCatPct = total > 0 ? Math.round((topCatAmt / total) * 100) : 0;

  return (
    <div className="grid grid-cols-2 gap-3">
      <Card label="Biggest expense" value={formatMKD(biggest.amount)} mono
        sub={`${categoryName(biggest.categoryId)}${biggest.description ? ` · ${biggest.description}` : ''} · ${formatShortDate(biggest.date)}`} />
      <Card label="Top category" value={categoryName(topCatId)} sub={`${formatMKD(topCatAmt)} · ${topCatPct}% of spend`} />
      <Card label="Transactions" value={String(expenses.length)} mono sub={`${formatMKD(Math.round(total / expenses.length))} average each`} />
      <Card label="Busiest day" value={busyDay ? formatShortDate(busyDay) : '—'} mono sub={formatMKD(busyAmt)} />
    </div>
  );
}

function Card({ label, value, sub, mono }: { label: string; value: string; sub: string; mono?: boolean }) {
  return (
    <div className="bg-white rounded-lg border border-rule p-4">
      <p className="eyebrow mb-1.5">{label}</p>
      <p className={`text-lg font-semibold text-ink truncate ${mono ? 'font-mono tabular-nums' : ''}`}>{value}</p>
      <p className="text-xs text-ink-soft mt-1 line-clamp-2">{sub}</p>
    </div>
  );
}
