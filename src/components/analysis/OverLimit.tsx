import { Panel } from '@/components/ui/Panel';
import type { Category, Expense } from '@/db/types';
import { formatMKD } from '@/utils/format';
import { totalsBy } from '@/utils/aggregate';

// Categories that went past their monthly limit, worst first.
export function OverLimit({ expenses, categoryById }: { expenses: Expense[]; categoryById: Map<string, Category> }) {
  const rows = [...totalsBy(expenses, (e) => e.categoryId)]
    .map(([id, amt]) => ({ cat: categoryById.get(id), amt }))
    .filter((x): x is { cat: Category & { monthlyLimit: number }; amt: number } => !!x.cat?.monthlyLimit && x.amt > x.cat.monthlyLimit)
    .sort((a, b) => (b.amt - b.cat.monthlyLimit) - (a.amt - a.cat.monthlyLimit));
  if (rows.length === 0) return null;

  return (
    <Panel title="Over monthly limit">
      <ul className="space-y-2">
        {rows.map(({ cat, amt }) => (
          <li key={cat.id} className="flex items-center justify-between text-sm">
            <span className="text-ink">{cat.name}</span>
            <span className="font-mono text-ink-soft">
              <span className="font-medium text-debit">{formatMKD(amt)}</span>
              {' '}/ {formatMKD(cat.monthlyLimit)}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
