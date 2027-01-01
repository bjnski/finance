import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DayFlow } from '@/utils/cashflow';
import { runningFlow } from '@/utils/cashflow';
import { formatMKD, formatNumber, formatShortDate, todayISO } from '@/utils/format';
import { useGlow } from '@/components/charts/useGlow';
import { useFade } from '@/components/charts/useFade';
import { chart, color, tint } from '@/theme';
import { t } from '@/i18n/t';

export type FlowChartMode = 'bars' | 'line';

/** A tick a week apart: the 1st, 8th, 15th, 22nd and 29th. */
const WEEK = 7;
/** Days between labels, so two never overlap. */
const MIN_TICK_GAP = 4;
const HEIGHT = 240;

/** Short axis numbers: 1.5k rather than 1.500. */
const compact = (v: number) => (v >= 1000 ? `${formatNumber(v / 1000)}k` : formatNumber(v));

function DayTooltip({ active, payload, running }: { active?: boolean; payload?: { payload: DayFlow }[]; running: boolean }) {
  const d = active && payload?.[0]?.payload;
  if (!d) return null;
  return (
    <div style={chart.tooltip}>
      <p style={chart.tooltipLabel}>{running ? t('Up to {date}', { date: formatShortDate(d.date) }) : formatShortDate(d.date)}</p>
      <p className="flex justify-between gap-4"><span className="text-fg-muted">{t('Inflow')}</span><span className="fig font-semibold">{formatMKD(d.in)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-fg-muted">{t('Outflow')}</span><span className="fig font-semibold">{formatMKD(d.out)}</span></p>
    </div>
  );
}

// Money in and out on each day of the month, as pairs of bars, or as two
// running totals that climb through the month.
export function DailyFlowChart({ days, mode }: { days: readonly DayFlow[]; mode: FlowChartMode }) {
  const glow = useGlow();
  const fade = useFade({ in: color('accent'), out: color('danger') });
  const today = todayISO();
  // A label a week apart, and today's; a weekly one too close to today gives way to it.
  const hasToday = days.some((d) => d.date === today);
  const near = (date: string) => Math.abs(Number(date.slice(8, 10)) - Number(today.slice(8, 10))) < MIN_TICK_GAP;
  const ticks = days.filter((d, i) => i % WEEK === 0 && !(hasToday && d.date !== today && near(d.date))).map((d) => d.date);
  if (hasToday && !ticks.includes(today)) ticks.push(today);
  const data = mode === 'line' ? runningFlow(days) : [...days];

  const xAxis = (
    <XAxis
      dataKey="date" ticks={ticks} interval={0} axisLine={false} tickLine={false}
      tick={({ x, y, payload }: { x: number; y: number; payload: { value: string } }) => {
        const isToday = payload.value === today;
        return (
          <text x={x} y={y + 14} textAnchor="middle" fontSize="0.75rem" fill={color(isToday ? 'fg' : 'fg-muted')} fontWeight={isToday ? 600 : 400}>
            {formatShortDate(payload.value)}
          </text>
        );
      }}
    />
  );
  const yAxis = <YAxis tick={chart.axisTick} axisLine={false} tickLine={false} width={40} tickFormatter={compact} />;
  const tooltip = <Tooltip content={<DayTooltip running={mode === 'line'} />} cursor={{ fill: tint(color('fg'), 5) } as object} />;
  const margin = { top: 12, right: 8, left: 0, bottom: 0 };

  return (
    <div>
      <ResponsiveContainer width="100%" height={HEIGHT}>
        {mode === 'bars' ? (
          <BarChart data={data} barGap={1} margin={margin}>
            {glow.defs}
            {fade.defs}
            <CartesianGrid vertical={false} {...chart.grid} />
            {yAxis}{xAxis}{tooltip}
            <Bar dataKey="in" name={t('Inflow')} fill={fade.url('in')} filter={glow.filter} radius={3} maxBarSize={6} minPointSize={2} isAnimationActive={false} />
            <Bar dataKey="out" name={t('Outflow')} fill={fade.url('out')} filter={glow.filter} radius={3} maxBarSize={6} minPointSize={2} isAnimationActive={false} />
          </BarChart>
        ) : (
          <LineChart data={data} margin={margin}>
            {glow.defs}
            <CartesianGrid vertical={false} {...chart.grid} />
            {yAxis}{xAxis}{tooltip}
            <Line type="monotone" dataKey="in" name={t('Inflow')} stroke={color('accent')} strokeWidth={2.5} dot={false} filter={glow.filter} isAnimationActive={false} />
            <Line type="monotone" dataKey="out" name={t('Outflow')} stroke={color('danger')} strokeWidth={2.5} dot={false} filter={glow.filter} isAnimationActive={false} />
          </LineChart>
        )}
      </ResponsiveContainer>
      <div className="mt-2 flex justify-center gap-5 text-sm text-fg-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-accent" />{t('Inflow')}</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-danger" />{t('Outflow')}</span>
      </div>
    </div>
  );
}
