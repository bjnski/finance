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
    <Panel title="Recurring payments" aside={items.length ? `${formatMKD(total)} / month` : undefined}>
      {items.length === 0 ? (
        <p className="text-sm text-ink-soft">
          Nothing recurring found yet. A payment shows up here once it&apos;s been paid at about the same amount in 3 of the last {RECURRING_LOOKBACK} months.
        </p>
      ) : (
        <>
          <ul className="-my-1 divide-y divide-rule">
            {items.map((r) => (
              <li key={r.key} className="py-2.5 flex items-baseline gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-ink truncate">{r.label}</p>
                  <p className="text-xs text-ink-soft">
                    {categoryName(r.categoryId)}, usually around the {ordinal(r.day)}
                  </p>
                </div>
                <span className="fig text-lg text-ink whitespace-nowrap">{formatMKD(r.monthly)}</span>
                <span className={`w-16 text-right text-xs ${r.paidThisMonth ? 'text-note-soft' : inProgress ? 'text-caution' : 'text-ink-soft'}`}>
                  {r.paidThisMonth ? 'Paid ✓' : inProgress ? 'To come' : 'Not paid'}
                </span>
              </li>
            ))}
          </ul>
          {inProgress && due.length > 0 && (
            <p className="mt-3 text-xs text-ink-soft">
              Still to come this month: about <span className="fig text-ink">{formatMKD(due.reduce((s, r) => s + r.monthly, 0))}</span>.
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
