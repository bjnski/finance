import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useGlow } from '@/components/charts/useGlow';
import { chart, color } from '@/theme';
import { formatMKD, formatMonthLabel, formatNumber } from '@/utils/format';
import { t } from '@/i18n/t';

/** Day ticks a week apart, ending on the month's last day. */
const ticksFor = (days: number) => [1, 8, 15, 22, days].filter((d, i, all) => d <= days && (i === all.length - 1 || days - d >= 4));

// What's left of the month's money, day by day: a smooth, glowing line that
// falls with the payments, filled down to zero. A dot marks today, so the
// first day of a month, a line of one point, still shows where it stands.
export function LeftChart({ month, points }: { month: string; points: { day: number; left: number | null }[] }) {
  const gradient = useId();
  const glow = useGlow();
  const today = points.reduce((last, p, i) => (p.left !== null ? i : last), -1);
  const latest = today >= 0 ? points[today].left! : 0;
  const stroke = color(latest < 0 ? 'danger' : 'accent');
  const shortMonth = formatMonthLabel(month).slice(0, 3);

  return (
    <ResponsiveContainer width="100%" height={230}>
      <AreaChart data={points} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        {glow.defs}
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={0.25} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} {...chart.grid} />
        <XAxis dataKey="day" ticks={ticksFor(points.length)} tick={chart.axisTick} axisLine={false} tickLine={false} interval={0} />
        <YAxis tick={chart.axisTick} axisLine={false} tickLine={false} width={56} tickFormatter={(v: number) => formatNumber(v)} domain={[(min: number) => Math.min(0, min), 'auto']} />
        <ReferenceLine y={0} stroke={color('line-strong')} />
        <Tooltip
          contentStyle={chart.tooltip} labelStyle={chart.tooltipLabel} itemStyle={chart.tooltipItem} cursor={{ stroke: color('line-strong') }}
          labelFormatter={(day) => `${day} ${shortMonth}`} formatter={(v) => [formatMKD(Number(v)), t('Left')]}
        />
        <Area type="monotone" dataKey="left" stroke={stroke} filter={glow.filter} strokeWidth={2.5} fill={`url(#${gradient})`} connectNulls={false} isAnimationActive={false}
          dot={(d: { index: number; cx?: number; cy?: number }) => d.index === today && d.cx !== undefined && d.cy !== undefined
            ? <circle key={d.index} cx={d.cx} cy={d.cy} r={5} fill={stroke} stroke={color('surface')} strokeWidth={2} />
            : <g key={d.index} />}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
