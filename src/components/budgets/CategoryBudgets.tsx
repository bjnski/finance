import { useState } from 'react';
import type { Category, Expense } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { sumAmounts, totalsBy } from '@/utils/aggregate';
import { categoryLimit, leftToAssign, limitSetting } from '@/utils/budget';
import { monthProgress, pacePct } from '@/utils/analysis';
import { formatMKD, formatNumber, UNCATEGORISED } from '@/utils/format';
import { limitTone, toneText, type Tone } from '@/theme';
import { Panel } from '@/components/ui/Panel';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Button } from '@/components/ui/Button';
import { LimitEditor } from './LimitEditor';

/** Rows without a limit shown before "All categories". */
const UNLIMITED_PREVIEW = 4;
/** How far past the even pace (percentage points) counts as "ahead of pace". */
const AHEAD_OF_PACE_PTS = 5;

interface Row {
  id: string;
  name: string;
  category?: Category;
  amount: number;
  limit?: number;
  percent?: number; // when the limit is a share of the budget
}

// Spending per category with each limit: categories with a limit first, then
// the rest. Limits are set here, as an amount or a share of the budget.
export function CategoryBudgets({ month, spendable, spending, onSelectCategory }: {
  month: string;
  spendable: number; // what there is to spend this month; percent limits are shares of it
  spending: Expense[];
  onSelectCategory: (id: string) => void;
}) {
  const { categories } = useHouseholdData();
  const [editing, setEditing] = useState<Category | null>(null);
  const [showAll, setShowAll] = useState(false);

  const progress = monthProgress(month);
  const pace = pacePct(progress);
  const days = Math.max(1, progress.isFuture ? 0 : progress.day);
  const spent = totalsBy(spending, (e) => e.categoryId);
  const total = sumAmounts(spending);

  const rows: Row[] = [
    ...categories.map((c) => {
      const setting = limitSetting(c);
      return { id: c.id!, name: c.name, category: c, amount: spent.get(c.id!) ?? 0, limit: categoryLimit(c, spendable), percent: setting?.kind === 'percent' ? setting.percent : undefined };
    }),
    // Spending filed under a category that no longer exists.
    ...[...spent.keys()].filter((id) => !categories.some((c) => c.id === id)).map((id) => ({ id, name: UNCATEGORISED, amount: spent.get(id)! })),
  ];
  const byAmount = (a: Row, b: Row) => b.amount - a.amount || a.name.localeCompare(b.name);
  const limited = rows.filter((r) => r.limit).sort(byAmount);
  const unlimited = rows.filter((r) => !r.limit).sort(byAmount);
  const visibleUnlimited = showAll ? unlimited : unlimited.slice(0, UNLIMITED_PREVIEW);
  const unassigned = leftToAssign(categories, spendable);

  return (
    <>
      <Panel
        title="Category budgets"
        aside={(
          <span>
            {unassigned >= 0 ? 'Left to assign ' : 'Over-assigned by '}
            <span className={`fig font-semibold ${unassigned >= 0 ? 'text-fg' : 'text-danger'}`}>{formatMKD(Math.abs(unassigned))}</span>
          </span>
        )}
      >
        <div className="hidden grid-cols-[minmax(0,1fr)_6rem_5rem_8rem] gap-3 px-2 pb-2 text-xs font-medium text-fg-muted sm:grid">
          <span>{limited.length ? 'With a limit' : 'Category'}</span>
          <span className="text-right">Spent</span>
          <span className="text-right">Per day</span>
          <span className="text-right">Limit</span>
        </div>

        <ul className="-mx-2">
          {limited.map((r) => (
            <BudgetRow key={r.id} row={r} days={days} pace={pace} onSelect={onSelectCategory} onEdit={setEditing} />
          ))}
        </ul>

        {unlimited.length > 0 && (
          <>
            {limited.length > 0 && <p className="mt-4 mb-1 px-0 text-xs font-medium text-fg-muted">Without a limit</p>}
            <ul className="-mx-2">
              {visibleUnlimited.map((r) => (
                <BudgetRow key={r.id} row={r} days={days} pace={pace} onSelect={onSelectCategory} onEdit={setEditing} />
              ))}
            </ul>
            {unlimited.length > UNLIMITED_PREVIEW && (
              <Button variant="link" className="mt-2" onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Fewer categories' : `All categories, ${unlimited.length}`}
              </Button>
            )}
          </>
        )}

        <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
          <span className="font-medium text-fg">Spent this month</span>
          <span className="fig whitespace-nowrap text-lg font-bold">{formatMKD(total)}</span>
        </div>
        {pace !== undefined && limited.length > 0 && (
          <p className="mt-2 text-xs text-fg-muted">The needle is what’s spent; the faint mark behind it is where an even pace would be today.</p>
        )}
      </Panel>

      {editing && <LimitEditor category={editing} month={month} spendable={spendable} onClose={() => setEditing(null)} />}
    </>
  );
}

