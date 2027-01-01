import { CardBoard } from '@/components/arrange/CardBoard';
import { useState } from 'react';
import type { Budget, Expense } from '@/db/types';
import type { View } from '@/navigation';
import { useHouseholdData } from '@/context/householdDataContext';
import { dailyFlow, flowLines, inflowsOf } from '@/utils/cashflow';
import { formatMonthLabel, prevMonth } from '@/utils/format';
import { Panel } from '@/components/ui/Panel';
import { BigAmount } from '@/components/ui/BigAmount';
import { FlowChip } from '@/components/ui/FlowChip';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icons';
import { EntriesByDay } from '@/components/entries/EntriesByDay';
import { EntryDetails } from '@/components/entries/EntryDetails';
import { TransactionRow } from '@/components/transactions/TransactionRow';
import { CategoryFilterMenu } from './CategoryFilterMenu';
import { DailyFlowChart, type FlowChartMode } from './DailyFlowChart';
import { FlowTable } from './FlowTable';
import { IncomeCategoryDetails } from './IncomeCategoryDetails';
import { t, tx } from '@/i18n/t';

const CHART_MODES: { value: FlowChartMode; icon: IconName; label: string }[] = [
  { value: 'bars', icon: 'barChart', label: tx('Day by day') },
  { value: 'line', icon: 'trendingUp', label: tx('Running total') },
];

// The month's money in against money out: a chart by day, a table per side
// by category with the change on last month, and the entries themselves.
// A category menu narrows all of it at once.
export function CashFlowView({ month, budget, onSelectCategory, onNavigate, onShowIncome }: {
  month: string;
  budget: Budget | null | undefined;
  onSelectCategory: (id: string) => void;
  onNavigate: (view: View) => void;
  /** Opens Transactions showing money in. */
  onShowIncome: () => void;
}) {
  const { forMonth, kindOf, categories, categoryName, budgets, incomeCategories, incomeCategoryOf, incomeCategoryName } = useHouseholdData();
  const [hiddenOut, setHiddenOut] = useState<ReadonlySet<string>>(new Set());
  const [hiddenIn, setHiddenIn] = useState<ReadonlySet<string>>(new Set());
  const [mode, setMode] = useState<FlowChartMode>('bars');
  const [open, setOpen] = useState<Expense | null>(null);
  const [openIncome, setOpenIncome] = useState<string | null>(null);

  const before = prevMonth(month);
  const outOf = (m: string) => forMonth(m).all.filter((e) => kindOf(e) !== 'invested' && !hiddenOut.has(e.categoryId));
  const outflows = outOf(month);
  const inflows = inflowsOf(budget, month, incomeCategoryOf).filter((i) => !hiddenIn.has(i.categoryId));

  // A month of entries is small: everything is worked out afresh on each render.
  const inLines = flowLines(inflows, inflowsOf(budgets[before], before, incomeCategoryOf).filter((i) => !hiddenIn.has(i.categoryId)));
  const outLines = flowLines(outflows, outOf(before));
  const days = dailyFlow(month, inflows, outflows);

  const totalIn = inflows.reduce((s, i) => s + i.amount, 0);
  const totalOut = outflows.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-4">
      <CategoryFilterMenu
        expense={categories.map((c) => ({ id: c.id!, name: c.name }))} income={incomeCategories.map((c) => ({ id: c.id!, name: c.name }))}
        hiddenOut={hiddenOut} hiddenIn={hiddenIn}
        onChange={(out, inn) => { setHiddenOut(out); setHiddenIn(inn); }}
      />

      <CardBoard screen="cashflow" cards={[
        {
          id: 'chart', label: t('Cash flow'), node: (
      <Panel>
        <div className="flex items-start justify-between gap-4">
          <div>
            <BigAmount amount={totalIn - totalOut} />
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              <FlowChip direction="in" label={t('Inflow')} amount={totalIn} />
              <FlowChip direction="out" label={t('Outflow')} amount={totalOut} />
            </div>
          </div>
          <div role="radiogroup" aria-label={t('Chart')} className="flex shrink-0 rounded-full bg-raised p-1">
            {CHART_MODES.map((m) => (
              <button
                key={m.value} type="button" role="radio" aria-checked={mode === m.value} aria-label={t(m.label)} title={t(m.label)}
                onClick={() => setMode(m.value)}
                className={`inline-flex size-8 items-center justify-center rounded-full transition-colors ${mode === m.value ? 'bg-line-strong text-fg' : 'text-fg-muted hover:text-fg'}`}
              >
                <Icon name={m.icon} className="size-4" />
              </button>
            ))}
          </div>
        </div>
        <div className="mt-5"><DailyFlowChart days={days} mode={mode} /></div>
      </Panel>
          ),
        },
        { id: 'inflow', label: t('Inflow'), node: <FlowTable title={t('Inflow')} lines={inLines} nameOf={incomeCategoryName} direction="in" onOpen={setOpenIncome} onOpenAll={onShowIncome} /> },
        { id: 'outflow', label: t('Outflow'), node: <FlowTable title={t('Outflow')} lines={outLines} nameOf={categoryName} direction="out" onOpen={onSelectCategory} onOpenAll={() => onNavigate('transactions')} /> },
        {
          id: 'entries', label: t('Transactions'), node: (
      <section>
        <h2 className="mb-2 px-1 text-lg font-semibold text-fg">{t('Transactions')}</h2>
        {outflows.length === 0 ? (
          <p className="rounded-card bg-surface px-4 py-8 text-center text-sm text-fg-muted">{t('No entries in {month} for these categories.', { month: formatMonthLabel(month) })}</p>
        ) : (
          <EntriesByDay entries={outflows} onOpen={setOpen} row={(e) => <TransactionRow entry={e} showDate={false} onOpen={setOpen} />} />
        )}
      </section>
          ),
        },
      ]} />

      {open && <EntryDetails entry={open} onClose={() => setOpen(null)} />}
      {openIncome && <IncomeCategoryDetails categoryId={openIncome} month={month} onClose={() => setOpenIncome(null)} />}
    </div>
  );
}
