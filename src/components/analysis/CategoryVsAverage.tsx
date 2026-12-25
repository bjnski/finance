import { Panel } from '@/components/ui/Panel';
import { formatMKD } from '@/utils/format';
import type { CategoryBaseline } from '@/utils/analysis';

const MAX_ROWS = 8;

// Each category against its own recent history: a bar for this month and a
// tick for what's usual by the same point in the month.
export function CategoryVsAverage({ rows, monthsCounted, inProgress, categoryName }: {
  rows: CategoryBaseline[];
  monthsCounted: number;
  inProgress: boolean;
  categoryName: (id: string) => string;
}) {
  const shown = rows.filter((r) => r.current > 0 || r.usual > 0).slice(0, MAX_ROWS);
  const scale = Math.max(1, ...shown.map((r) => Math.max(r.current, r.usual)));
  const flagged = shown.filter((r) => r.flagged).length;

  return (
    <Panel title="Categories vs usual" aside={monthsCounted ? `Avg of ${monthsCounted} month${monthsCounted === 1 ? '' : 's'}` : undefined}>
      {monthsCounted === 0 ? (
        <p className="text-sm text-ink-soft">Needs at least one earlier month with spending to compare against.</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-ink-soft">Nothing to compare yet.</p>
      ) : (
        <>
          <p className="text-xs text-ink-soft mb-4">
            {inProgress ? 'Spent so far against what you usually spend by this day of the month.' : 'This month against a typical month.'}
            {flagged > 0 && <span className="text-debit"> {flagged} unusually high.</span>}
          </p>
          <ul className="space-y-3">
            {shown.map((r) => {
              const diff = r.current - r.usual;
              return (
                <li key={r.categoryId}>
                  <div className="flex items-baseline justify-between gap-2 mb-1">
                    <span className={`text-sm truncate ${r.flagged ? 'text-debit font-medium' : 'text-ink'}`}>
                      {categoryName(r.categoryId)}
                      {r.flagged && <span className="ml-1.5 font-mono text-[10px] uppercase tracking-wider">unusual</span>}
                    </span>
                    <span className="font-mono text-xs text-ink-soft whitespace-nowrap">
                      <span className="text-ink font-medium">{formatMKD(r.current)}</span>
                      {' · usually '}{formatMKD(r.usual)}
                    </span>
                  </div>
                  <div className="relative h-2 bg-ledgerbar border border-rule">
                    <div className={`h-full ${r.flagged ? 'bg-debit' : diff > 0 ? 'bg-caution' : 'bg-credit'}`}
                      style={{ width: `${(r.current / scale) * 100}%` }} />
                    {r.usual > 0 && (
                      <div className="absolute -inset-y-0.5 w-0.5 bg-ink" style={{ left: `calc(${(r.usual / scale) * 100}% - 1px)` }}
                        title={`Usual: ${formatMKD(r.usual)}`} />
                    )}
                  </div>
                  {inProgress && r.fullMonthAverage > 0 && (
                    <p className="mt-0.5 font-mono text-[10px] text-ink-soft">whole month usually {formatMKD(r.fullMonthAverage)}</p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Panel>
  );
}
