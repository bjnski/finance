import { Panel } from '@/components/ui/Panel';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/toastContext';
import { setRecurringSkipped } from '@/db/monthMoney';
import { formatMKD, ordinal } from '@/utils/format';
import { richText } from '@/components/ui/richText';
import { RECURRING_LOOKBACK, recurringStatus, stillDue, type Recurring, type RecurringStatus } from '@/utils/analysis';
import { t, tx } from '@/i18n/t';

const LOOK: Record<RecurringStatus, { label: string; className: string }> = {
  paid: { label: tx('Paid ✓'), className: 'bg-success/15 text-success' },
  due: { label: tx('To come'), className: 'bg-warning/15 text-warning' },
  missed: { label: tx('Not paid'), className: 'bg-raised text-fg-muted' },
  skipped: { label: tx('Skipped'), className: 'bg-raised text-fg-muted' },
};

// Bills and subscriptions that come back every month, and whether this
// month's has been paid yet. One that won't come this month can be marked
// Skipped, for the whole household; it's then not counted as still to come.
export function RecurringPayments({ month, items, inProgress, categoryName }: {
  month: string;
  items: Recurring[];
  inProgress: boolean;
  categoryName: (id: string) => string;
}) {
  const notify = useToast();
  const total = items.reduce((s, r) => s + r.monthly, 0);
  const due = stillDue(items);

  function setSkipped(r: Recurring, skipped: boolean) {
    setRecurringSkipped(month, r.key, skipped)
      .then(() => notify(skipped ? t('{name} skipped this month', { name: r.label }) : t('{name} expected again', { name: r.label })))
      .catch((err: unknown) => {
        console.error('Failed to save the recurring payment', err);
        notify(t('Couldn’t save. Check the connection and try again.'), 'danger');
      });
  }

  return (
    <Panel title={t('Recurring payments')} aside={items.length ? <span className="money">{t('{amount} / month', { amount: formatMKD(total) })}</span> : undefined}>
      {items.length === 0 ? (
        <p className="text-sm text-fg-muted">
          {t("Nothing recurring found yet. A payment shows up here once it's been paid at about the same amount in 3 of the last {months} months.", { months: RECURRING_LOOKBACK })}
        </p>
      ) : (
        <>
          <ul className="-my-1 divide-y divide-line">
            {items.map((r) => {
              const status = recurringStatus(r, inProgress);
              // What it would be if not skipped: Paid, To come or Not paid.
              const expected = LOOK[recurringStatus({ ...r, skipped: false }, inProgress)];
              return (
                <li key={r.key} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm ${r.skipped ? 'text-fg-muted line-through' : 'text-fg'}`}>{r.label}</p>
                    <p className="text-xs text-fg-muted">{t('{category}, usually around the {day}', { category: categoryName(r.categoryId), day: ordinal(r.day) })}</p>
                  </div>
                  <span className={`fig whitespace-nowrap text-body font-semibold ${r.skipped ? 'text-fg-muted' : 'text-fg'}`}>{formatMKD(r.monthly)}</span>
                  <label className={`relative inline-flex w-[6.5rem] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full px-2 py-0.5 text-2xs font-medium transition-[filter] hover:brightness-125 focus-within:ring-2 focus-within:ring-accent ${LOOK[status].className}`}>
                    {t(LOOK[status].label)}
                    <Icon name="chevronDown" className="size-3" />
                    <select
                      aria-label={t('{name} this month', { name: r.label })} value={r.skipped ? 'skipped' : 'expected'}
                      onChange={(e) => setSkipped(r, e.target.value === 'skipped')}
                      className="absolute inset-0 size-full cursor-pointer opacity-0"
                    >
                      <option value="expected">{t(expected.label)}</option>
                      <option value="skipped">{t('Skipped')}</option>
                    </select>
                  </label>
                </li>
              );
            })}
          </ul>
          {inProgress && due.length > 0 && (
            <p className="mt-3 text-xs text-fg-muted">
              {richText(t('Still to come this month: about {amount}.'), { amount: <span className="fig text-fg">{formatMKD(due.reduce((s, r) => s + r.monthly, 0))}</span> })}
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
