import { formatMKD } from '@/utils/format';

// A period's total against the one before: "▲ 12% more than last month
// (4.500 ден)". `moreIsGood` colours a rise green (income) or red (spending).
export function PeriodComparison({ total, previous, label, moreIsGood = false }: {
  total: number;
  previous: number | null;
  label: string;
  moreIsGood?: boolean;
}) {
  if (previous === null) return <p className="mt-2 text-sm text-fg-muted">No earlier period to compare with</p>;
  if (previous === 0) return <p className="mt-2 text-sm text-fg-muted">Nothing at {label}</p>;
  const change = total - previous;
  const pct = Math.round((Math.abs(change) / previous) * 100);
  if (pct === 0) return <p className="money mt-2 text-sm text-fg-muted">About the same as {label} ({formatMKD(previous)})</p>;
  const good = change > 0 === moreIsGood;
  return (
    <p className="money mt-2 text-sm text-fg-muted">
      <span className={good ? 'text-success' : 'text-danger'}>{change > 0 ? '▲' : '▼'} {pct}% {change > 0 ? 'more' : 'less'}</span>
      {' '}than {label} ({formatMKD(previous)})
    </p>
  );
}
