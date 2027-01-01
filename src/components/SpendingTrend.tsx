import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ResponsiveContainer } from 'recharts';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, formatMonthShort, formatMonthLabel, recentMonths } from '@/utils/format';
import { sumAmounts } from '@/utils/aggregate';
import { forecastMonthEnd, isComplete, isWholeMonth, monthProgress } from '@/utils/analysis';
import { useUsualPace } from '@/hooks/useUsualPace';
import { currentMonth } from '@/utils/format';
import { useGlow } from '@/components/charts/useGlow';
import { chart, color } from '@/theme';
import { Panel } from './ui/Panel';
import { Spinner } from './ui/Spinner';
import { Stat } from './ui/Stat';
import { t, tn } from '@/i18n/t';

const MONTHS_BACK = 6;

interface TrendPoint {
  month: string;
  label: string;
  value: number; // spent
  rest: number | null; // projected still to come (month in progress only; null hides it from the tooltip)
  selected: boolean;
  inProgress: boolean;
}

// Spending per month for the half-year up to the selected month. The month in
// progress is drawn as spent-so-far plus a dashed outline up to its projected
// month end, and is left out of the average so a half-finished month doesn't
// drag it down.
export function SpendingTrend({ month }: { month: string }) {
  const glow = useGlow();
  const { forMonth, expensesLoading } = useHouseholdData();
  const months = recentMonths(MONTHS_BACK, month);
  const usual = useUsualPace(currentMonth());

  const data: TrendPoint[] = months.map((m) => {
    const value = sumAmounts(forMonth(m).spending);
    const progress = monthProgress(m);
    return {
      month: m,
      label: formatMonthShort(m),
      value,
      rest: progress.isCurrent ? Math.max(0, forecastMonthEnd(value, progress, usual) - value) : null,
      selected: m === month,
      inProgress: progress.isCurrent,
    };
  });

  // The average leaves out the month under way and a first month that started partway.
  const complete = data.filter((d) => isComplete(d.month) && d.value > 0 && isWholeMonth(d.month, (m) => forMonth(m).all));
  const avg = complete.length ? Math.round(sumAmounts(complete.map((d) => ({ amount: d.value }))) / complete.length) : 0;
  const peak = complete.reduce<TrendPoint | null>((m, d) => (!m || d.value > m.value ? d : m), null);
  const hasData = data.some((d) => d.value > 0);
  const live = data.find((d) => d.inProgress);

  return (
    <Panel title={t('Spending trend')} aside={t('Last {n} months', { n: MONTHS_BACK })}>
      {expensesLoading && !hasData ? (
        <Spinner />
      ) : !hasData ? (
        <p className="text-sm text-fg-muted py-8 text-center">{t('No spending recorded in this period yet.')}</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              {glow.defs}
              <XAxis dataKey="label" tick={chart.axisTick} axisLine={chart.axisLine} tickLine={false} />
              <YAxis hide />
              <Tooltip
                cursor={chart.cursor}
                contentStyle={chart.tooltip} labelStyle={chart.tooltipLabel} itemStyle={chart.tooltipItem}
                formatter={(value: number, name: string, item: { payload?: TrendPoint }) =>
                  name === 'rest'
                    ? [formatMKD((item.payload?.value ?? 0) + value), t('On pace for')]
                    : [formatMKD(value), item.payload?.inProgress ? t('Spent so far') : t('Spent')]}
                labelFormatter={(_label, payload) => (payload?.[0] ? formatMonthLabel(payload[0].payload.month) : '')}
              />
              <Bar dataKey="value" isAnimationActive={false} stackId="m" barSize={28} radius={[6, 6, 0, 0]}>
                {data.map((d) => (
                  <Cell key={d.month} fill={d.selected ? color('accent') : color('line-strong')} filter={d.selected ? glow.filter : undefined} />
                ))}
              </Bar>
              <Bar dataKey="rest" isAnimationActive={false} stackId="m" barSize={28} radius={[6, 6, 0, 0]} fill="transparent"
                stroke={color('fg-muted')} strokeDasharray="3 2" strokeWidth={1} />
            </BarChart>
          </ResponsiveContainer>

          {live && !!live.rest && (
            <p className="money mt-2 text-xs text-fg-muted flex items-center gap-1.5">
              <span className="inline-block w-3 h-2.5 rounded-xs border border-dashed border-fg-muted" />
              {t('{month} is in progress, on pace for {amount}', { month: formatMonthLabel(live.month).split(' ')[0], amount: formatMKD(live.value + (live.rest ?? 0)) })}
            </p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
            <Stat label={t('Monthly average')} value={complete.length ? formatMKD(avg) : '—'}
              sub={complete.length ? tn(complete.length, 'over {n} complete month', 'over {n} complete months') : t('no complete month yet')} />
            <Stat label={t('Highest month')} value={peak ? formatMKD(peak.value) : '—'} sub={peak ? formatMonthLabel(peak.month) : ''} />
          </div>
        </>
      )}
    </Panel>
  );
}
