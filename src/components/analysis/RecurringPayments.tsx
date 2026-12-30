import { Panel } from '@/components/ui/Panel';
import { formatMKD } from '@/utils/format';
import { RECURRING_LOOKBACK, type Recurring } from '@/utils/analysis';

// Bills and subscriptions that come back every month, and whether this
// month's has been paid yet.
export function RecurringPayments({ items, inProgress, categoryName }: {
  items: Recurring[];
  inProgress: boolean;
  categoryName: (id: string) => string;
}) {
  const total = items.reduce((s, r) => s + r.monthly, 0);
  const due = items.filter((r) => !r.paidThisMonth);

  return (
    <Panel title="Recurring payments" aside={items.length ? <span className="money">{formatMKD(total)} / month</span> : undefined}>
      {items.length === 0 ? (
        <p className="text-sm text-fg-muted">
          Nothing recurring found yet. A payment shows up here once it&apos;s been paid at about the same amount in 3 of the last {RECURRING_LOOKBACK} months.
        </p>
      ) : (
        <>
          <ul className="-my-1 divide-y divide-line">
            {items.map((r) => (
              <li key={r.key} className="flex items-center gap-3 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-fg truncate">{r.label}</p>
                  <p className="text-xs text-fg-muted">
                    {categoryName(r.categoryId)}, usually around the {ordinal(r.day)}
                  </p>
                </div>
                <span className="fig whitespace-nowrap text-[15px] font-semibold text-fg">{formatMKD(r.monthly)}</span>
                <span className={`w-[4.5rem] shrink-0 rounded-full px-2 py-0.5 text-center text-[11px] font-medium ${
                  r.paidThisMonth ? 'bg-success/15 text-success' : inProgress ? 'bg-warning/15 text-warning' : 'bg-raised text-fg-muted'
                }`}>
                  {r.paidThisMonth ? 'Paid ✓' : inProgress ? 'To come' : 'Not paid'}
                </span>
              </li>
            ))}
          </ul>
          {inProgress && due.length > 0 && (
            <p className="mt-3 text-xs text-fg-muted">
              Still to come this month: about <span className="fig text-fg">{formatMKD(due.reduce((s, r) => s + r.monthly, 0))}</span>.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}
