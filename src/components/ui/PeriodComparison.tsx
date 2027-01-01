import { formatMKD } from '@/utils/format';
import { t } from '@/i18n/t';

// A period's total against the one before: "▲ 12% more than last month
// (4.500 ден)". `moreIsGood` colours a rise green (income) or red (spending).
// `label` is the English name of the period before (see periods.ts).
export function PeriodComparison({ total, previous, label, moreIsGood = false }: {
  total: number;
  previous: number | null;
  label: string;
  moreIsGood?: boolean;
}) {
  if (previous === null) return <p className="mt-2 text-sm text-fg-muted">{t('No earlier period to compare with')}</p>;
  const before = t(label);
  if (previous === 0) return <p className="mt-2 text-sm text-fg-muted">{t('Nothing at {label}', { label: before })}</p>;
  const change = total - previous;
  const pct = Math.round((Math.abs(change) / previous) * 100);
  if (pct === 0) return <p className="money mt-2 text-sm text-fg-muted">{t('About the same as {label} ({amount})', { label: before, amount: formatMKD(previous) })}</p>;
  const good = change > 0 === moreIsGood;
  // The coloured change sits where {change} is in the sentence.
  const [lead, rest = ''] = t('{change} than {label} ({amount})', { label: before, amount: formatMKD(previous) }).split('{change}');
  return (
    <p className="money mt-2 text-sm text-fg-muted">
      {lead}
      <span className={good ? 'text-success' : 'text-danger'}>{change > 0 ? '▲' : '▼'} {change > 0 ? t('{pct}% more', { pct }) : t('{pct}% less', { pct })}</span>
      {rest}
    </p>
  );
}
