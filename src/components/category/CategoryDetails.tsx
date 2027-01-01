import { useMemo, useState } from 'react';
import type { Expense } from '@/db/types';
import { Modal, SIDE_PANEL_WIDTH } from '@/components/Modal';
import { LimitEditor } from '@/components/budgets/LimitEditor';
import { EntriesByDay } from '@/components/entries/EntriesByDay';
import { EntryDetails } from '@/components/entries/EntryDetails';
import { Button, IconButton } from '@/components/ui/Button';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { PeriodComparison } from '@/components/ui/PeriodComparison';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Segmented } from '@/components/ui/Segmented';
import { useHouseholdData } from '@/context/householdDataContext';
import { LIMIT_WARNING_PCT } from '@/theme';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { CURRENCY, formatMKD, formatNumber, todayISO } from '@/utils/format';
import { PERIODS, summarisePeriod, type Period } from '@/utils/periods';
import { PeriodBars } from './PeriodBars';
import { t, tn } from '@/i18n/t';

// A category over a week, a month or a year: the total against the period
// before, a bar per day or month, its limit, and its entries by day.
export function CategoryDetails({ categoryId, month, onClose, onAddEntry }: {
  categoryId: string;
  month: string;
  onClose: () => void;
  onAddEntry?: (categoryId: string) => void;
}) {
  const { expenses, months, categoryById, categoryName, limitFor, spendableIn, kindOf } = useHouseholdData();
  const [period, setPeriod] = useState<Period>('month');
  const [openEntry, setOpenEntry] = useState<Expense | null>(null);
  const [editingLimit, setEditingLimit] = useState(false);

  const name = categoryName(categoryId);
  const categoryStyle = useCategoryStyle();
  const { color: fill } = categoryStyle(name);
  const inCategory = useMemo(() => expenses.filter((e) => e.categoryId === categoryId), [expenses, categoryId]);
  const summary = useMemo(
    () => summarisePeriod(inCategory.filter((e) => kindOf(e) !== 'invested'), period, month, todayISO(), months),
    [inCategory, kindOf, period, month, months],
  );
  const listed = inCategory.filter((e) => e.date >= summary.from && e.date <= summary.to);
  const category = categoryById.get(categoryId);

  return (
    <>
      <Modal
        title={name} placement="side" maxWidth={SIDE_PANEL_WIDTH} onClose={onClose} accent={categoryStyle(name).color}
        leading={<CategoryIcon name={name} size="sm" />}
        actions={onAddEntry && <IconButton icon="plus" label={t('Add an entry to {name}', { name })} onClick={() => onAddEntry(categoryId)} className="size-9" />}
      >
        <div className="space-y-4 px-5 pb-6 sm:px-6">
          <section className="rounded-card bg-raised/50 p-5">
            <p className="fig text-figure font-bold leading-none text-fg">
              {formatNumber(summary.total)} <span className="text-xl font-semibold text-fg-muted">{CURRENCY}</span>
            </p>
            <PeriodComparison total={summary.total} previous={summary.previous} label={summary.previousLabel} />
            <p className="text-sm text-fg-muted">
              {tn(listed.length, '{period}, {n} entry', '{period}, {n} entries', { period: summary.label })}
            </p>
            <div className="-mx-1 mt-4">
              <PeriodBars bars={summary.bars} fill={fill} />
            </div>
            <Segmented options={PERIODS} value={period} onChange={setPeriod} label={t('Period')} className="mx-auto mt-3 max-w-xs" />
          </section>

          {period === 'month' && category && (
            <MonthLimit
              spent={summary.total} limit={limitFor(categoryId, month)}
              canSet={spendableIn(month) !== undefined} onEdit={() => setEditingLimit(true)}
            />
          )}

          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="section-title">{t('Transactions')}</h3>
              <span className="text-sm text-fg-muted">{tn(listed.length, '{n} entry', '{n} entries')}</span>
            </div>
            {listed.length === 0
              ? <p className="rounded-card bg-raised/50 px-4 py-8 text-center text-sm text-fg-muted">{t('Nothing in {name} in this period.', { name })}</p>
              : <EntriesByDay entries={listed} showCategory={false} onOpen={setOpenEntry} />}
          </section>
        </div>
      </Modal>

      {openEntry && <EntryDetails entry={openEntry} onClose={() => setOpenEntry(null)} />}
      {editingLimit && category && (
        <LimitEditor category={category} month={month} spendable={spendableIn(month)} onClose={() => setEditingLimit(false)} />
      )}
    </>
  );
}

function MonthLimit({ spent, limit, canSet, onEdit }: { spent: number; limit: number | undefined; canSet: boolean; onEdit: () => void }) {
  if (!limit) {
    return canSet
      ? <Button variant="link" icon="target" onClick={onEdit}>{t('Set a monthly limit')}</Button>
      : null;
  }
  const pct = Math.round((spent / limit) * 100);
  const over = spent > limit;
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="section-title">{t('Monthly limit')}</h3>
        <Button variant="link" onClick={onEdit} className="money">{formatMKD(limit)}</Button>
      </div>
      <ProgressBar pct={Math.min(100, pct)} tone={over ? 'danger' : pct >= LIMIT_WARNING_PCT ? 'warning' : 'neutral'} label={t('{amount} of {limit} spent', { amount: formatNumber(spent), limit: formatNumber(limit) })} />
      <p className={`money mt-2 text-sm ${over ? 'text-danger' : 'text-fg-muted'}`}>
        {over
          ? t('{amount} over the limit, {percent}% of it.', { amount: formatMKD(spent - limit), percent: pct })
          : t('{amount} left, {percent}% used.', { amount: formatMKD(limit - spent), percent: pct })}
      </p>
    </section>
  );
}
