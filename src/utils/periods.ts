// Totals over a week, a month or a year, bar by bar, with the period before for
// comparison. Used by the category details panel.
import { sumAmounts, totalsBy } from './aggregate';
import { dateLocale, tx } from '@/i18n/t';
import { addDays, daysInMonth, formatMonthLabel, formatMonthShort, formatShortDate, prevMonth } from './format';

export type Period = 'week' | 'month' | 'year';

/** Labels in English, shown through t() (Segmented does). */
export const PERIODS: { value: Period; label: string }[] = [
  { value: 'week', label: tx('Week') },
  { value: 'month', label: tx('Month') },
  { value: 'year', label: tx('Year') },
];

const YEAR_MONTHS = 12;
const WEEK_DAYS = 7;

export interface PeriodBar {
  key: string; // the day ("YYYY-MM-DD") or month ("YYYY-MM")
  label: string;
  value: number;
  isCurrent: boolean; // today, or this month
}

export interface PeriodSummary {
  from: string; // first day, inclusive
  to: string; // last day, inclusive
  label: string; // "December 2026", "24 Dec – 30 Dec"
  bars: PeriodBar[];
  total: number;
  /** The same stretch just before; null when those months aren't loaded. */
  previous: number | null;
  previousLabel: string; // "last month", "the week before"; English, shown through t()
}

type Dated = { amount: number; date: string };

const monthOf = (iso: string) => iso.slice(0, 7);
const lastDay = (month: string) => `${month}-${String(daysInMonth(month)).padStart(2, '0')}`;
const sumBetween = (items: readonly Dated[], from: string, to: string) =>
  sumAmounts(items.filter((e) => e.date >= from && e.date <= to));

/** The day a period ends on: today in the current month, else the month's last day. */
export function anchorDay(month: string, today: string): string {
  if (monthOf(today) === month) return today;
  return month < monthOf(today) ? lastDay(month) : `${month}-01`;
}

/**
 * `items` are the amounts to count (already filtered to a category and to
 * spending); `loaded` the months whose expenses are in memory.
 */
export function summarisePeriod(items: readonly Dated[], period: Period, month: string, today: string, loaded: readonly string[]): PeriodSummary {
  const has = (m: string) => loaded.includes(m);
  const byDay = totalsBy(items, (e) => e.date);
  const dayBar = (date: string, label: string): PeriodBar => ({ key: date, label, value: byDay.get(date) ?? 0, isCurrent: date === today });

  if (period === 'week') {
    const to = anchorDay(month, today);
    const from = addDays(to, -(WEEK_DAYS - 1));
    const bars = Array.from({ length: WEEK_DAYS }, (_, i) => {
      const date = addDays(from, i);
      const [y, m, d] = date.split('-').map(Number);
      return dayBar(date, new Date(y, m - 1, d).toLocaleDateString(dateLocale(), { weekday: 'short' }));
    });
    const before = addDays(from, -WEEK_DAYS);
    return {
      from, to, bars,
      label: `${formatShortDate(from)} – ${formatShortDate(to)}`,
      total: sumBetween(items, from, to),
      previous: has(monthOf(before)) ? sumBetween(items, before, addDays(from, -1)) : null,
      previousLabel: tx('the week before'),
    };
  }

  if (period === 'month') {
    const from = `${month}-01`;
    const to = lastDay(month);
    const bars = Array.from({ length: daysInMonth(month) }, (_, i) => dayBar(`${month}-${String(i + 1).padStart(2, '0')}`, String(i + 1)));
    // In a month still running, compare with last month up to the same day.
    const prev = prevMonth(month);
    const running = monthOf(today) === month;
    const sameDay = Math.min(Number(today.slice(8, 10)), daysInMonth(prev));
    const prevTo = running ? `${prev}-${String(sameDay).padStart(2, '0')}` : lastDay(prev);
    return {
      from, to, bars,
      label: formatMonthLabel(month),
      total: sumBetween(items, from, to),
      previous: has(prev) ? sumBetween(items, `${prev}-01`, prevTo) : null,
      previousLabel: running ? tx('this point last month') : tx('last month'),
    };
  }

  const months: string[] = [month];
  while (months.length < YEAR_MONTHS) months.unshift(prevMonth(months[0]));
  const byMonth = totalsBy(items, (e) => monthOf(e.date));
  const currentMonth = monthOf(today);
  const yearBefore: string[] = [prevMonth(months[0])];
  while (yearBefore.length < YEAR_MONTHS) yearBefore.unshift(prevMonth(yearBefore[0]));
  return {
    from: `${months[0]}-01`,
    to: lastDay(month),
    label: `${formatMonthShort(months[0], true)} – ${formatMonthShort(month, true)}`,
    bars: months.map((m) => ({ key: m, label: formatMonthShort(m), value: byMonth.get(m) ?? 0, isCurrent: m === currentMonth })),
    total: sumAmounts(items.filter((e) => months.includes(monthOf(e.date)))),
    previous: yearBefore.every(has) ? sumAmounts(items.filter((e) => yearBefore.includes(monthOf(e.date)))) : null,
    previousLabel: tx('the year before'),
  };
}