function BudgetRow({ row: r, days, pace, onSelect, onEdit }: {
  row: Row;
  days: number;
  pace?: number;
  onSelect: (id: string) => void;
  onEdit: (c: Category) => void;
}) {
  const pct = r.limit ? Math.round((r.amount / r.limit) * 100) : 0;
  const aheadOfPace = !!r.limit && pace !== undefined && pct <= 100 && pct > pace + AHEAD_OF_PACE_PTS;
  const base = r.limit ? limitTone(pct) : undefined;
  const tone: Tone | undefined = base === 'success' && aheadOfPace ? 'warning' : base;
  const note = !r.limit ? null
    : pct > 100 ? `${formatMKD(r.amount - r.limit)} over the limit`
    : aheadOfPace ? 'Ahead of pace for the month'
    : pct >= 80 ? `${formatMKD(r.limit - r.amount)} left`
    : null;

  return (
    <li className="rounded-control px-2 py-2.5 transition-colors hover:bg-raised/60">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_6rem_5rem_8rem]">
        <button type="button" onClick={() => onSelect(r.id)} className="flex min-w-0 items-center gap-3 text-left">
          <CategoryIcon name={r.name} />
          <span className="min-w-0">
            <span className="block truncate font-medium text-fg hover:underline underline-offset-2">{r.name}</span>
            <span className="money block text-xs text-fg-muted sm:hidden">
              {formatNumber(r.amount)}{r.limit ? ` of ${formatNumber(r.limit)}` : ''}{r.percent ? `, ${r.percent}%` : ''}
            </span>
          </span>
        </button>
        <span className={`fig hidden text-right font-semibold sm:block ${tone === 'danger' ? 'text-danger' : r.amount ? 'text-fg' : 'text-fg-muted'}`}>{formatNumber(r.amount)}</span>
        <span className="fig hidden text-right text-sm text-fg-muted sm:block">{r.amount ? formatNumber(r.amount / days) : '—'}</span>
        <span className="text-right">
          {r.category ? (
            r.limit ? (
              <button type="button" onClick={() => onEdit(r.category!)} className="group inline-flex items-baseline gap-1.5 text-sm" aria-label={`Change the ${r.name} limit`}>
                {r.percent !== undefined && <span className="rounded-md bg-raised px-1.5 text-[11px] font-semibold text-fg-muted">{r.percent}%</span>}
                <span className="fig font-semibold text-fg group-hover:text-accent">{formatNumber(r.limit)}</span>
              </button>
            ) : (
              <Button variant="link" onClick={() => onEdit(r.category!)} aria-label={`Set a limit for ${r.name}`}>Set</Button>
            )
          ) : null}
        </span>
      </div>
      {r.limit && (
        <div className="mt-2.5 pl-[3.25rem]">
          <ProgressBar pct={pct} tone={tone === 'success' ? 'neutral' : tone} marker={pace} needle label={`${formatNumber(r.amount)} of ${formatNumber(r.limit)} spent`} />
          {note && <p className={`money mt-1.5 text-xs ${tone ? toneText[tone] : 'text-fg-muted'}`}>{note}</p>}
        </div>
      )}
    </li>
  );
}
