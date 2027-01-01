import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PeriodBar } from '@/utils/periods';
import { useGlow } from '@/components/charts/useGlow';
import { chart, tint } from '@/theme';
import { formatMKD, formatNumber } from '@/utils/format';
import { t } from '@/i18n/t';

/** Room for the longest label on the side, e.g. "90.000". */
const axisWidth = (bars: PeriodBar[]) => 12 + 7 * formatNumber(Math.max(0, ...bars.map((b) => b.value))).length;

/** Thin bars for a month of days; wider ones for a week or a year. */
const barSize = (count: number) => (count > 14 ? 6 : 22);

// One bar per day or month in the category's colour; today/this month stands out.
// Empty days keep a sliver so the rhythm of the period stays visible.
export function PeriodBars({ bars, fill }: { bars: PeriodBar[]; fill: string }) {
  const glow = useGlow();
  // Label about five bars, always the first and the last.
  const step = Math.max(1, Math.ceil(bars.length / 5));
  const last = bars.length - 1;
  // Every step-th bar and the last, dropping one that would crowd the last.
  const ticks = bars.filter((_, i) => i === last || (i % step === 0 && last - i >= step / 2)).map((b) => b.key);
  const labelOf = new Map(bars.map((b) => [b.key, b.label]));

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={bars} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
        {glow.defs}
        <CartesianGrid vertical={false} {...chart.grid} />
        <XAxis
          dataKey="key" ticks={ticks} interval={0} tick={chart.axisTick} axisLine={chart.axisLine} tickLine={false}
          tickFormatter={(k: string) => labelOf.get(k) ?? ''}
        />
        <YAxis width={axisWidth(bars)} tick={chart.axisTick} axisLine={false} tickLine={false} tickCount={3} tickFormatter={(v: number) => formatNumber(v)} />
        <Tooltip
          cursor={chart.cursor} contentStyle={chart.tooltip} labelStyle={chart.tooltipLabel} itemStyle={chart.tooltipItem}
          labelFormatter={(k) => labelOf.get(String(k)) ?? String(k)}
          formatter={(v: number) => [formatMKD(v), t('Spent')]}
        />
        <Bar dataKey="value" filter={glow.filter} barSize={barSize(bars.length)} radius={[4, 4, 4, 4]} minPointSize={2} isAnimationActive={false}>
          {bars.map((b) => <Cell key={b.key} fill={b.isCurrent || b.value > 0 ? fill : tint(fill, 35)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

