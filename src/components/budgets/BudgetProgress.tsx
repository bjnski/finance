import { CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Expense } from '@/db/types';
import { totalsBy } from '@/utils/aggregate';
import { forecastMonthEnd, monthProgress } from '@/utils/analysis';
import { useUsualPace } from '@/hooks/useUsualPace';
import { formatMKD, formatMonthLabel, formatMonthShort, formatNumber, nextMonth } from '@/utils/format';
import { useGlow } from '@/components/charts/useGlow';
import { chart, color } from '@/theme';
import { t } from '@/i18n/t';

interface Point {
  day: number;
  spent: number | null; // running total, up to today
  forecast: number | null; // from today to the month's end, as spending usually goes
  even: number; // an even pace to the whole budget
}

const shortMonth = (month: string) => formatMonthLabel(month).slice(0, 3);

/** "Aug–Nov" for months in a row, else each one: "Aug, Oct". */
function monthList(months: readonly string[]): string {
  const sorted = [...months].sort();
  const inARow = sorted.every((m, i) => i === 0 || nextMonth(sorted[i - 1]) === m);
  if (sorted.length > 1 && inARow) return `${formatMonthShort(sorted[0])}–${formatMonthShort(sorted[sorted.length - 1])}`;
  return sorted.map((m) => formatMonthShort(m)).join(', ');
}

// Spending through the month against an even pace to the budget, and where
// the month is heading: from today on, as spending usually goes in the rest
// of a month (from earlier whole months), or at the pace so far without them.
export function BudgetProgress({ month, spending, spendable, categoryId }: {
  month: string;
  spending: Expense[];
  spendable: number;
  /** The category the spending is in, so its own usual pace is used. */
  categoryId?: string;
}) {
  const progress = monthProgress(month);
  const usual = useUsualPace(month, categoryId);
  const glow = useGlow();
  const elapsed = progress.isFuture ? 0 : progress.day;
  const byDay = totalsBy(spending, (e) => Number(e.date.slice(8, 10)));

  let running = 0;
  const data: Point[] = Array.from({ length: progress.days }, (_, i) => {
    const day = i + 1;
    running += byDay.get(day) ?? 0;
    return { day, spent: day <= elapsed ? running : null, forecast: null, even: Math.round((spendable * day) / progress.days) };
  });
  const spent = running;
  const projected = forecastMonthEnd(spent, progress, usual);
  if (progress.isCurrent && elapsed > 0) {
    // What usually comes after today, added to what's spent; the pace so far without earlier months.
    const from = usual ? usual.byDay[elapsed - 1] : 0;
    for (let d = elapsed; d <= progress.days; d++) {
      const more = usual ? Math.max(0, usual.byDay[d - 1] - from) : (spent / elapsed) * (d - elapsed);
      data[d - 1].forecast = Math.round(spent + more);
    }
  }
  const onTrack = projected <= spendable;
  const last = elapsed > 0 ? data[elapsed - 1] : null;
  const ticks = [1, Math.ceil(progress.days / 2), progress.days];

  const status = progress.isFuture ? null
    : progress.isCurrent
      ? onTrack
        ? t('On track, about {amount} left at month end', { amount: formatMKD(Math.max(0, spendable - projected)) })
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
            formatter={(value: number, name: string) => [formatMKD(value), name === 'spent' ? t('Spent so far') : name === 'forecast' ? t('Forecast') : t('Even pace')]}
          />
          <Line type="monotone" dataKey="forecast" stroke={color(onTrack ? 'accent-strong' : 'danger')} strokeOpacity={0.55} strokeDasharray="3 4" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
          <Line type="linear" dataKey="even" stroke={color('fg-muted')} strokeDasharray="5 5" strokeWidth={1.5} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="spent" stroke={color(onTrack ? 'accent-strong' : 'danger')} filter={glow.filter} strokeWidth={2.5} dot={false} connectNulls={false} isAnimationActive={false} />
          {last && progress.isCurrent && (
            <ReferenceDot x={last.day} y={last.spent ?? 0} r={5} fill={color('surface')} stroke={color(onTrack ? 'accent-strong' : 'danger')} strokeWidth={2.5} />
          )}
        </LineChart>
      </ResponsiveContainer>
      {progress.isCurrent && (
        <p className="mt-1 text-xs text-fg-muted">
          {usual
            ? t('The dotted line is how you usually spend in the rest of a month, from {months}.', { months: monthList(usual.months) })
            : t('The dotted line carries on at the pace so far; after a whole month of entries it follows how you usually spend.')}
        </p>
      )}
      <p className="sr-only">{t('{spent} spent of {spendable}.', { spent: formatNumber(spent), spendable: formatNumber(spendable) })}</p>
    </div>
  );
}
