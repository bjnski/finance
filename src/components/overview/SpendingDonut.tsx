import { Cell, Pie, PieChart } from 'recharts';
import type { Expense } from '@/db/types';
import { sumAmounts, totalsBy } from '@/utils/aggregate';
import { CURRENCY, formatMKD, formatNumber, formatMonthHeading } from '@/utils/format';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { Panel } from '@/components/ui/Panel';
import { BigAmount } from '@/components/ui/BigAmount';
import { VsLastMonth } from './VsLastMonth';
import { t } from '@/i18n/t';

const SIZE = 176;
const LEGEND_ROWS = 6;

// The month's spending as a ring by category, biggest first, with a legend.
// A slice or a legend row opens its category.
export function SpendingDonut({ month, spending, previousTotal, categoryName, onSelectCategory, onOpen }: {
  month: string;
  spending: Expense[];
  previousTotal: number; // the month before's spending, for the comparison

  categoryName: (id: string) => string;
  onSelectCategory: (id: string) => void;
  onOpen: () => void;
}) {
  const categoryStyle = useCategoryStyle();
  const total = sumAmounts(spending);
  const slices = [...totalsBy(spending, (e) => e.categoryId)]
    .map(([id, amount]) => {
      const name = categoryName(id);
      return { id, name, amount, color: categoryStyle(name).color };
    })
    .sort((a, b) => b.amount - a.amount);
  const shown = slices.slice(0, LEGEND_ROWS);
  const rest = slices.slice(LEGEND_ROWS);

  return (
    <Panel title={t('Expenses')} subtitle={formatMonthHeading(month)} onOpen={onOpen} openLabel={t('Expenses: open Analysis')}>
      <BigAmount amount={total} />
      <VsLastMonth month={month} current={total} previous={previousTotal} />
      <div className="mt-5" />
      {total === 0 ? (
        <p className="text-sm text-fg-muted">{t('Nothing spent yet this month. New entries show up here by category.')}</p>
      ) : (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
          <div data-own-click className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
            <PieChart width={SIZE} height={SIZE}>
              <Pie
                data={slices} dataKey="amount" nameKey="name" innerRadius={SIZE * 0.34} outerRadius={SIZE / 2}
                paddingAngle={slices.length > 1 ? 2 : 0} cornerRadius={4} stroke="none" isAnimationActive={false}
                className="cursor-pointer" onClick={(slice: { id?: string }) => slice.id && onSelectCategory(slice.id)}
              >
                {slices.map((s) => <Cell key={s.id} fill={s.color} />)}
              </Pie>
            </PieChart>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="fig text-xl font-bold">{formatNumber(total)}</span>
              <span className="text-xs text-fg-muted">{t('{currency} spent', { currency: CURRENCY })}</span>
            </div>
          </div>

          <ul className="w-full min-w-0 flex-1 space-y-0.5">
            {shown.map((s) => (
              <li key={s.id}>
                <button
                  type="button" onClick={() => onSelectCategory(s.id)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-hover"
                >
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="text-xs text-fg-muted">{Math.round((s.amount / total) * 100)}%</span>
                  <span className="fig w-20 text-right font-medium">{formatNumber(s.amount)}</span>
                </button>
              </li>
            ))}
            {rest.length > 0 && (
              <li className="money px-2 pt-1 text-xs text-fg-muted">
                {t('and {n} more, {amount}', { n: rest.length, amount: formatMKD(sumAmounts(rest)) })}
              </li>
            )}
          </ul>
        </div>
      )}
    </Panel>
  );
}
