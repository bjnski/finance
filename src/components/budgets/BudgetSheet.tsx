import { useState, type ReactNode } from 'react';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import type { Budget, Expense } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { sumAmounts } from '@/utils/aggregate';
import { spendableOf } from '@/utils/budget';
import { dailyAllowance, monthProgress } from '@/utils/analysis';
import { formatMKD, formatMonthLabel, todayISO } from '@/utils/format';
import { Modal, SIDE_PANEL_WIDTH } from '@/components/Modal';
import { Icon, type IconName } from '@/components/ui/Icon';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { EntriesByDay } from '@/components/entries/EntriesByDay';
import { EntryDetails } from '@/components/entries/EntryDetails';
import { RemainingCircle } from './RemainingCircle';
import { BudgetProgress } from './BudgetProgress';
import { LimitEditor } from './LimitEditor';
import { t, tn, tx } from '@/i18n/t';

type Look = 'ball' | 'chart';
const LOOKS: { value: Look; icon: IconName; label: string }[] = [
  { value: 'ball', icon: 'droplet', label: tx('What’s left, as a glass') },
  { value: 'chart', icon: 'trendingUp', label: tx('Spending through the month') },
];

/** Which budget the sheet shows: the whole month's, or one category's limit. */
export type BudgetTarget = { kind: 'all' } | { kind: 'category'; categoryId: string };

// One budget for the month, opened from its gauge: what's left as a glass of
// water or as a chart, the sums, and the spending against it.
export function BudgetSheet({ target, month, budget, onClose, onEditBudget }: {
  target: BudgetTarget;
  month: string;
  budget: Budget;
  onClose: () => void;
  /** The whole month's budget is set on the Budgets screen. */
  onEditBudget: () => void;
}) {
  const { forMonth, categoryById, categoryName, limitFor } = useHouseholdData();
  const categoryStyle = useCategoryStyle();
  const [editingLimit, setEditingLimit] = useState(false);
  const { spending: all } = forMonth(month);
  const spendable = spendableOf(budget);

  if (target.kind === 'all') {
    return (
      <Sheet
        title={t('All expenses')} showCategory month={month} spending={all} limit={spendable} limitLabel={t('Budget')} onEditLimit={onEditBudget} onClose={onClose}
        leading={<span aria-hidden className="inline-flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent"><Icon name="categories" className="size-4" /></span>}
      />
    );
  }

  const name = categoryName(target.categoryId);
  const category = categoryById.get(target.categoryId);
  return (
    <>
      <Sheet
        title={name} categoryId={target.categoryId} month={month} spending={all.filter((e) => e.categoryId === target.categoryId)}
        limit={limitFor(target.categoryId, month) ?? 0} limitLabel={t('Limit')} onEditLimit={() => setEditingLimit(true)} onClose={onClose}
        leading={<CategoryIcon name={name} size="sm" />} accent={categoryStyle(name).color}
      />
      {editingLimit && category && (
        <LimitEditor category={category} month={month} spendable={spendable} onClose={() => setEditingLimit(false)} />
      )}
    </>
  );
}

function Sheet({ title, leading, month, spending, limit, limitLabel, onEditLimit, onClose, showCategory = false, accent, categoryId }: {
  title: string;
  /** The category the sheet is for; none for all spending. */
  categoryId?: string;
  /** The colour washed over the top: the category's, for a category's budget. */
  accent?: string;
  /** Entries name their category (when the sheet spans several). */
  showCategory?: boolean;
  leading: ReactNode;
  month: string;
  spending: Expense[];
  limit: number;
  limitLabel: string;
  onEditLimit: () => void;
  onClose: () => void;
}) {
  const [look, setLook] = useState<Look>('ball');
  const [open, setOpen] = useState<Expense | null>(null);
  const spent = sumAmounts(spending);
  const remaining = limit - spent;
  const progress = monthProgress(month);
  const spentToday = sumAmounts(spending.filter((e) => e.date === todayISO()));
  const allowance = dailyAllowance(remaining, progress, spentToday);
  const daysLeft = progress.isCurrent ? progress.days - progress.day + 1 : progress.isFuture ? progress.days : 0;
  const when = progress.isCurrent ? tn(daysLeft, 'This month, {n} day left', 'This month, {n} days left') : formatMonthLabel(month);

  return (
    <>
      <Modal title={title} placement="side" maxWidth={SIDE_PANEL_WIDTH} onClose={onClose} leading={leading} accent={accent}>
        <div className="space-y-4 px-5 pb-6 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-fg-muted">{when}</p>
            <div role="radiogroup" aria-label={t('Show')} className="flex rounded-full bg-raised p-1">
              {LOOKS.map((l) => (
                <button
                  key={l.value} type="button" role="radio" aria-checked={look === l.value} aria-label={t(l.label)} title={t(l.label)}
                  onClick={() => setLook(l.value)}
                  className={`inline-flex size-9 items-center justify-center rounded-full transition-colors ${look === l.value ? 'bg-line-strong text-fg' : 'text-fg-muted hover:text-fg'}`}
                >
                  <Icon name={l.icon} className="size-4.5" />
                </button>
              ))}
            </div>
          </div>

          <div className="py-2">
            {look === 'ball' ? (
              <RemainingCircle
                remaining={remaining} spendable={limit} perDay={allowance?.perDay} daysLeft={allowance?.daysLeft}
                pace={progress.isCurrent ? 1 - progress.day / progress.days : undefined}
                spentToday={spentToday}
              />
            ) : (
              <BudgetProgress month={month} spending={spending} spendable={limit} categoryId={categoryId} />
            )}
          </div>

          <dl className="divide-y divide-line rounded-card bg-raised/50 px-5">
            <Row label={t('Spent')} value={formatMKD(spent)} />
            <Row label={limitLabel} value={(
              <button type="button" onClick={onEditLimit} className="money inline-flex items-center gap-1.5 text-accent hover:underline">
                <Icon name="pencil" className="size-4" />{formatMKD(limit)}
              </button>
            )} />
            <Row
              label={<span className="money">{remaining < 0 ? t('Over {amount} by', { amount: formatMKD(limit) }) : t('Left out of {amount}', { amount: formatMKD(limit) })}</span>}
              value={<span className={remaining < 0 ? 'text-danger' : ''}>{formatMKD(Math.abs(remaining))}</span>}
            />
          </dl>
          {allowance && (
            <p className="money -mt-3 px-1 text-sm text-fg-muted">
              {tn(allowance.daysLeft, '{n} day left, {amount} a day', '{n} days left, {amount} a day', { amount: formatMKD(allowance.perDay) })}
            </p>
          )}

          <section>
            <h3 className="section-title mb-3">{t('Transactions')}</h3>
            {spending.length === 0
              ? <p className="rounded-card bg-raised/50 px-4 py-8 text-center text-sm text-fg-muted">{t('Nothing spent in {month} yet.', { month: formatMonthLabel(month) })}</p>
              : <EntriesByDay entries={spending} showCategory={showCategory} onOpen={setOpen} />}
          </section>
        </div>
      </Modal>
      {open && <EntryDetails entry={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Row({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="fig font-semibold text-fg">{value}</dd>
    </div>
  );
}
