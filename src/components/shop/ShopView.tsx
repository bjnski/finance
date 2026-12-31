import { useMemo, useState, type ReactNode } from 'react';
import type { Expense } from '@/db/types';
import type { View } from '@/navigation';
import { useHouseholdData } from '@/context/householdDataContext';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { color } from '@/theme';
import { accountNameOf } from '@/utils/accounts';
import { sumAmounts } from '@/utils/aggregate';
import { CURRENCY, firstName, formatDayHeading, formatMKD, formatNumber, formatShortDate, todayISO } from '@/utils/format';
import { PERIODS, summarisePeriod, type Period } from '@/utils/periods';
import { breakdown, shopGroupOf, shopOf, visitFacts, type Share } from '@/utils/shopDetails';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { PeriodComparison } from '@/components/ui/PeriodComparison';
import { Segmented } from '@/components/ui/Segmented';
import { PeriodBars } from '@/components/category/PeriodBars';
import { EntriesByDay } from '@/components/entries/EntriesByDay';
import { EntryDetails } from '@/components/entries/EntryDetails';
import { EntryRow } from '@/components/entries/EntryRow';

const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

// One shop (or chain) over a week, a month or a year: what was spent there
// against the period before, a bar per day or month, which branches, which
// categories and whose money, a few facts about the visits, and every visit.
// Spending only, as on the rest of Analysis.
export function ShopView({ shopKey, month, onNavigate }: { shopKey: string; month: string; onNavigate: (view: View) => void }) {
  const { expenses, months, graph, kindOf, forMonth, categoryName, categoryById, accounts } = useHouseholdData();
  const categoryStyle = useCategoryStyle();
  const [period, setPeriod] = useState<Period>('month');
  const [open, setOpen] = useState<Expense | null>(null);

  const node = graph.nodes.get(shopKey);
  const atShop = useMemo(
    () => expenses.filter((e) => kindOf(e) === 'spending' && shopGroupOf(e, graph)?.key === shopKey),
    [expenses, kindOf, graph, shopKey],
  );
  const summary = summarisePeriod(atShop, period, month, todayISO(), months);
  const listed = atShop.filter((e) => e.date >= summary.from && e.date <= summary.to);

  if (!node) {
    return (
      <Panel>
        <p className="text-sm text-fg-muted">This shop is no longer in Shops &amp; rules.</p>
        <Button variant="link" className="mt-2" onClick={() => onNavigate('analysis')}>Back to Analysis</Button>
      </Panel>
    );
  }

  const isChain = node.type === 'chain';
  // The shop's own category from Shops & rules, else what's mostly bought there.
  const named = isChain ? graph.ownCategory(node.id) : graph.effectiveCategory(node.id)?.categoryId;
  const category = named && categoryById.has(named) ? named : breakdown(atShop, (e) => e.categoryId)[0]?.key;
  const categoryLabel = category ? categoryName(category) : node.label;
  const fill = categoryStyle(categoryLabel).color;

  const facts = visitFacts(listed);
  const ever = visitFacts(atShop);
  const monthSpending = period === 'month' ? sumAmounts(forMonth(month).spending) : 0;
  const branches = isChain ? breakdown(listed, (e) => shopOf(e, graph)?.id ?? node.id) : [];
  const categories = breakdown(listed, (e) => e.categoryId);
  const whoOf = (e: Expense) => (accounts.length > 0 ? accountNameOf(accounts, e.accountId) : firstName(e.createdByName) ?? 'Someone');
  const people = breakdown(listed, whoOf);
  // A visit: which branch for a chain, else what it was; then the category, memo and who.
  const visitRow = (e: Expense) => {
    const branch = shopOf(e, graph);
    return (
      <EntryRow
        entry={e} onOpen={setOpen}
        title={isChain && branch ? branch.label : categoryName(e.categoryId)}
        detail={[isChain ? categoryName(e.categoryId) : null, e.description || null, whoOf(e)].filter(Boolean).join(', ')}
      />
    );
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-6 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
      <div className="flex flex-col gap-4 sm:gap-6">
        <Panel>
          <div className="flex items-center gap-3">
            <CategoryIcon name={categoryLabel} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold text-fg">{node.label}</p>
              <p className="truncate text-sm text-fg-muted">
                {[isChain ? `${graph.shopsOf(node.id).length} branches` : graph.chainOf(node.id)?.label, category && categoryName(category)].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <p className="fig mt-5 text-figure font-bold leading-none text-fg">
            {formatNumber(summary.total)} <span className="text-xl font-semibold text-fg-muted">{CURRENCY}</span>
          </p>
          <PeriodComparison total={summary.total} previous={summary.previous} label={summary.previousLabel} />
          <p className="text-sm text-fg-muted">
            {summary.label}, {listed.length} {listed.length === 1 ? 'visit' : 'visits'}
            {monthSpending > 0 && summary.total > 0 && `, ${Math.round((summary.total / monthSpending) * 100)}% of the month’s spending`}
          </p>
          <div className="-mx-1 mt-4"><PeriodBars bars={summary.bars} fill={fill} /></div>
          <Segmented options={PERIODS} value={period} onChange={setPeriod} label="Period" className="mx-auto mt-3 max-w-xs" />
        </Panel>

        <section>
          <div className="mb-3 flex items-baseline justify-between px-1">
            <h2 className="section-title">Visits</h2>
            <span className="text-sm text-fg-muted">{listed.length} in {summary.label}</span>
          </div>
          {listed.length === 0
            ? <p className="rounded-card bg-surface px-4 py-8 text-center text-sm text-fg-muted">No visits to {node.label} in this period.</p>
            : <EntriesByDay entries={listed} onOpen={setOpen} row={visitRow} />}
        </section>
      </div>

      <div className="flex flex-col gap-4 sm:gap-6">
        <Panel title="At a glance">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
            <Fact label="Average visit">{facts.visits ? formatMKD(facts.average) : '—'}</Fact>
            <Fact label="Biggest">{facts.largest ? <>{formatMKD(facts.largest.amount)} <span className="text-fg-muted">on {formatShortDate(facts.largest.date)}</span></> : '—'}</Fact>
            <Fact label="Usually on">{facts.usualWeekday !== null ? WEEKDAYS[facts.usualWeekday] : '—'}</Fact>
            <Fact label="Last visit">{ever.last ? formatDayHeading(ever.last) : '—'}</Fact>
            <Fact label="All visits on record">{ever.visits ? `${ever.visits}, ${formatMKD(sumAmounts(atShop))}` : '—'}</Fact>
            <Fact label="First on record">{ever.first ? formatShortDate(ever.first) : '—'}</Fact>
          </dl>
        </Panel>

        {branches.length > 1 && (
          <ShareList title="Where" rows={branches} nameOf={(id) => graph.nodes.get(id)?.label ?? node.label} barColor={fill} />
        )}
        {categories.length > 0 && (
          <ShareList
            title="On what" rows={categories} nameOf={categoryName} barColor={fill}
            icon={(id) => <CategoryIcon name={categoryName(id)} size="sm" />}
          />
        )}
        {people.length > 0 && <ShareList title={accounts.length > 0 ? 'Paid from' : 'Who'} rows={people} nameOf={(k) => k} barColor={color('accent')} />}

        <Button variant="link" icon="shops" className="self-start" onClick={() => onNavigate('shops')}>
          Edit {node.label} in Shops &amp; rules
        </Button>
      </div>

      {open && <EntryDetails entry={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className="money mt-0.5 truncate font-medium text-fg">{children}</dd>
    </div>
  );
}

/** A part of the whole per line: its name, a bar for its share, how many and how much. */
function ShareList({ title, rows, nameOf, barColor, icon }: {
  title: string;
  rows: readonly Share[];
  nameOf: (key: string) => string;
  barColor: string;
  icon?: (key: string) => ReactNode;
}) {
  return (
    <Panel title={title}>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.key}>
            <div className="flex items-center gap-3">
              {icon?.(r.key)}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm text-fg">{nameOf(r.key)}</span>
                  <span className="fig shrink-0 text-sm font-semibold text-fg">{formatMKD(r.amount)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.round(r.share * 100))}%`, backgroundColor: barColor }} />
                  </div>
                  <span className="w-20 shrink-0 text-right text-xs text-fg-muted">{r.count} · {Math.round(r.share * 100)}%</span>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
