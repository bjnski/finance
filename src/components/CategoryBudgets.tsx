import { formatMKD } from '@/utils/format';
import { totalsBy } from '@/utils/aggregate';
import { limitTone, toneText } from '@/theme';
import { Panel } from './ui/Panel';
import { ProgressBar } from './ui/ProgressBar';
import type { Category, Expense } from '@/db/types';

interface CategoryBudgetsProps {
  categories: Category[];
  expenses: Expense[];
  onSelectCategory: (id: string) => void;
  onManageCategories: () => void;
}

// Progress toward each category's monthly limit for the selected month.
// Unlike the spending chart's legend, this lists limited categories even when
// nothing has been spent in them yet — so limits stay visible before they bite.
export function CategoryBudgets({ categories, expenses, onSelectCategory, onManageCategories }: CategoryBudgetsProps) {
  const spentByCategory = totalsBy(expenses, (e) => e.categoryId);

  const rows = categories
    .filter((c) => typeof c.monthlyLimit === 'number' && c.monthlyLimit > 0)
    .map((c) => {
      const spent = spentByCategory.get(c.id!) ?? 0;
      const limit = c.monthlyLimit!;
      return { id: c.id!, name: c.name, spent, limit, pct: Math.round((spent / limit) * 100) };
    })
    .sort((a, b) => b.pct - a.pct);

  const editButton = rows.length > 0 && (
    <button onClick={onManageCategories} className="uppercase tracking-[0.14em] hover:text-ink transition-colors">
      Edit limits
    </button>
  );

  return (
    <Panel title="Category budgets" aside={editButton}>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-soft">
          No category limits set yet.{' '}
          <button onClick={onManageCategories} className="underline hover:text-ink transition-colors">
            Set monthly limits
          </button>{' '}
          to track spending against a cap.
        </p>
      ) : (
        <ul className="space-y-3.5">
          {rows.map((r) => {
            const tone = limitTone(r.pct);
            const over = tone === 'debit';
            const remaining = r.limit - r.spent;
            return (
              <li key={r.id}>
                <button onClick={() => onSelectCategory(r.id)} className="w-full text-left group">
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-sm text-ink group-hover:underline">{r.name}</span>
                    <span className="font-mono text-xs text-ink-soft">
                      <span className={`font-medium ${over ? 'text-debit' : 'text-ink'}`}>{formatMKD(r.spent)}</span>
                      {' / '}{formatMKD(r.limit)}
                    </span>
                  </div>
                  <ProgressBar pct={r.pct} tone={tone} />
                  <div className="flex justify-between mt-1">
                    <span className={`font-mono text-[11px] ${tone === 'credit' ? 'text-ink-soft' : toneText[tone]}`}>
                      {r.pct}% used
                    </span>
                    <span className={`font-mono text-[11px] ${over ? 'text-debit' : 'text-ink-soft'}`}>
                      {over ? `${formatMKD(-remaining)} over` : `${formatMKD(remaining)} left`}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
