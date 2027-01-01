import { spendableOf, totalIncome } from '@/utils/budget';
import { useState, type ReactNode } from 'react';
import type { Budget, Expense } from '@/db/types';
import { CURRENCY, formatMKD, formatMonthLabel, formatNumber as n, formatShortDate, todayISO } from '@/utils/format';
import { sumAmounts, totalsBy } from '@/utils/aggregate';
import { DAY_TONE_TEXT, dailyAllowance, dayTone, monthProgress } from '@/utils/analysis';
import { Panel } from '@/components/ui/Panel';
import { t } from '@/i18n/t';

const MONTH_NAME = (month: string) => formatMonthLabel(month).split(' ')[0];

/** A translated sentence with its figure in bold where {bold} stands. */
function withBold(text: string, bold: string): ReactNode {
  const [before, after] = text.split('{bold}');
  return <>{before}<b>{bold}</b>{after}</>;
}

// The hero card of the Overview: what can still be spent today, and the month
// drawn as one bar per day.
export function AllowanceNote({ month, budget, spending, onOpen }: { month: string; budget: Budget; spending: Expense[]; onOpen: () => void }) {
  const progress = monthProgress(month);
  const spendable = spendableOf(budget);
  const spent = sumAmounts(spending);
  const remaining = spendable - spent;
  const spentToday = sumAmounts(spending.filter((e) => e.date === todayISO()));
  const allowance = dailyAllowance(remaining, progress, spentToday);
  const name = MONTH_NAME(month);

  let label: string;
  let figure: number;
  let line: ReactNode;
  let over = remaining < 0;
  // Red when over, orange when close to today's share, green well under it.
  let tone = over ? 'text-danger' : 'text-fg';
  if (progress.isFuture) {
    label = t('To spend in {month}', { month: name });
    figure = spendable;
    line = withBold(t('Nothing spent yet. That’s about {bold} a day.'), `${n(spendable / progress.days)} ден`);
    over = false;
  } else if (progress.isCurrent && !over && allowance && allowance.leftToday < 0) {
    // Today's share is spent: how far over, and what that leaves each day after.
    tone = 'text-danger';
    label = t('Over today’s share by');
    figure = -allowance.leftToday;
    line = allowance.fromTomorrow === null
      ? withBold(t('You spent {bold} today, more than today’s {share}. It’s the last day of {month}.', { share: n(allowance.perDay), month: name }), `${n(spentToday)} ден`)
      : withBold(t('You spent {spent} today, more than today’s {share}. From tomorrow you can spend {bold} a day.', { share: n(allowance.perDay), spent: n(spentToday) }), `${n(allowance.fromTomorrow)} ден`);
  } else if (progress.isCurrent && !over && allowance) {
    label = t('You can spend today');
    figure = allowance.leftToday;
    tone = DAY_TONE_TEXT[dayTone(spentToday, allowance.perDay)];
    const rest = allowance.daysLeft === 1
      ? withBold(t('{bold} left for today, the last day of {month}, of {spendable} to spend.', { month: name, spendable: n(spendable) }), `${n(remaining)} ден`)
      : withBold(t('{bold} left for the last {n} days of {month}, of {spendable} to spend.', { n: allowance.daysLeft, month: name, spendable: n(spendable) }), `${n(remaining)} ден`);
    line = spentToday > 0
      ? <>{rest} {t('You’ve spent {spent} of today’s {share}.', { spent: n(spentToday), share: n(allowance.perDay) })}</>
      : rest;
  } else if (over) {
    label = progress.isCurrent ? t('Over budget by') : t('Overspent in {month}', { month: name });
    figure = -remaining;
    line = withBold(t('Spent {bold} of {spendable}. The extra comes out of the {goal} savings goal.', { spendable: n(spendable), goal: n(budget.savingsGoal) }), `${n(spent)} ден`);
  } else {
    label = t('Left over in {month}', { month: name });
    figure = remaining;
    line = withBold(t('Spent {bold} of {spendable}, so {saved} of the income was saved.', { spendable: n(spendable), saved: n(totalIncome(budget) - spent) }), `${n(spent)} ден`);
  }

  return (
    <Panel title={label} onOpen={onOpen} openLabel={t('{label}: open Budgets', { label })}>
      <p className={`fig -mt-1 text-4xl sm:text-display leading-none font-bold tracking-[-0.03em] ${tone}`}>
        {n(figure)}<span className="ml-1.5 text-base font-semibold tracking-normal text-fg-muted">{CURRENCY}</span>
      </p>
      <p className="money mt-3 max-w-[40ch] text-fg-muted [&_b]:font-semibold [&_b]:text-fg">{line}</p>
      <MonthStrip month={month} spending={spending} spendable={spendable} ahead={allowance?.fromTomorrow ?? undefined} />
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
  const pickedDate = picked ? formatShortDate(`${month}-${String(picked).padStart(2, '0')}`) : '';
  const caption = picked
    ? picked > elapsed
      ? ahead
        ? t('{date}: still to come, about {amount} to spend', { date: pickedDate, amount: formatMKD(ahead) })
        : t('{date}: still to come', { date: pickedDate })
      : pickedValue
        ? t('{date}: {amount} spent', { date: pickedDate, amount: formatMKD(pickedValue) })
        : t('{date}: nothing spent', { date: pickedDate })
    : t('Dashed line: an even {amount} a day', { amount: formatMKD(even) });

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
              aria-label={future ? t('{date}: still to come', { date: `${day} ${MONTH_NAME(month)}` }) : `${day} ${MONTH_NAME(month)}: ${formatMKD(v)}`}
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
          <span className="absolute" style={{ left: `calc(${((today - 0.5) / progress.days) * 100}% - 0.875rem)` }}>{t('Today')}</span>
        )}
        <span>{progress.days}</span>
      </div>
      <p className="money mt-1 text-xs text-fg-muted" aria-live="polite">{caption}</p>
    </div>
  );
}
