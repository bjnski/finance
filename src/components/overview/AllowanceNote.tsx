import { spendableOf, totalIncome } from '@/utils/budget';
import { useState } from 'react';
import type { Budget, Expense } from '@/db/types';
import { CURRENCY, formatMKD, formatMonthLabel, formatNumber as n, formatShortDate } from '@/utils/format';
import { sumAmounts, totalsBy } from '@/utils/aggregate';
import { dailyAllowance, monthProgress } from '@/utils/analysis';
import { Panel } from '@/components/ui/Panel';

const MONTH_NAME = (month: string) => formatMonthLabel(month).split(' ')[0];

// The hero card of the Overview: what can still be spent today, and the month
// drawn as one bar per day.
export function AllowanceNote({ month, budget, spending, onOpen }: { month: string; budget: Budget; spending: Expense[]; onOpen: () => void }) {
  const progress = monthProgress(month);
  const spendable = spendableOf(budget);
  const spent = sumAmounts(spending);
  const remaining = spendable - spent;
  const allowance = dailyAllowance(remaining, progress);
  const name = MONTH_NAME(month);

  let label: string;
  let figure: number;
  let line: React.ReactNode;
  let over = remaining < 0;
  if (progress.isFuture) {
    label = `To spend in ${name}`;
    figure = spendable;
    line = <>Nothing spent yet. That’s about <b>{n(spendable / progress.days)} ден</b> a day.</>;
    over = false;
  } else if (progress.isCurrent && !over && allowance) {
    label = 'You can spend today';
    figure = allowance.perDay;
    line = allowance.daysLeft === 1
      ? <><b>{n(remaining)} ден</b> left for today, the last day of {name}, of {n(spendable)} to spend.</>
      : <><b>{n(remaining)} ден</b> left for the last {allowance.daysLeft} days of {name}, of {n(spendable)} to spend.</>;
  } else if (over) {
    label = progress.isCurrent ? 'Over budget by' : `Overspent in ${name}`;
    figure = -remaining;
    line = <>Spent <b>{n(spent)} ден</b> of {n(spendable)}. The extra comes out of the {n(budget.savingsGoal)} savings goal.</>;
  } else {
    label = `Left over in ${name}`;
    figure = remaining;
    line = <>Spent <b>{n(spent)} ден</b> of {n(spendable)}, so {n(totalIncome(budget) - spent)} of the income was saved.</>;
  }

  return (
    <Panel title={label} onOpen={onOpen} openLabel={`${label}: open Budgets`}>
      <p className={`fig -mt-1 text-4xl sm:text-display leading-none font-bold tracking-[-0.03em] ${over ? 'text-danger' : 'text-fg'}`}>
        {n(figure)}<span className="ml-1.5 text-base font-semibold tracking-normal text-fg-muted">{CURRENCY}</span>
      </p>
      <p className="money mt-3 max-w-[40ch] text-fg-muted [&_b]:font-semibold [&_b]:text-fg">{line}</p>
      <MonthStrip month={month} spending={spending} spendable={spendable} ahead={allowance?.perDay} />
    </Panel>
  );
}

function MonthStrip({ month, spending, spendable, ahead }: {
  month: string;
  spending: Expense[];
  spendable: number;
  ahead?: number; // allowance per remaining day, current month only
}) {
  const progress = monthProgress(month);
  const [picked, setPicked] = useState<number | null>(null);
  const byDay = totalsBy(spending, (e) => Number(e.date.slice(8, 10)));
  const even = spendable / progress.days;
  const today = progress.isCurrent ? progress.day : null;
  const elapsed = progress.isFuture ? 0 : progress.day;

  const values = Array.from({ length: progress.days }, (_, i) => byDay.get(i + 1) ?? 0);
  const max = Math.max(...values, even * 1.5, ahead ?? 0, 1);
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;

  const pickedValue = picked ? values[picked - 1] : null;
  const caption = picked
    ? picked > elapsed
      ? `${formatShortDate(`${month}-${String(picked).padStart(2, '0')}`)}: still to come${ahead ? `, about ${formatMKD(ahead)} to spend` : ''}`
      : `${formatShortDate(`${month}-${String(picked).padStart(2, '0')}`)}: ${pickedValue ? `${formatMKD(pickedValue)} spent` : 'nothing spent'}`
    : `Dashed line: an even ${formatMKD(even)} a day`;

  return (
    <div className="mt-4">
      <div className="relative grid h-24 items-end gap-0.75" style={{ gridTemplateColumns: `repeat(${progress.days}, minmax(0, 1fr))` }}>
        {values.map((v, i) => {
          const day = i + 1;
          const future = day > elapsed;
          const isToday = day === today;
          const height = future ? (ahead ? pct(ahead) : '6%') : v > 0 ? pct(v) : '0.1875rem';
          const color = isToday ? 'bg-highlight' : future ? 'border border-b-0 border-line-strong' : v > even ? 'bg-danger' : 'bg-accent-strong';
          return (
            <button
              key={day}
              type="button"
              onClick={() => setPicked(picked === day ? null : day)}
              aria-label={`${day} ${MONTH_NAME(month)}: ${future ? 'still to come' : formatMKD(v)}`}
              aria-pressed={picked === day}
              className="relative h-full focus-visible:outline-offset-0"
            >
              <span className={`absolute inset-x-0 bottom-0 rounded-t-full ${color} ${picked === day ? 'ring-1 ring-fg' : ''}`} style={{ height }} />
            </button>
          );
        })}
        <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-fg-muted/60" style={{ bottom: pct(even) }} />
      </div>
      <div className="relative mt-1.5 flex justify-between text-2xs text-fg-muted">
        <span>1 {MONTH_NAME(month).slice(0, 3)}</span>
        {today && today > 4 && today < progress.days - 3 && (
          <span className="absolute" style={{ left: `calc(${((today - 0.5) / progress.days) * 100}% - 0.875rem)` }}>Today</span>
        )}
        <span>{progress.days}</span>
      </div>
      <p className="money mt-1 text-xs text-fg-muted" aria-live="polite">{caption}</p>
    </div>
  );
}
