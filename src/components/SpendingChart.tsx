import { useState } from 'react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, LabelList,
} from 'recharts';
import type { Category, Expense } from '@/db/types';
import { formatMKD, UNCATEGORISED } from '@/utils/format';
import { totalsBy } from '@/utils/aggregate';
import { categoryColor, chart, colors, limitTone, toneBg, toneText } from '@/theme';

interface SpendingChartProps {
  expenses: Expense[];
  categories: Category[];
  onSelectCategory: (id: string) => void;
}

interface ChartEntry {
  id: string;
  name: string;
  value: number;
  color: string;
  limit?: number;
}

type ChartType = 'pie' | 'bar';

export function SpendingChart({ expenses, categories, onSelectCategory }: SpendingChartProps) {
  const [chartType, setChartType] = useState<ChartType>('pie');
  const categoryMap = new Map(categories.map((c) => [c.id!, c]));
  // Stable color per category: keyed by the category's position in the
  // name-ordered categories list, so a category keeps its color regardless of
  // how expenses reorder on add/edit/live-sync.
  const colorByCategory = new Map(categories.map((c, i) => [c.id!, categoryColor(i)]));

  const data: ChartEntry[] = Array.from(totalsBy(expenses, (e) => e.categoryId).entries())
    .map(([id, value]) => ({
      id,
      name: categoryMap.get(id)?.name ?? UNCATEGORISED,
      value,
      color: colorByCategory.get(id) ?? colors.inkSoft,
      limit: categoryMap.get(id)?.monthlyLimit,
    }))
    .sort((a, b) => b.value - a.value);

  const total = data.reduce((s, d) => s + d.value, 0);

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 gap-2">
        <p className="text-sm text-ink-soft">No expenses yet this month.</p>
      </div>
    );
  }

  const barHeight = Math.max(220, data.length * 40);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="eyebrow">Spending by category</span>
        <div className="inline-flex border border-rule-bold rounded-md overflow-hidden">
          {(['pie', 'bar'] as ChartType[]).map((type) => (
            <button
              key={type}
              onClick={() => setChartType(type)}
              className={`px-3.5 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                chartType === type ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {chartType === 'pie' ? (
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={96}
              paddingAngle={2}
              dataKey="value"
              onClick={(entry: ChartEntry) => onSelectCategory(entry.id)}
              style={{ cursor: 'pointer' }}
            >
              {data.map((entry) => (
                <Cell key={entry.id} fill={entry.color} stroke="none" />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number) => [formatMKD(value), 'Amount']}
              contentStyle={chart.tooltip}
            />
          </PieChart>
        </ResponsiveContainer>
      ) : (
        <ResponsiveContainer width="100%" height={barHeight}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 76, left: 0, bottom: 0 }}>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="name"
              width={92}
              tick={{ ...chart.axisTick, fontFamily: undefined }}
              axisLine={false}
              tickLine={false}
            />
            <Bar
              dataKey="value"
              radius={[0, 2, 2, 0]}
              onClick={(entry: ChartEntry) => onSelectCategory(entry.id)}
              style={{ cursor: 'pointer' }}
              barSize={18}
            >
              {data.map((entry) => (
                <Cell key={entry.id} fill={entry.color} />
              ))}
              <LabelList
                dataKey="value"
                position="right"
                formatter={(v: number) => formatMKD(v)}
                style={chart.label}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}

      <div className="border-t border-ink">
        {data.map((entry) => {
          const limitPct = entry.limit ? Math.round((entry.value / entry.limit) * 100) : null;
          const tone = limitPct !== null ? limitTone(limitPct) : null;
          const overLimit = tone === 'debit';

          return (
            <button
              key={entry.id}
              onClick={() => onSelectCategory(entry.id)}
              className="w-full flex items-center gap-3 px-2 py-2.5 text-left border-b border-rule hover:bg-ledgerbar transition-colors group"
            >
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: entry.color }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-ink truncate">{entry.name}</p>
                {entry.limit && (
                  <div className="mt-1 flex items-center gap-1.5 min-w-0">
                    <div className="h-1 w-12 shrink-0 bg-ledgerbar rounded-full overflow-hidden">
                      <div
                        className={`h-full ${toneBg[tone!]}`}
                        style={{ width: `${Math.min(100, limitPct!)}%` }}
                      />
                    </div>
                    <span
                      className={`font-mono text-[10px] font-medium leading-none truncate ${
                        tone === 'credit' ? 'text-ink-soft' : toneText[tone!]
                      }`}
                    >
                      {limitPct}%
                    </span>
                  </div>
                )}
              </div>
              <span className="font-mono text-[11px] text-ink-soft w-10 text-right">
                {Math.round((entry.value / total) * 100)}%
              </span>
              <span className={`font-mono text-sm font-medium w-24 text-right ${overLimit ? 'text-debit' : 'text-ink'}`}>
                {formatMKD(entry.value)}
              </span>
              <svg className="w-3.5 h-3.5 text-rule-bold group-hover:text-ink transition-colors flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          );
        })}
        <div className="flex items-center px-2 pt-3 border-t-2 border-double border-ink">
          <span className="text-sm font-medium text-ink flex-1">Total debits</span>
          <span className="font-mono text-sm font-semibold text-ink">{formatMKD(total)}</span>
        </div>
      </div>
    </div>
  );
}
