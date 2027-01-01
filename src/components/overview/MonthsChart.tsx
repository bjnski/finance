import { Bar, BarChart, CartesianGrid, Cell, Customized, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MonthFlow } from '@/utils/cashflow';
import { formatMKD, formatMonthLabel, formatMonthShort, formatNumber } from '@/utils/format';
import { useGlow } from '@/components/charts/useGlow';
import { useFade } from '@/components/charts/useFade';
import { chart, color, tint } from '@/theme';
import { t } from '@/i18n/t';

/** Short axis numbers: 1.5k rather than 1.500. */
const compact = (v: number) => (v >= 1000 ? `${formatNumber(v / 1000)}k` : formatNumber(v));

interface Band { xAxisMap?: Record<string, { scale: ((v: string) => number) & { bandwidth?: () => number } }>; offset?: { top: number; height: number } }

/** The picked month's column, shaded behind its bars. */
function PickedBand({ month, ...props }: Band & { month: string }) {
  const axis = props.xAxisMap && Object.values(props.xAxisMap)[0];
  const x = axis?.scale(month);
  const width = axis?.scale.bandwidth?.();
  if (x === undefined || !width || !props.offset) return null;
  return <rect x={x} y={props.offset.top - 4} width={width} height={props.offset.height + 4} rx={14} fill={tint(color('accent'), 14)} />;
}

function FlowTooltip({ active, payload, titleOf }: { active?: boolean; payload?: { payload: MonthFlow }[]; titleOf: (key: string) => string }) {
  const d = active && payload?.[0]?.payload;
  if (!d) return null;
  return (
    <div style={chart.tooltip}>
      <p style={chart.tooltipLabel}>{titleOf(d.month)}</p>
      <p className="flex justify-between gap-4"><span className="text-fg-muted">{t('In')}</span><span className="fig font-semibold">{formatMKD(d.in)}</span></p>
      <p className="flex justify-between gap-4"><span className="text-fg-muted">{t('Spent')}</span><span className="fig font-semibold">{formatMKD(d.out)}</span></p>
    </div>
  );
}

// Money in and money spent, month by month, side by side. A click picks a
// month (shaded, the others dimmed); a click on it again lets it go.
export function MonthsChart({ data, month, selected, onSelect, tickLabel = formatMonthShort, titleOf = formatMonthLabel }: {
  /** Months, or anything else keyed in `month` (weeks, by their first day). */
  data: MonthFlow[];
  /** The axis label for a key; a month's short name when not given. */
  tickLabel?: (key: string) => string;
  /** The tooltip's title for a key; the month's name when not given. */
  titleOf?: (key: string) => string;
  month: string; // the month on screen, labelled in bold
  selected: string | null;
  onSelect: (month: string | null) => void;
}) {
  const dim = (m: string) => (selected && m !== selected ? 0.35 : 1);
  const glow = useGlow();
  const fade = useFade({ in: color('accent'), out: color('danger') });
  return (
    <div data-own-click>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart
          data={data} barGap={2} barCategoryGap="30%" margin={{ top: 12, right: 0, left: 0, bottom: 0 }}
          onClick={(e) => { const m = e?.activeLabel ? String(e.activeLabel) : null; if (m) onSelect(m === selected ? null : m); }}
          className="cursor-pointer"
        >
          {glow.defs}
          {fade.defs}
          {selected && <Customized component={(props: Band) => <PickedBand {...props} month={selected} />} />}
          <CartesianGrid vertical={false} {...chart.grid} />
          <YAxis tick={chart.axisTick} axisLine={false} tickLine={false} width={40} tickFormatter={compact} />
          <XAxis
            dataKey="month" axisLine={false} tickLine={false} interval={0}
            tick={({ x, y, payload }: { x: number; y: number; payload: { value: string } }) => {
              const strong = payload.value === (selected ?? month);
              return (
                <text x={x} y={y + 14} textAnchor="middle" fontSize="0.75rem" fill={color(strong ? 'fg' : 'fg-muted')} fontWeight={strong ? 600 : 400}>
                  {tickLabel(payload.value)}
                </text>
              );
            }}
          />
          <Tooltip content={<FlowTooltip titleOf={titleOf} />} cursor={{ fill: tint(color('fg'), 5), radius: 14 } as object} />
          <Bar dataKey="in" name={t('In')} fill={fade.url('in')} filter={glow.filter} radius={5} maxBarSize={10} minPointSize={3} isAnimationActive={false}>
            {data.map((d) => <Cell key={d.month} fillOpacity={dim(d.month)} />)}
          </Bar>
          <Bar dataKey="out" name={t('Spent')} fill={fade.url('out')} filter={glow.filter} radius={5} maxBarSize={10} minPointSize={3} isAnimationActive={false}>
            {data.map((d) => <Cell key={d.month} fillOpacity={dim(d.month)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="sr-only">
        {data.map((d) => t('{month}: {in} in, {out} spent.', { month: titleOf(d.month), in: formatNumber(d.in), out: formatNumber(d.out) })).join(' ')}
      </p>
    </div>
  );
}
