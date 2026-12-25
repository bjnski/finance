import type { Expense } from '@/db/types';
import { createdAtToDate } from '@/hooks/useRecentExpenses';
import { useHouseholdData } from '@/context/householdDataContext';
import { isSpending } from '@/utils/spending';
import { Panel } from '@/components/ui/Panel';

const LIMIT = 5;
const n = (amount: number) => Math.round(amount).toLocaleString('de-DE');
const stamp = (e: Expense) => createdAtToDate(e.createdAt)?.getTime() ?? 0;

// The month's most recent entries, newest first.
export function Latest({ expenses, onSelectCategory, onShowAll }: {
  expenses: Expense[];
  onSelectCategory: (id: string) => void;
  onShowAll: () => void;
}) {
  const { categoryName, graph } = useHouseholdData();
  const rows = [...expenses].sort((a, b) => b.date.localeCompare(a.date) || stamp(b) - stamp(a)).slice(0, LIMIT);

  return (
    <Panel
      title="Latest"
      aside={expenses.length > 0 && (
        <button onClick={onShowAll} className="hover:text-ink underline-offset-2 hover:underline transition-colors">All transactions</button>
      )}
    >
      {rows.length === 0 ? (
        <p className="text-sm text-ink-soft">No entries this month yet.</p>
      ) : (
        <ul className="-my-1">
          {rows.map((e) => {
            const counted = isSpending(e, graph);
            const what = e.description || categoryName(e.categoryId);
            const detail = !counted ? 'Not counted as spending'
              : [e.description ? categoryName(e.categoryId) : null, e.createdByName ? `added by ${e.createdByName.split(' ')[0]}` : null].filter(Boolean).join(', ');
            return (
              <li key={e.id} className="border-b border-rule last:border-b-0">
                <button onClick={() => onSelectCategory(e.categoryId)} className="group grid w-full grid-cols-[2.5rem_1fr_auto] items-baseline gap-x-2 py-2.5 text-left">
                  <span className="fig text-xl text-note">{Number(e.date.slice(8, 10))}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-ink group-hover:underline underline-offset-2">{what}</span>
                    {detail && <span className="block truncate text-xs text-ink-soft first-letter:uppercase">{detail}</span>}
                  </span>
                  <span className={`fig text-lg ${counted ? 'text-ink' : 'text-ink-soft'}`}>{n(e.amount)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
