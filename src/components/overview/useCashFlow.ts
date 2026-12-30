import { useMemo, useState } from 'react';
import { useHouseholdData } from '@/context/householdDataContext';
import { sumAmounts } from '@/utils/aggregate';
import { totalIncome } from '@/utils/budget';
import { monthlyFlow } from '@/utils/cashflow';

/** How many months the cash flow chart shows. */
export const FLOW_MONTHS = 6;

// The cash flow chart's months, and which one is picked: the figures above
// the chart follow the pick, and fall back to the month on screen.
export function useCashFlow(month: string) {
  const { budgets, forMonth } = useHouseholdData();
  const [picked, setPicked] = useState<string | null>(null);
  const data = useMemo(
    () => monthlyFlow(month, FLOW_MONTHS, (m) => (budgets[m] ? totalIncome(budgets[m]) : 0), (m) => sumAmounts(forMonth(m).spending)),
    [month, budgets, forMonth],
  );
  // A pick from before the month changed no longer applies.
  const selected = picked && data.some((d) => d.month === picked) && picked !== month ? picked : null;
  const shown = data.find((d) => d.month === (selected ?? month)) ?? { month, in: 0, out: 0 };
  return { data, selected, shown, select: setPicked };
}
