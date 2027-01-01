import { CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Expense } from '@/db/types';
import { totalsBy } from '@/utils/aggregate';
import { monthProgress, projectMonthEnd } from '@/utils/analysis';
import { formatMKD, formatMonthLabel, formatNumber } from '@/utils/format';
import { useGlow } from '@/components/charts/useGlow';
import { chart, color } from '@/theme';
import { t } from '@/i18n/t';

interface Point {
  day: number;
  spent: number | null; // running total, up to today
  even: number; // an even pace to the whole budget
}

const shortMonth = (month: string) => formatMonthLabel(month).slice(0, 3);

// Spending through the month against an even pace to the budget, with a note
// on where the month is heading.
export function BudgetProgress({ month, spending, spendable }: { month: string; spending: Expense[]; spendable: number }) {
  const progress = monthProgress(month);
  const glow = useGlow();
  const elapsed = progress.isFuture ? 0 : progress.day;
  const byDay = totalsBy(spending, (e) => Number(e.date.slice(8, 10)));

  let running = 0;
  const data: Point[] = Array.from({ length: progress.days }, (_, i) => {
    const day = i + 1;
    running += byDay.get(day) ?? 0;
    return { day, spent: day <= elapsed ? running : null, even: Math.round((spendable * day) / progress.days) };
  });
  const spent = running;
  const projected = projectMonthEnd(spent, progress);
  const onTrack = projected <= spendable;
  const last = elapsed > 0 ? data[elapsed - 1] : null;
  const ticks = [1, Math.ceil(progress.days / 2), progress.days];

  const status = progress.isFuture ? null
    : progress.isCurrent
      ? onTrack
        ? t('On track, about {amount} left at month end', { amount: formatMKD(spendable - projected) })
        : t('Over pace, about {amount} over by month end', { amount: formatMKD(projected - spendable) })
      : spent <= spendable
        ? t('Finished {amount} under budget', { amount: formatMKD(spendable - spent) })
        : t('Finished {amount} over budget', { amount: formatMKD(spent - spendable) });

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-fg-muted">{t('Budget progress')}</h3>
        {status && (
          <span className={`money inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-medium ${onTrack ? 'text-success' : 'text-danger'}`}>
            <span aria-hidden className={`size-1.5 rounded-full ${onTrack ? 'bg-success' : 'bg-danger'}`} />
            {status}
          </span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={210}>
        <LineChart data={data} margin={{ top: 10, right: 24, left: 24, bottom: 0 }}>
          {glow.defs}
          <CartesianGrid vertical={false} {...chart.grid} />
          <XAxis
            dataKey="day" ticks={ticks} interval={0} tick={chart.axisTick} axisLine={chart.axisLine} tickLine={false}
            tickFormatter={(d: number) => `${d} ${shortMonth(month)}`}
          />
          <YAxis hide domain={[0, (max: number) => Math.max(max, spendable)]} />
          <Tooltip
            contentStyle={chart.tooltip} labelStyle={chart.tooltipLabel} itemStyle={chart.tooltipItem}
            labelFormatter={(d) => `${d} ${formatMonthLabel(month)}`}
            formatter={(value: number, name: string) => [formatMKD(value), name === 'spent' ? t('Spent so far') : t('Even pace')]}
          />
          <Line type="linear" dataKey="even" stroke={color('fg-muted')} strokeDasharray="5 5" strokeWidth={1.5} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="spent" stroke={color(onTrack ? 'accent-strong' : 'danger')} filter={glow.filter} strokeWidth={2.5} dot={false} connectNulls={false} isAnimationActive={false} />
          {last && progress.isCurrent && (
            <ReferenceDot x={last.day} y={last.spent ?? 0} r={5} fill={color('surface')} stroke={color(onTrack ? 'accent-strong' : 'danger')} strokeWidth={2.5} />
          )}
        </LineChart>
      </ResponsiveContainer>
      <p className="sr-only">{t('{spent} spent of {spendable}.', { spent: formatNumber(spent), spendable: formatNumber(spendable) })}</p>
    </div>
  );
}
