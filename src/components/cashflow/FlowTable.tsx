import type { FlowLine } from '@/utils/cashflow';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Icon } from '@/components/ui/Icon';
import { formatNumber } from '@/utils/format';
import { t, tn } from '@/i18n/t';

const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:grid-cols-[minmax(0,1fr)_6rem_4.5rem_5rem_8rem]';

/** "+12%", "−50%", or a dash when there's nothing to compare with. */
function Change({ change, moreIsGood }: { change: number | null; moreIsGood: boolean }) {
  if (change === null) return <span className="text-fg-muted">–</span>;
  const pct = Math.round(change * 100);
  if (pct === 0) return <span className="text-fg-muted">0%</span>;
  const good = pct > 0 === moreIsGood;
  return <span className={good ? 'text-success' : 'text-danger'}>{pct > 0 ? '+' : '−'}{Math.abs(pct)}%</span>;
}

// One side of the cash flow: a heading with its total, then a line per
// category with how many entries, its share, the change on last month and
// the amount. A line opens its category when there's somewhere to go.
export function FlowTable({ title, lines, nameOf, direction, onOpen, onOpenAll }: {
  title: string;
  lines: readonly FlowLine[];
  nameOf: (categoryId: string) => string;
  direction: 'in' | 'out';
  onOpen?: (categoryId: string) => void;
  /** Shows every entry of this side. */
  onOpenAll?: () => void;
}) {
  const total = lines.reduce((s, l) => s + l.amount, 0);
  const count = lines.reduce((s, l) => s + l.count, 0);
  const countLabel = tn(count, '{n} transaction', '{n} transactions');
  const amountClass = direction === 'in' ? 'text-success' : 'text-fg';

  return (
    <section>
      <div className={`mb-2 px-4 ${COLUMNS}`}>
        <h2 className="flex items-baseline gap-3 text-lg font-semibold text-fg">
          {title}
          {onOpenAll ? (
            <button type="button" onClick={onOpenAll} className="inline-flex items-center text-sm font-normal text-fg-muted hover:text-fg">
              {countLabel}<Icon name="chevronRight" className="size-4" />
            </button>
          ) : <span className="text-sm font-normal text-fg-muted">{countLabel}</span>}
        </h2>
        <span className="hidden text-right text-xs font-medium text-fg-muted sm:block">{t('Transactions')}</span>
        <span className="hidden text-right text-xs font-medium text-fg-muted sm:block">{t('Share')}</span>
        <span className="hidden text-right text-xs font-medium text-fg-muted sm:block">{t('Change')}</span>
        <span className="fig text-right text-lg font-semibold text-fg">{formatNumber(total)}</span>
      </div>

      {lines.length === 0 ? (
        <p className="rounded-card bg-surface px-4 py-6 text-center text-sm text-fg-muted">
          {direction === 'in' ? t('No money in this month.') : t('Nothing spent this month.')}
        </p>
      ) : (
        <ul className="rounded-card bg-surface py-1">
          {lines.map((l) => {
            const name = nameOf(l.categoryId);
            const cells = (
              <>
                <span className="flex min-w-0 items-center gap-3">
                  <CategoryIcon name={name} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-fg">{name}</span>
                    <span className="block text-xs text-fg-muted sm:hidden">{l.count} · {Math.round(l.share * 100)}%</span>
                  </span>
                </span>
                <span className="hidden text-right text-sm text-fg-muted sm:block">{l.count}</span>
                <span className="hidden text-right text-sm text-fg-muted sm:block">{Math.round(l.share * 100)}%</span>
                <span className="hidden text-right text-sm sm:block"><Change change={l.change} moreIsGood={direction === 'in'} /></span>
                <span className={`fig text-right font-semibold ${amountClass}`}>{formatNumber(l.amount)}</span>
              </>
            );
            return (
              <li key={l.categoryId}>
                {onOpen ? (
                  <button type="button" onClick={() => onOpen(l.categoryId)} className={`w-full rounded-card px-4 py-3 text-left transition-colors hover:bg-raised/60 ${COLUMNS}`}>
                    {cells}
                  </button>
                ) : <div className={`px-4 py-3 ${COLUMNS}`}>{cells}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
