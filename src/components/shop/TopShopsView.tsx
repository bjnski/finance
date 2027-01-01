import { useMemo, useState } from 'react';
import type { View } from '@/navigation';
import { useHouseholdData } from '@/context/householdDataContext';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { sumAmounts } from '@/utils/aggregate';
import { topShops, type ShopTotal } from '@/utils/analysis';
import { CURRENCY, formatMKD, formatMonthLabel, formatMonthShort, formatNumber, recentMonths } from '@/utils/format';
import { toLatin } from '@/utils/merchant';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Segmented } from '@/components/ui/Segmented';
import { inputClass, selectClass } from '@/components/ui/field';
import { Delta } from '@/components/analysis/Delta';
import { t, tn, tx } from '@/i18n/t';

type Span = '1' | '3' | '12';
const SPANS: { value: Span; label: string }[] = [
  { value: '1', label: tx('Month') },
  { value: '3', label: tx('3 months') },
  { value: '12', label: tx('12 months') },
];

type Sort = 'amount' | 'visits' | 'average' | 'change' | 'name';
const SORTS: { value: Sort; label: string; compare: (a: ShopTotal, b: ShopTotal) => number }[] = [
  { value: 'amount', label: tx('Most spent'), compare: (a, b) => b.amount - a.amount },
  { value: 'visits', label: tx('Most visits'), compare: (a, b) => b.count - a.count || b.amount - a.amount },
  { value: 'average', label: tx('Biggest average visit'), compare: (a, b) => b.amount / b.count - a.amount / a.count },
  { value: 'change', label: tx('Biggest rise'), compare: (a, b) => (b.amount - b.prevAmount) - (a.amount - a.prevAmount) },
  { value: 'name', label: tx('Name'), compare: (a, b) => a.label.localeCompare(b.label) },
];

// Every shop and chain spent at, for the month or the months up to it: how
// much, how often, the share of spending and the change on the period
// before. Each opens its own page. Spending only, as on the rest of Analysis.
export function TopShopsView({ month, onOpenShop, onNavigate }: {
  month: string;
  onOpenShop: (key: string, label: string) => void;
  onNavigate: (view: View) => void;
}) {
  const { forMonth, graph, categoryName } = useHouseholdData();
  const categoryStyle = useCategoryStyle();
  const [span, setSpan] = useState<Span>('1');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('amount');

  const count = Number(span);
  const spanMonths = useMemo(() => recentMonths(count, month), [count, month]);
  const before = useMemo(() => recentMonths(count, recentMonths(count + 1, month)[0]), [count, month]);
  const current = spanMonths.flatMap((m) => forMonth(m).spending);
  const previous = before.flatMap((m) => forMonth(m).spending);
  const { rows, unlinked, unlinkedCount } = topShops(current, previous, graph, Infinity);

  const total = sumAmounts(current);
  const linked = total - unlinked;
  const words = toLatin(query).trim().split(/\s+/).filter(Boolean);
  const shown = rows
    .filter((r) => words.every((w) => toLatin(r.label).includes(w)))
    .sort(SORTS.find((s) => s.value === sort)!.compare);
  const largest = Math.max(1, ...rows.map((r) => r.amount));
  const label = count === 1 ? formatMonthLabel(month) : `${formatMonthShort(spanMonths[0], true)} – ${formatMonthShort(month, true)}`;
  const newSince = count === 1 ? t('New since last month') : t('New since the {n} months before', { n: count });

  // A shop's colour: its category's, from Shops & rules.
  const fillOf = (key: string) => {
    const node = graph.nodes.get(key);
    const categoryId = node && (node.type === 'chain' ? graph.ownCategory(key) : graph.effectiveCategory(key)?.categoryId);
    return categoryStyle(categoryId ? categoryName(categoryId) : '').color;
  };

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-fg-muted">{label}</p>
            <p className="fig mt-1 text-figure font-bold leading-none text-fg">
              {formatNumber(linked)} <span className="text-xl font-semibold text-fg-muted">{CURRENCY}</span>
            </p>
            <p className="money mt-2 text-sm text-fg-muted">
              {total > 0
                ? tn(rows.length, 'at {n} shop, {pct}% of all spending', 'at {n} shops, {pct}% of all spending', { pct: Math.round((linked / total) * 100) })
                : tn(rows.length, 'at {n} shop', 'at {n} shops')}
            </p>
          </div>
          <Segmented<Span> options={SPANS} value={span} onChange={setSpan} label={t('Period')} className="w-full max-w-xs" />
        </div>
        {unlinked > 0 && (
          <p className="money mt-4 flex flex-wrap items-center gap-x-2 text-sm text-fg-muted">
            {tn(unlinkedCount, '{amount} in {n} entry isn’t linked to a shop yet.', '{amount} in {n} entries aren’t linked to a shop yet.', { amount: formatMKD(unlinked) })}
            <Button variant="link" onClick={() => onNavigate('matchPast')}>{t('Match them')}</Button>
          </p>
        )}
      </Panel>

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
          <input
            type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Find a shop')} aria-label={t('Find a shop')}
            className={`${inputClass} h-10 rounded-full border-line bg-surface pl-10`}
          />
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t('Order')} className={`${selectClass} h-10 w-auto max-w-[45%] shrink-0 rounded-full border-line bg-surface`}>
          {SORTS.map((s) => <option key={s.value} value={s.value}>{t(s.label)}</option>)}
        </select>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-card bg-surface px-4 py-10 text-center text-sm text-fg-muted">
          {rows.length === 0 ? t('No spending linked to a shop in {period}.', { period: label }) : t('No shop matches that.')}
        </p>
      ) : (
        <ul className="rounded-card bg-surface p-2">
          {shown.map((r) => (
            <li key={r.key}>
              <button
                type="button" onClick={() => onOpenShop(r.key, r.label)}
                className="group grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 rounded-control px-3 py-3 text-left transition-colors hover:bg-raised sm:grid-cols-[minmax(0,1fr)_9rem_auto_auto]"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium text-fg">{r.label}</span>
                  <span className="money block truncate text-xs text-fg-muted">
                    {tn(r.count, '{n} visit, {amount} a visit, {pct}%', '{n} visits, {amount} a visit, {pct}%', { amount: formatMKD(Math.round(r.amount / r.count)), pct: Math.round(r.share * 100) })}
                  </span>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-raised">
                    <span className="block h-full rounded-full" style={{ width: `${Math.max(2, (r.amount / largest) * 100)}%`, backgroundColor: fillOf(r.key) }} />
                  </span>
                </span>
                <span className="hidden text-right sm:block">
                  {r.prevAmount > 0 ? <Delta value={r.amount - r.prevAmount} /> : <span className="text-xs text-fg-muted">{newSince}</span>}
                </span>
                <span className="fig whitespace-nowrap text-right font-semibold text-fg">{formatMKD(r.amount)}</span>
                <Icon name="chevronRight" className="size-4 text-fg-muted transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
