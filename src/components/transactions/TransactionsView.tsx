import { useMemo, useState } from 'react';
import type { Budget, Expense } from '@/db/types';
import type { View } from '@/navigation';
import { PAY_INCOME_CATEGORY } from '@/config/categories';
import { useHouseholdData } from '@/context/householdDataContext';
import { useExpensesInRange } from '@/hooks/useExpensesInRange';
import { createdAtToDate } from '@/hooks/useRecentExpenses';
import { accountNameOf } from '@/utils/accounts';
import { monthActivity, type Activity } from '@/utils/activity';
import { groupBy, sumAmounts } from '@/utils/aggregate';
import { totalIncome } from '@/utils/budget';
import { formatMKD, formatMonthLabel, recentMonths, todayISO } from '@/utils/format';
import { summarisePeriod } from '@/utils/periods';
import type { EntryKind } from '@/utils/spending';
import { INCOME_PREFIX, NO_FILTER, filterTransactions, isFiltered, type FilterFacts, type TransactionFilter } from '@/utils/transactionFilter';
import { color } from '@/theme';
import { Panel } from '@/components/ui/Panel';
import { BigAmount } from '@/components/ui/BigAmount';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { FlowChip } from '@/components/ui/FlowChip';
import { Spinner } from '@/components/ui/Spinner';
import { PeriodBars } from '@/components/category/PeriodBars';
import { ActivityDetails } from '@/components/entries/MoneyDetails';
import { KIND_NOTE } from '@/components/entries/kindNote';
import { ActivityByDay, ActivityRow } from './ActivityList';
import { FilterBar } from './FilterBar';
import { TRANSACTION_COLUMNS } from './TransactionRow';

/** How far back "Search entire history" reaches. Firestore's `in` takes at most 30 months. */
const HISTORY_MONTHS = 24;

const stamp = (e: Expense) => createdAtToDate(e.createdAt)?.getTime() ?? 0;

