import { totalIncome } from '@/utils/budget';
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ReferenceLine, Cell, ResponsiveContainer } from 'recharts';
import { useHouseholdData } from '@/context/householdDataContext';
import { formatMKD, formatMonthShort, formatMonthLabel, recentMonths } from '@/utils/format';
import { sumAmounts } from '@/utils/aggregate';
import { isComplete } from '@/utils/analysis';
import { useGlow } from '@/components/charts/useGlow';
import { chart, color } from '@/theme';
import { Panel } from './ui/Panel';
import { Spinner } from './ui/Spinner';
import { Stat } from './ui/Stat';
import { t } from '@/i18n/t';

const MONTHS_BACK = 6;

interface SavingsPoint {
  month: string;
  label: string;
  saved: number | null; // income − spending; null when no budget was set
  goal: number | null;
  complete: boolean;
}

// What was *actually* saved each month (income − spending) against the goal
// set for that month. Overspending shows up as bars short of, or below, the
// goal line. The month in progress is drawn hollow: its "saved" is only what
// hasn't been spent yet, so it's shown apart from the completed months.
export function SavingsTracker({ month }: { month: string }) {
  const glow = useGlow();
  const { forMonth, expensesLoading, budgets } = useHouseholdData();
  const months = recentMonths(MONTHS_BACK, month);

  const data: SavingsPoint[] = months.map((m) => {
    const budget = budgets[m];
    const complete = isComplete(m);
    if (!budget) return { month: m, label: formatMonthShort(m), saved: null, goal: null, complete };
    return {
      month: m,
      label: formatMonthShort(m),
      saved: totalIncome(budget) - sumAmounts(forMonth(m).spending),
      goal: budget.savingsGoal,
      complete,
    };
  });

  const done = data.filter((d): d is SavingsPoint & { saved: number; goal: number } => d.saved !== null && d.complete);
  const cumulative = done.reduce((s, d) => s + d.saved, 0);
  const current = data.find((d) => d.month === month);
  const hasData = data.some((d) => d.saved !== null);

  const fillFor = (d: SavingsPoint) => {
    if (d.saved === null || d.goal === null) return color('line-strong');
    if (d.saved < 0) return color('danger');
    return d.saved >= d.goal ? color('accent-strong') : color('warning');
  };

  return (
    <Panel title={t('Savings')} aside={t('Last {n} months', { n: MONTHS_BACK })}>
      {expensesLoading && !hasData ? (
        <Spinner />
      ) : !hasData ? (
        <p className="text-sm text-fg-muted py-8 text-center">{t('Set an income and savings goal for a month to start tracking.')}</p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={190}>
            <ComposedChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
              {glow.defs}
              <XAxis dataKey="label" tick={chart.axisTick} axisLine={chart.axisLine} tickLine={false} />
              <YAxis hide />
              <ReferenceLine y={0} stroke={color('line-strong')} />
              <Tooltip
                cursor={chart.cursor}
                contentStyle={chart.tooltip} labelStyle={chart.tooltipLabel} itemStyle={chart.tooltipItem}
                formatter={(value: number, name: string, item: { payload?: SavingsPoint }) => [
                  formatMKD(value),
                  name === 'saved' ? (item.payload?.complete ? t('Saved') : t('Saved so far')) : t('Goal'),
                ]}
                labelFormatter={(_label, payload) => (payload?.[0] ? formatMonthLabel(payload[0].payload.month) : '')}
              />
              <Bar dataKey="saved" filter={glow.filter} isAnimationActive={false} radius={[6, 6, 0, 0]} barSize={24}>
                {data.map((d) => (
                  <Cell
                    key={d.month}
                    fill={d.complete ? fillFor(d) : 'transparent'}
                    stroke={d.complete ? undefined : fillFor(d)}
                    strokeDasharray={d.complete ? undefined : '3 2'}
                  />
                ))}
              </Bar>
              <Line
                dataKey="goal"
                type="monotone"
                stroke={color('fg-muted')}
                strokeWidth={1.5}
                strokeDasharray="4 3"
                dot={{ r: 2.5, fill: color('fg-muted') }}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-accent-strong" /> {t('Met the goal')}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-warning" /> {t('Short of it')}</span>
            <span className="flex items-center gap-1.5"><span className="w-4 border-t border-dashed border-fg-muted" /> {t('The goal')}</span>
            {data.some((d) => !d.complete && d.saved !== null) && (
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs border border-dashed border-fg-muted" /> {t('In progress')}</span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
            {current && current.saved !== null && current.goal !== null ? (
              <Stat
                label={current.complete ? t('Saved in {month}', { month: formatMonthShort(month) }) : t('{month} so far', { month: formatMonthShort(month) })}
                value={formatMKD(current.saved)}
                sub={
                  current.saved >= current.goal
                    ? current.complete
                      ? t('{amount} over goal', { amount: formatMKD(current.saved - current.goal) })
                      : t('{amount} above goal for now', { amount: formatMKD(current.saved - current.goal) })
                    : t('{amount} short of goal', { amount: formatMKD(current.goal - current.saved) })
                }
                tone={current.saved >= current.goal ? 'success' : 'danger'}
              />
            ) : (
              <Stat label={t('Saved in {month}', { month: formatMonthShort(month) })} value="—" sub={t('no budget set')} />
            )}
            <Stat
              label={done.length ? t('Saved over {n} full months', { n: done.length }) : t('Saved over full months')}
              value={done.length ? formatMKD(cumulative) : '—'}
              sub={done.length ? t('cumulative actual') : t('none in this window yet')}
              tone={done.length ? (cumulative >= 0 ? 'success' : 'danger') : undefined}
            />
          </div>
        </>
      )}
    </Panel>
  );
}
