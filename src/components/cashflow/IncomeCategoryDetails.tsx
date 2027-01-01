import { useMemo, useState } from 'react';
import { PAY_INCOME_CATEGORY } from '@/config/categories';
import { Modal, SIDE_PANEL_WIDTH } from '@/components/Modal';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { PeriodComparison } from '@/components/ui/PeriodComparison';
import { Segmented } from '@/components/ui/Segmented';
import { PeriodBars } from '@/components/category/PeriodBars';
import { ActivityRow } from '@/components/transactions/ActivityList';
import { ActivityDetails } from '@/components/entries/MoneyDetails';
import { useHouseholdData } from '@/context/householdDataContext';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { monthActivity, type Activity } from '@/utils/activity';
import { inflowsOf } from '@/utils/cashflow';
import { CURRENCY, formatNumber, todayISO } from '@/utils/format';
import { PERIODS, summarisePeriod, type Period } from '@/utils/periods';
import { t, tn } from '@/i18n/t';

const noEntries = () => 0;

// An income category over a week, a month or a year, like a spending
// category's sheet: the total against the period before, a bar per day or
// month, and what came in.
export function IncomeCategoryDetails({ categoryId, month, onClose }: { categoryId: string; month: string; onClose: () => void }) {
  const { budgets, incomeCategoryOf, incomeCategoryName } = useHouseholdData();
  const [period, setPeriod] = useState<Period>('month');
  const [open, setOpen] = useState<Activity | null>(null);
  const name = incomeCategoryName(categoryId);
  const { color: fill } = useCategoryStyle()(name);

  const loaded = useMemo(() => Object.keys(budgets).sort(), [budgets]);
  const inflows = useMemo(
    () => loaded.flatMap((m) => inflowsOf(budgets[m], m, incomeCategoryOf)).filter((i) => i.categoryId === categoryId),
    [loaded, budgets, incomeCategoryOf, categoryId],
  );
  const summary = summarisePeriod(inflows, period, month, todayISO(), loaded);

  // What came in during the period, newest first.
  const listed = useMemo(() => {
    const inCategory = (i: Activity) =>
      (i.kind === 'pay' && categoryId === PAY_INCOME_CATEGORY) || (i.kind === 'income' && incomeCategoryOf(i.extra.categoryId) === categoryId);
    return [...loaded].reverse()
      .flatMap((m) => monthActivity(m, [], budgets[m], noEntries, { withPay: true }))
      .filter((i) => inCategory(i) && i.date >= summary.from && i.date <= summary.to);
  }, [loaded, budgets, incomeCategoryOf, categoryId, summary.from, summary.to]);

  return (
    <>
    <Modal title={name} placement="side" maxWidth={SIDE_PANEL_WIDTH} onClose={onClose} accent={fill} leading={<CategoryIcon name={name} size="sm" />}>
      <div className="space-y-4 px-5 pb-6 sm:px-6">
        <section className="rounded-card bg-raised/50 p-5">
          <p className="fig text-figure font-bold leading-none text-success">
            +{formatNumber(summary.total)} <span className="text-xl font-semibold text-fg-muted">{CURRENCY}</span>
          </p>
          <PeriodComparison moreIsGood total={summary.total} previous={summary.previous} label={summary.previousLabel} />
          <p className="text-sm text-fg-muted">{tn(listed.length, '{period}, {n} payment', '{period}, {n} payments', { period: summary.label })}</p>
          <div className="-mx-1 mt-4"><PeriodBars bars={summary.bars} fill={fill} /></div>
          <Segmented options={PERIODS} value={period} onChange={setPeriod} label={t('Period')} className="mx-auto mt-3 max-w-xs" />
        </section>

        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="section-title">{t('Came in')}</h3>
            <span className="text-sm text-fg-muted">{tn(listed.length, '{n} payment', '{n} payments')}</span>
          </div>
          {listed.length === 0
            ? <p className="rounded-card bg-raised/50 px-4 py-8 text-center text-sm text-fg-muted">{t('Nothing in {name} in this period.', { name })}</p>
            : <ul className="rounded-card bg-raised/50 p-2">{listed.map((i) => <li key={`${i.date}-${i.key}`}><ActivityRow item={i} showDate onOpen={setOpen} compact /></li>)}</ul>}
        </section>
      </div>
    </Modal>
    {open && <ActivityDetails item={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Against the period before: more coming in is good news. */