// Everything in the month: cash flow and spending by day at the top, then
// search, filters and the list by day: entries, income (pay included) and
// transfers. "Search the last two years" widens the list.
export function TransactionsView({ month, budget, initialKind = '', onAddEntry, onNavigate }: {
  month: string;
  budget: Budget | null | undefined;
  /** Opens the list narrowed to one kind of money out (e.g. investments from the Overview), or to money in. */
  initialKind?: EntryKind | 'income' | '';
  onAddEntry: () => void;
  onNavigate: (view: View) => void;
}) {
  const { forMonth, kindOf, categoryName, categories, incomeCategories, incomeCategoryOf, incomeCategoryName, accounts, graph, months, budgets } = useHouseholdData();
  const [filter, setFilter] = useState<TransactionFilter>(
    initialKind === 'income' ? { ...NO_FILTER, flow: 'in' } : initialKind ? { ...NO_FILTER, flow: 'out', kind: initialKind } : NO_FILTER);
  const [wholeHistory, setWholeHistory] = useState(false);
  const [open, setOpen] = useState<Activity | null>(null);

  const historyMonths = useMemo(() => (wholeHistory ? recentMonths(HISTORY_MONTHS) : []), [wholeHistory]);
  const history = useExpensesInRange(historyMonths);
  const { all, spending, saved } = forMonth(month);

  // The month's list, or every month's of the last two years, newest month first.
  const source = useMemo((): Activity[] => {
    if (!wholeHistory) return monthActivity(month, all, budget, stamp, { withPay: true });
    const byMonth = groupBy(history.expenses, (e) => e.month);
    return [...historyMonths].reverse().flatMap((m) => monthActivity(m, byMonth.get(m) ?? [], budgets[m], stamp, { withPay: true }));
  }, [wholeHistory, month, all, budget, history.expenses, historyMonths, budgets]);

  const shown = useMemo(() => {
    const name = (id: string | undefined) => accountNameOf(accounts, id);
    const factsOf = (item: Activity): FilterFacts => {
      switch (item.kind) {
        case 'entry': {
          const e = item.entry;
          const kind = kindOf(e);
          const shop = e.shopId ? graph.nodes.get(e.shopId)?.label : graph.resolve(e.description)?.shop.label;
          return {
            date: e.date, amount: e.amount, kind, categoryId: e.categoryId, accountIds: [e.accountId],
            text: [e.description, categoryName(e.categoryId), shop, e.createdByName, e.accountId && name(e.accountId), KIND_NOTE[kind], kind === 'invested' && 'investment', kind === 'saved' && 'savings'].filter(Boolean).join(' '),
          };
        }
        case 'income': {
          const x = item.extra;
          const categoryId = incomeCategoryOf(x.categoryId);
          return { date: item.date, amount: x.amount, kind: 'income', categoryId: `${INCOME_PREFIX}${categoryId}`, accountIds: [x.accountId], text: `${x.note} ${incomeCategoryName(categoryId)} ${name(x.accountId)} income` };
        }
        case 'pay':
          return { date: item.date, amount: item.amount, kind: 'income', categoryId: `${INCOME_PREFIX}${PAY_INCOME_CATEGORY}`, accountIds: [item.accountId], text: `${incomeCategoryName(PAY_INCOME_CATEGORY)} monthly pay ${name(item.accountId)} income` };
        case 'transfer': {
          const t = item.transfer;
          return { date: t.date, amount: t.amount, kind: 'transfer', accountIds: [t.fromAccountId, t.toAccountId], text: `transfer ${name(t.fromAccountId)} ${name(t.toAccountId)} ${t.note ?? ''}` };
        }
      }
    };
    return filterTransactions(source, filter, factsOf);
  }, [source, filter, kindOf, graph, categoryName, incomeCategoryOf, incomeCategoryName, accounts]);

  const spent = sumAmounts(spending);
  const income = budget ? totalIncome(budget) : 0;
  const net = income - spent - sumAmounts(saved);
  const bars = useMemo(() => summarisePeriod(spending, 'month', month, todayISO(), months).bars, [spending, month, months]);
  const filtered = isFiltered(filter);
  // What the rows found add up to, both ways.
  const found = shown.reduce((t, i) => {
    if (i.kind === 'income') t.in += i.extra.amount;
    else if (i.kind === 'pay') t.in += i.amount;
    else if (i.kind === 'entry') t.out += i.entry.amount;
    return t;
  }, { in: 0, out: 0 });

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Panel title="Cash flow" subtitle={formatMonthLabel(month)} onOpen={() => onNavigate('cashflow')} openLabel="Open Cash flow">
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

      <FilterBar filter={filter} onChange={setFilter} categories={categories} incomeCategories={incomeCategories} accounts={accounts} />

      <button
        type="button" onClick={onAddEntry}
        className="flex w-full items-center gap-3 rounded-card border border-dashed border-line-strong px-4 py-3 text-left text-fg-muted transition-colors hover:border-accent hover:text-fg"
      >
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent"><Icon name="plus" className="size-4" /></span>
        Add an entry
      </button>

      {filtered && shown.length > 0 && (
        <p className="money px-1 text-sm text-fg-muted" aria-live="polite">
          {shown.length} {shown.length === 1 ? 'result' : 'results'}
          {found.in > 0 && <>, <span className="text-success">+{formatMKD(found.in)}</span> in</>}
          {found.out > 0 && <>, −{formatMKD(found.out)} out</>}
        </p>
      )}

      <div className={`hidden px-4 text-xs font-medium text-fg-muted ${TRANSACTION_COLUMNS}`}>
        <span className="pl-[3.25rem]">Category</span><span>Shop</span><span>Description</span><span className="text-right">Amount</span>
      </div>

      {wholeHistory && history.loading ? (
        <Spinner height="h-40" />
      ) : shown.length === 0 ? (
        <p className="rounded-card bg-surface px-4 py-10 text-center text-sm text-fg-muted">
          {filtered ? 'Nothing matches the search and filters.' : `Nothing in ${formatMonthLabel(month)} yet.`}
        </p>
      ) : filter.sort === 'largest' ? (
        <ul className="rounded-card bg-raised/50 p-2">
          {shown.map((i) => <li key={`${i.date}-${i.key}`}><ActivityRow item={i} showDate onOpen={setOpen} /></li>)}
        </ul>
      ) : (
        <ActivityByDay items={shown} kindOf={kindOf} onOpen={setOpen} />
      )}

      <div className="flex justify-center">
        <Button variant="link" onClick={() => setWholeHistory((v) => !v)}>
          {wholeHistory ? `Back to ${formatMonthLabel(month)}` : 'Search the last two years'} <Icon name="chevronRight" className="size-4" />
        </Button>
      </div>
      {wholeHistory && !history.loading && <p className="text-center text-xs text-fg-muted">{shown.length} of {source.length} from the last {HISTORY_MONTHS} months.</p>}

      {open && <ActivityDetails item={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
