import { useMemo, useState } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { inflowsOf, weeklyFlow, type WeekFlow } from '@/utils/cashflow';
import { daysInMonth, formatShortDate, todayISO } from '@/utils/format';

/** A week's numbers on the axis: "8–14". */
export const weekTick = (start: string) => {
  const from = Number(start.slice(8, 10));
  return `${from}–${Math.min(from + 6, daysInMonth(start.slice(0, 7)))}`;
};

/** A week in words: "8 Dec – 14 Dec". */
export const weekTitle = (start: string) => {
  const from = Number(start.slice(8, 10));
  const to = Math.min(from + 6, daysInMonth(start.slice(0, 7)));
  return `${formatShortDate(start)} – ${formatShortDate(`${start.slice(0, 8)}${String(to).padStart(2, '0')}`)}`;
};

// The month's cash flow week by week, and which week is picked: the figures
// above the chart follow the pick, and fall back to the whole month.
export function useCashFlow(month: string) {
  const { budgets, forMonth, incomeCategoryOf } = useHouseholdData();
  const [picked, setPicked] = useState<string | null>(null);
  const data = useMemo(
    () => weeklyFlow(month, inflowsOf(budgets[month], month, incomeCategoryOf), forMonth(month).spending),
    [month, budgets, forMonth, incomeCategoryOf],
  );
  // A pick from another month no longer applies.
  const selected = picked && data.some((d) => d.month === picked) ? picked : null;
  const week = data.find((d) => d.month === selected);
  const shown: Pick<WeekFlow, 'in' | 'out'> = week ?? data.reduce((s, d) => ({ in: s.in + d.in, out: s.out + d.out }), { in: 0, out: 0 });
  // This week, drawn in bold on the axis.
  const today = todayISO();
  const current = data.find((d) => today >= d.month && today.slice(0, 7) === month && Number(today.slice(8, 10)) <= d.to)?.month ?? '';
  return { data, selected, shown, current, select: setPicked };
}
