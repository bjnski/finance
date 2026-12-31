import { useMemo, useState } from 'react';
import type { Budget, Expense } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { useExpensesInRange } from '@/hooks/useExpensesInRange';
import { sumAmounts } from '@/utils/aggregate';
import { totalIncome } from '@/utils/budget';
import { formatMKD, formatMonthLabel, recentMonths, todayISO } from '@/utils/format';
import { summarisePeriod } from '@/utils/periods';
import { NO_FILTER, filterTransactions, type TransactionFilter } from '@/utils/transactionFilter';
import { color } from '@/theme';
import { Panel } from '@/components/ui/Panel';
import { BigAmount } from '@/components/ui/BigAmount';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FlowChip } from '@/components/ui/FlowChip';
import { Spinner } from '@/components/ui/Spinner';
import { PeriodBars } from '@/components/category/PeriodBars';
import { EntriesByDay } from '@/components/entries/EntriesByDay';
import { EntryDetails } from '@/components/entries/EntryDetails';
import { FilterBar } from './FilterBar';
import { TRANSACTION_COLUMNS, TransactionRow } from './TransactionRow';

/** How far back "Search entire history" reaches. Firestore's `in` takes at most 30 months. */
const HISTORY_MONTHS = 24;

// Every entry of the month: cash flow and spending by day at the top, then
// search, filters and the entries by day. "Search entire history" widens the
// list to the last two years.
export function TransactionsView({ month, budget, onAddEntry }: { month: string; budget: Budget | null | undefined; onAddEntry: () => void }) {
  const { forMonth, kindOf, categoryName, categories, accounts, graph, months } = useHouseholdData();
  const [filter, setFilter] = useState<TransactionFilter>(NO_FILTER);
  const [wholeHistory, setWholeHistory] = useState(false);
  const [open, setOpen] = useState<Expense | null>(null);

  const historyMonths = useMemo(() => (wholeHistory ? recentMonths(HISTORY_MONTHS) : []), [wholeHistory]);
  const history = useExpensesInRange(historyMonths);
  const { all, spending, saved } = forMonth(month);
  const source = wholeHistory ? history.expenses : all;

  const shown = useMemo(() => filterTransactions(source, filter, {
    kindOf,
    searchable: (e) => {
      const shop = e.shopId ? graph.nodes.get(e.shopId)?.label : '';
      return `${e.description} ${categoryName(e.categoryId)} ${shop ?? ''} ${e.createdByName ?? ''}`;
    },
  }), [source, filter, kindOf, graph, categoryName]);

  const spent = sumAmounts(spending);
  const income = budget ? totalIncome(budget) : 0;
  const net = income - spent - sumAmounts(saved);
  const bars = useMemo(() => summarisePeriod(spending, 'month', month, todayISO(), months).bars, [spending, month, months]);
  const filtered = JSON.stringify(filter) !== JSON.stringify(NO_FILTER);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel title="Cash flow" aside={formatMonthLabel(month)}>
          <BigAmount amount={net} />
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            <FlowChip direction="in" label="In" amount={income} />
            <FlowChip direction="out" label="Out" amount={spent + sumAmounts(saved)} />
          </div>
          <p className="money mt-3 text-sm text-fg-muted">
            {all.length} {all.length === 1 ? 'entry' : 'entries'}{saved.length > 0 && `, ${formatMKD(sumAmounts(saved))} of it put into savings`}
          </p>
        </Panel>
        <Panel title="Spending by day">
          <PeriodBars bars={bars} fill={color('danger')} />
        </Panel>
      </div>

      <FilterBar filter={filter} onChange={setFilter} categories={categories} accounts={accounts} />

      <button
        type="button" onClick={onAddEntry}
        className="flex w-full items-center gap-3 rounded-card border border-dashed border-line-strong px-4 py-3 text-left text-fg-muted transition-colors hover:border-accent hover:text-fg"
      >
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent"><Icon name="plus" className="size-4" /></span>
        Add an entry
      </button>

      <div className={`hidden px-4 text-xs font-medium text-fg-muted ${TRANSACTION_COLUMNS}`}>
        <span className="pl-[3.25rem]">Category</span><span>Shop</span><span>Description</span><span className="text-right">Amount</span>
      </div>

      {wholeHistory && history.loading ? (
        <Spinner height="h-40" />
      ) : shown.length === 0 ? (
        <p className="rounded-card bg-surface px-4 py-10 text-center text-sm text-fg-muted">
          {filtered ? 'Nothing matches the search and filters.' : `No entries in ${formatMonthLabel(month)} yet.`}
        </p>
      ) : filter.sort === 'largest' ? (
        <ul className="rounded-card bg-raised/50 p-2">
          {shown.map((e) => <li key={e.id}><TransactionRow entry={e} showDate onOpen={setOpen} /></li>)}
        </ul>
      ) : (
        <EntriesByDay entries={shown} onOpen={setOpen} row={(e) => <TransactionRow entry={e} showDate={false} onOpen={setOpen} />} />
      )}

      <div className="flex justify-center">
        <Button variant="link" onClick={() => setWholeHistory((v) => !v)}>
          {wholeHistory ? `Back to ${formatMonthLabel(month)}` : 'Search the last two years'} <Icon name="chevronRight" className="size-4" />
        </Button>
      </div>
      {wholeHistory && !history.loading && <p className="text-center text-xs text-fg-muted">{shown.length} of {history.expenses.length} entries from the last {HISTORY_MONTHS} months.</p>}

      {open && <EntryDetails entry={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
