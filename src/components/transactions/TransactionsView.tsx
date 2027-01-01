import { CardBoard } from '@/components/arrange/CardBoard';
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
import { richText } from '@/components/ui/richText';
import { t, tn } from '@/i18n/t';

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
          const note = KIND_NOTE[kind];
          const shop = e.shopId ? graph.nodes.get(e.shopId)?.label : graph.resolve(e.description)?.shop.label;
          return {
            date: e.date, amount: e.amount, kind, categoryId: e.categoryId, accountIds: [e.accountId],
            text: [
              e.description, categoryName(e.categoryId), shop, e.createdByName, e.accountId && name(e.accountId), note, note && t(note),
              kind === 'invested' && `investment ${t('investment')}`, kind === 'saved' && `savings ${t('savings')}`,
            ].filter(Boolean).join(' '),
          };
        }
        case 'income': {
          const x = item.extra;
          const categoryId = incomeCategoryOf(x.categoryId);
          return { date: item.date, amount: x.amount, kind: 'income', categoryId: `${INCOME_PREFIX}${categoryId}`, accountIds: [x.accountId], text: `${x.note} ${incomeCategoryName(categoryId)} ${name(x.accountId)} income ${t('income')}` };
        }
        case 'pay':
          return { date: item.date, amount: item.amount, kind: 'income', categoryId: `${INCOME_PREFIX}${PAY_INCOME_CATEGORY}`, accountIds: [item.accountId], text: `${incomeCategoryName(PAY_INCOME_CATEGORY)} monthly pay ${t('monthly pay')} ${name(item.accountId)} income ${t('income')}` };
        case 'transfer': {
          const move = item.transfer;
          return { date: move.date, amount: move.amount, kind: 'transfer', accountIds: [move.fromAccountId, move.toAccountId], text: `transfer ${t('transfer')} ${name(move.fromAccountId)} ${name(move.toAccountId)} ${move.note ?? ''}` };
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
  const found = shown.reduce((sum, i) => {
    if (i.kind === 'income') sum.in += i.extra.amount;
    else if (i.kind === 'pay') sum.in += i.amount;
    else if (i.kind === 'entry') sum.out += i.entry.amount;
    return sum;
  }, { in: 0, out: 0 });

  return (
    <div className="space-y-4">
      <CardBoard screen="transactions" layout="grid" buttonClassName="-mt-2 flex justify-end" cards={[
        {
          id: 'cashflow', label: t('Cash flow'), node: (
        <Panel title={t('Cash flow')} subtitle={formatMonthLabel(month)} onOpen={() => onNavigate('cashflow')} openLabel={t('Open Cash flow')}>
          <BigAmount amount={net} />
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            <FlowChip direction="in" label={t('In')} amount={income} />
            <FlowChip direction="out" label={t('Out')} amount={spent + sumAmounts(saved)} />
          </div>
          <p className="money mt-3 text-sm text-fg-muted">
            {saved.length > 0
              ? tn(all.length, '{n} entry, {amount} of it put into savings', '{n} entries, {amount} of it put into savings', { amount: formatMKD(sumAmounts(saved)) })
              : tn(all.length, '{n} entry', '{n} entries')}
          </p>
        </Panel>
          ),
        },
        {
          id: 'byDay', label: t('Spending by day'), node: (
        <Panel title={t('Spending by day')}>
          <PeriodBars bars={bars} fill={color('danger')} />
        </Panel>
          ),
        },
      ]} />

      <FilterBar filter={filter} onChange={setFilter} categories={categories} incomeCategories={incomeCategories} accounts={accounts} />

      <button
        type="button" onClick={onAddEntry}
        className="flex w-full items-center gap-3 rounded-card border border-dashed border-line-strong px-4 py-3 text-left text-fg-muted transition-colors hover:border-accent hover:text-fg"
      >
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent"><Icon name="plus" className="size-4" /></span>
        {t('Add an entry')}
      </button>

      {filtered && shown.length > 0 && (
        <p className="money px-1 text-sm text-fg-muted" aria-live="polite">
          {tn(shown.length, '{n} result', '{n} results')}
          {found.in > 0 && <>, {richText(t('{amount} in'), { amount: <span className="text-success">+{formatMKD(found.in)}</span> })}</>}
          {found.out > 0 && <>, {t('{amount} out', { amount: `−${formatMKD(found.out)}` })}</>}
        </p>
      )}

      <div className={`hidden px-4 text-xs font-medium text-fg-muted ${TRANSACTION_COLUMNS}`}>
        <span className="pl-[3.25rem]">{t('Category')}</span><span>{t('Shop')}</span><span>{t('Description')}</span><span className="text-right">{t('Amount')}</span>
      </div>

      {wholeHistory && history.loading ? (
        <Spinner height="h-40" />
      ) : shown.length === 0 ? (
        <p className="rounded-card bg-surface px-4 py-10 text-center text-sm text-fg-muted">
          {filtered ? t('Nothing matches the search and filters.') : t('Nothing in {month} yet.', { month: formatMonthLabel(month) })}
        </p>
      ) : filter.sort === 'largest' ? (
        <ul className="inset-box rounded-card p-2">
          {shown.map((i) => <li key={`${i.date}-${i.key}`}><ActivityRow item={i} showDate onOpen={setOpen} /></li>)}
        </ul>
      ) : (
        <ActivityByDay items={shown} kindOf={kindOf} onOpen={setOpen} />
      )}

      <div className="flex justify-center">
        <Button variant="link" onClick={() => setWholeHistory((v) => !v)}>
          {wholeHistory ? t('Back to {month}', { month: formatMonthLabel(month) }) : t('Search the last two years')} <Icon name="chevronRight" className="size-4" />
        </Button>
      </div>
      {wholeHistory && !history.loading && <p className="text-center text-xs text-fg-muted">{t('{shown} of {total} from the last {months} months.', { shown: shown.length, total: source.length, months: HISTORY_MONTHS })}</p>}

      {open && <ActivityDetails item={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
