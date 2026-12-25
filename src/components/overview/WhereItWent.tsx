import type { Category, Expense } from '@/db/types';
import { formatMKD, UNCATEGORISED } from '@/utils/format';
import { sumAmounts, totalsBy } from '@/utils/aggregate';
import { limitTone, toneText } from '@/theme';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/ProgressBar';

const n = (amount: number) => Math.round(amount).toLocaleString('de-DE');

// Spending per category for the month, with each limit on the same row.
// Categories with a limit stay listed even before anything is spent in them.
export function WhereItWent({ categories, spending, pace, onSelectCategory, onManageCategories }: {
  categories: Category[];
  spending: Expense[];
  /** Where spending would be today on a straight line to each limit (%), current month only. */
  pace?: number;
  onSelectCategory: (id: string) => void;
  onManageCategories: () => void;
}) {
  const spent = totalsBy(spending, (e) => e.categoryId);
  const total = sumAmounts(spending);
  const byId = new Map(categories.map((c) => [c.id!, c]));
  const ids = new Set([...spent.keys(), ...categories.filter((c) => (c.monthlyLimit ?? 0) > 0).map((c) => c.id!)]);

  const rows = [...ids]
    .map((id) => {
      const cat = byId.get(id);
      const amount = spent.get(id) ?? 0;
      const limit = cat?.monthlyLimit && cat.monthlyLimit > 0 ? cat.monthlyLimit : undefined;
      return { id, name: cat?.name ?? UNCATEGORISED, amount, limit };
    })
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

  const edit = (
    <button onClick={onManageCategories} className="hover:text-ink underline-offset-2 hover:underline transition-colors">
      {rows.some((r) => r.limit) ? 'Edit limits' : 'Set limits'}
    </button>
  );

  return (
    <Panel title="Where it went" aside={edit}>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-soft">Nothing spent yet this month. New entries show up here by category.</p>
      ) : (
        <>
          <ul className="-my-1">
            {rows.map((r) => {
              const pct = r.limit ? Math.round((r.amount / r.limit) * 100) : 0;
              const aheadOfPace = !!r.limit && pace !== undefined && pct <= 100 && pct > pace + 5;
              const tone = r.limit ? (aheadOfPace && limitTone(pct) === 'credit' ? 'caution' : limitTone(pct)) : undefined;
              const note = !r.limit ? null
                : pct > 100 ? `${formatMKD(r.amount - r.limit)} over the limit`
                : aheadOfPace ? 'Ahead of pace for the month'
                : pct >= 80 ? `${formatMKD(r.limit - r.amount)} left`
                : null;
              return (
                <li key={r.id} className="border-b border-rule last:border-b-0">
                  <button onClick={() => onSelectCategory(r.id)} className="group w-full py-3 text-left">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-ink group-hover:underline underline-offset-2 truncate">{r.name}</span>
                      <span className="whitespace-nowrap">
                        <span className={`fig text-lg font-medium ${tone === 'debit' ? 'text-debit' : 'text-ink'}`}>{n(r.amount)}</span>
                        {r.limit
                          ? <span className="fig text-sm text-ink-soft"> of {n(r.limit)}</span>
                          : total > 0 && <span className="text-xs text-ink-soft"> {Math.round((r.amount / total) * 100)}%</span>}
                      </span>
                    </div>
                    {r.limit && <ProgressBar pct={pct} tone={tone === 'credit' ? 'ink' : tone} marker={pace} needle className="mt-2.5 mb-1" label={`${n(r.amount)} of ${n(r.limit)} spent`} />}
                    {note && <p className={`mt-1.5 text-xs ${tone ? toneText[tone] : 'text-ink-soft'}`}>{note}</p>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-1 flex items-baseline justify-between border-t border-ink/70 pt-3">
            <span className="font-medium text-ink">Spent this month</span>
            <span className="fig whitespace-nowrap text-xl font-semibold">{formatMKD(total)}</span>
          </div>
          {pace !== undefined && rows.some((r) => r.limit) && (
            <p className="mt-2 text-xs text-ink-soft">The needle is what’s spent; the faint mark behind it is where an even pace would be today.</p>
          )}
        </>
      )}
    </Panel>
  );
}
