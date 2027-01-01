import { Panel } from '@/components/ui/Panel';
import { formatMKD } from '@/utils/format';
import type { CategoryBaseline } from '@/utils/analysis';
import { richText } from '@/components/ui/richText';
import { t, tn } from '@/i18n/t';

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
    <Panel title={t('Categories vs usual')} aside={monthsCounted ? tn(monthsCounted, 'Against {n} month', 'Against {n} months') : undefined}>
      {monthsCounted === 0 ? (
        <p className="text-sm text-fg-muted">{t('Needs at least one earlier month with spending to compare against.')}</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-fg-muted">{t('Nothing to compare yet.')}</p>
      ) : (
        <>
          <p className="text-xs text-fg-muted mb-4">
            {inProgress ? t('Spent so far against what you usually spend by this day of the month.') : t('This month against a typical month.')}
            {flagged > 0 && <span className="text-danger"> {tn(flagged, '{n} unusually high.', '{n} unusually high.')}</span>}
          </p>
          <ul className="space-y-3">
            {shown.map((r) => {
              const diff = r.current - r.usual;
              return (
                <li key={r.categoryId}>
                  <div className="flex items-baseline justify-between gap-2 mb-1">
                    <span className={`text-sm truncate ${r.flagged ? 'text-danger font-medium' : 'text-fg'}`}>
                      {categoryName(r.categoryId)}
                      {r.flagged && <span className="ml-1.5 rounded-full bg-danger/15 px-1.5 py-px text-2xs">{t('unusual')}</span>}
                    </span>
                    <span className="money text-xs text-fg-muted whitespace-nowrap">
                      {richText(t('{current}, usually {usual}', { usual: formatMKD(r.usual) }), {
                        current: <span className="fig text-body font-semibold text-fg">{formatMKD(r.current)}</span>,
                      })}
                    </span>
                  </div>
                  <div className="relative h-1.5 rounded-full bg-raised">
                    <div className={`h-full rounded-full ${r.flagged ? 'bg-danger' : diff > 0 ? 'bg-warning' : 'bg-accent-strong'}`}
                      style={{ width: `${(r.current / scale) * 100}%` }} />
                    {r.usual > 0 && (
                      <div className="absolute -inset-y-1 w-0.5 rounded-full bg-fg/80" style={{ left: `calc(${(r.usual / scale) * 100}% - 0.0625rem)` }}
                        title={t('Usual: {amount}', { amount: formatMKD(r.usual) })} />
                    )}
                  </div>
                  {inProgress && r.flagged && r.fullMonthAverage > 0 && (
                    <p className="money mt-1 text-xs text-fg-muted">{t('Whole month usually {amount}', { amount: formatMKD(r.fullMonthAverage) })}</p>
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
