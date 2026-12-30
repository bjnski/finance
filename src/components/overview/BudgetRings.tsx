import type { ReactNode } from 'react';
import type { Budget, Expense } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { sumAmounts, totalsBy } from '@/utils/aggregate';
import { spendableOf } from '@/utils/budget';
import { monthProgress } from '@/utils/analysis';
import { formatNumber } from '@/utils/format';
import { color, type ColorToken } from '@/theme';
import { BudgetGauge } from '@/components/charts/BudgetGauge';
import type { BudgetTarget } from '@/components/budgets/BudgetSheet';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { Icon } from '@/components/ui/Icon';

/** Green on pace, amber ahead of it, red over the limit. */
function tone(spent: number, limit: number, pace: number): ColorToken {
  if (spent > limit) return 'danger';
  return limit > 0 && spent / limit > pace + 0.05 ? 'warning' : 'accent';
}

// The Overview's row of budgets as gauges: the whole month (with the icons
// of where most went), then each category with a limit, and a way to set
// one. Scrolls sideways when there are many.
export function BudgetRings({ month, budget, spending, onOpen, onOpenBudgets }: {
  month: string;
  budget: Budget;
  spending: Expense[];
  /** Opens a budget's sheet. */
  onOpen: (target: BudgetTarget) => void;
  /** Where a new limit is set. */
  onOpenBudgets: () => void;
}) {
  const { categories, categoryName, limitFor } = useHouseholdData();
  const progress = monthProgress(month);
  const pace = progress.isFuture ? 0 : progress.day / progress.days;
  const spendable = spendableOf(budget);
  const spent = sumAmounts(spending);
  const byCategory = totalsBy(spending, (e) => e.categoryId);
  const top = [...byCategory].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => categoryName(id));
  const limited = categories
    .map((c) => ({ id: c.id!, limit: limitFor(c.id!, month), spent: byCategory.get(c.id!) ?? 0 }))
    .filter((c): c is { id: string; limit: number; spent: number } => !!c.limit);

  return (
    <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-1 scrollbar-none" aria-label="Budgets">
      <Ring
        label="All expenses" note={`${formatNumber(Math.max(0, spendable - spent))} left`}
        used={spendable > 0 ? spent / spendable : 0} tone={tone(spent, spendable, pace)} onClick={() => onOpen({ kind: 'all' })}
      >
        {top.length > 0 ? <TopIcons names={top} /> : <span className="fig text-sm font-semibold text-fg-muted">0%</span>}
      </Ring>
      {limited.map((c) => (
        <Ring
          key={c.id} label={categoryName(c.id)} note={c.spent > c.limit ? `${formatNumber(c.spent - c.limit)} over` : `${formatNumber(c.limit - c.spent)} left`}
          used={c.spent / c.limit} tone={tone(c.spent, c.limit, pace)} onClick={() => onOpen({ kind: 'category', categoryId: c.id })}
        >
          <CategoryGlyph name={categoryName(c.id)} className="size-7" />
        </Ring>
      ))}
      <li>
        <button type="button" onClick={onOpenBudgets} className="flex w-20 flex-col items-center gap-1.5 text-center">
          <span className="inline-flex size-20 items-center justify-center rounded-full bg-raised text-fg"><Icon name="plus" className="size-7" /></span>
          <span className="text-xs text-fg-muted">Set a limit</span>
        </button>
      </li>
    </ul>
  );
}

/** A category's icon in its colour, without the disc. */
function CategoryGlyph({ name, className }: { name: string; className: string }) {
  const { icon, color: c } = useCategoryStyle()(name);
  return <span className="inline-flex" style={{ color: c }}><Icon name={icon} className={className} /></span>;
}

/** The top categories' icons, two above one, like a little pile. */
function TopIcons({ names }: { names: string[] }) {
  return (
    <span className="flex flex-col items-center gap-0.5" aria-hidden>
      <span className="flex gap-1">{names.slice(0, 2).map((n) => <CategoryGlyph key={n} name={n} className="size-5" />)}</span>
      {names[2] && <CategoryGlyph name={names[2]} className="size-5" />}
    </span>
  );
}

function Ring({ label, note, used, tone: t, onClick, children }: {
  label: string; note: string; used: number; tone: ColorToken; onClick: () => void; children: ReactNode;
}) {
  return (
    <li>
      <button type="button" onClick={onClick} aria-label={`${label}: ${note}`} className="flex w-20 flex-col items-center gap-1.5 text-center">
        <BudgetGauge used={used} color={color(t)}>{children}</BudgetGauge>
        <span className="w-full truncate text-xs text-fg">{label}</span>
        <span className={`fig -mt-1 w-full truncate text-[11px] ${t === 'danger' ? 'text-danger' : 'text-fg-muted'}`}>{note}</span>
      </button>
    </li>
  );
}
