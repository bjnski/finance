import { BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ResponsiveContainer } from 'recharts';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, formatMonthShort, formatMonthLabel, recentMonths } from '@/utils/format';
import { sumAmounts } from '@/utils/aggregate';
import { isComplete, monthProgress, projectMonthEnd } from '@/utils/analysis';
import { chart, colors } from '@/theme';
import { Panel } from './ui/Panel';
import { Spinner } from './ui/Spinner';
import { Stat } from './ui/Stat';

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
  const { forMonth, expensesLoading } = useHouseholdData();
  const months = recentMonths(MONTHS_BACK, month);

  const data: TrendPoint[] = months.map((m) => {
    const value = sumAmounts(forMonth(m).spending);
    const progress = monthProgress(m);
    return {
      month: m,
      label: formatMonthShort(m),
      value,
      rest: progress.isCurrent ? Math.max(0, projectMonthEnd(value, progress) - value) : null,
      selected: m === month,
      inProgress: progress.isCurrent,
    };
  });

  const complete = data.filter((d) => isComplete(d.month) && d.value > 0);
  const avg = complete.length ? Math.round(sumAmounts(complete.map((d) => ({ amount: d.value }))) / complete.length) : 0;
  const peak = complete.reduce<TrendPoint | null>((m, d) => (!m || d.value > m.value ? d : m), null);
  const hasData = data.some((d) => d.value > 0);
  const live = data.find((d) => d.inProgress);

  return (
    <Panel title="Spending trend" aside={`Last ${MONTHS_BACK} months`}>
      {expensesLoading && !hasData ? (
        <Spinner />
      ) : !hasData ? (
        <p className="text-sm text-ink-soft py-8 text-center">No spending recorded in this period yet.</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="label" tick={chart.axisTick} axisLine={chart.axisLine} tickLine={false} />
              <YAxis hide />
              <Tooltip
                cursor={chart.cursor}
                contentStyle={chart.tooltip} labelStyle={chart.tooltipLabel} itemStyle={chart.tooltipItem}
                formatter={(value: number, name: string, item: { payload?: TrendPoint }) =>
                  name === 'rest'
                    ? [formatMKD((item.payload?.value ?? 0) + value), 'On pace for']
                    : [formatMKD(value), item.payload?.inProgress ? 'Spent so far' : 'Spent']}
                labelFormatter={(_label, payload) => (payload?.[0] ? formatMonthLabel(payload[0].payload.month) : '')}
              />
              <Bar dataKey="value" stackId="m" barSize={34} radius={[3, 3, 0, 0]}>
                {data.map((d) => (
                  <Cell key={d.month} fill={d.selected ? colors.note : colors.ruleBold} />
                ))}
              </Bar>
              <Bar dataKey="rest" stackId="m" barSize={34} radius={[2, 2, 0, 0]} fill="transparent"
                stroke={colors.inkSoft} strokeDasharray="3 2" strokeWidth={1} />
            </BarChart>
          </ResponsiveContainer>

          {live && !!live.rest && (
            <p className="mt-2 text-xs text-ink-soft flex items-center gap-1.5">
              <span className="inline-block w-3 h-2.5 border border-dashed border-ink-soft" />
              {formatMonthLabel(live.month).split(' ')[0]} is in progress, on pace for {formatMKD(live.value + (live.rest ?? 0))}
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-rule pt-4">
            <Stat label="Monthly average" value={complete.length ? formatMKD(avg) : '—'}
              sub={complete.length ? `over ${complete.length} complete month${complete.length === 1 ? '' : 's'}` : 'no complete month yet'} />
            <Stat label="Highest month" value={peak ? formatMKD(peak.value) : '—'} sub={peak ? formatMonthLabel(peak.month) : ''} />
          </div>
        </>
      )}
    </Panel>
  );
}
