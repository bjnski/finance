import { dateLocale, getLanguage, t, tx } from '@/i18n/t';

// Shown wherever an expense's category no longer exists (shown through t()).
export const UNCATEGORISED = tx('Uncategorised');

/** A date written in the app's language, without Macedonian's trailing " г." (year). */
function localDate(date: Date, options: Intl.DateTimeFormatOptions): string {
  return date.toLocaleDateString(dateLocale(), options).replace(/\s+г\.$/, '');
}
const capitalised = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

// Amounts are whole denars with a dot between thousands: 12.500.
const NUMBER_LOCALE = 'de-DE';
export const CURRENCY = 'ден';

/** A whole amount without the currency, e.g. "12.500". */
export function formatNumber(amount: number): string {
  return Math.round(amount).toLocaleString(NUMBER_LOCALE);
}

/** An amount with the currency, e.g. "12.500 ден". */
export function formatMKD(amount: number): string {
  return `${formatNumber(amount)} ${CURRENCY}`;
}

// A date as "YYYY-MM-DD" in the device's own time zone. (toISOString() is UTC,
// which in Skopje is still yesterday for the first hour or two after midnight.)
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

// "2026-12-23" → "23.12.2026", the way the bank prints dates.
export function formatDotDate(iso: string): string {
  return iso.split('-').reverse().join('.');
}

export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** "December 2026", "Декември 2026". */
/** A card's month: "This month" for the current one, else its name ("November 2026"). */
export function formatMonthHeading(month: string): string {
  return isCurrentMonth(month) ? t('This month') : formatMonthLabel(month);
}

export function formatMonthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(year, m - 1, 1);
  if (getLanguage() === 'en') return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return capitalised(localDate(date, { month: 'long', year: 'numeric' }));
}

// Compact month label for charts / dense lists, e.g. "Jul" or "Jul 25" ("јул", "јул 25").
export function formatMonthShort(month: string, withYear = false): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(year, m - 1, 1);
  if (getLanguage() === 'en') return date.toLocaleDateString('en-US', { month: 'short', ...(withYear ? { year: '2-digit' } : {}) });
  const name = localDate(date, { month: 'short' }).replace(/\.$/, '');
  return withYear ? `${name} ${String(year).slice(-2)}` : name;
}

// The last `count` months up to and including `upTo` (default current month),
// ordered oldest → newest. Handy for range queries and trend charts.
export function recentMonths(count: number, upTo: string = currentMonth()): string[] {
  const months: string[] = [];
  let m = upTo;
  for (let i = 0; i < count; i++) {
    months.unshift(m);
    m = prevMonth(m);
  }
  return months;
}

export function prevMonth(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const d = new Date(year, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function nextMonth(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const d = new Date(year, m, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function isCurrentMonth(month: string): boolean {
  return month === currentMonth();
}

// Number of calendar days in a "YYYY-MM" month.
export function daysInMonth(month: string): number {
  const [year, m] = month.split('-').map(Number);
  return new Date(year, m, 0).getDate();
}

// Today's day-of-month (1–31). Used to project month-end spending pace.
export function currentDayOfMonth(): number {
  return new Date().getDate();
}

// First and last calendar day of a "YYYY-MM" month, for date input min/max.
export function monthDateBounds(month: string): { min: string; max: string } {
  const [year, m] = month.split('-').map(Number);
  const lastDay = new Date(year, m, 0).getDate();
  return { min: `${month}-01`, max: `${month}-${String(lastDay).padStart(2, '0')}` };
}

export function defaultDateForMonth(month: string): string {
  const today = todayISO();
  if (today.startsWith(month)) return today;
  // For past/future months, default to first day
  return `${month}-01`;
}

export function formatShortDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return localDate(new Date(year, month - 1, day), { day: 'numeric', month: 'short' });
}

// Human-friendly "added X ago" label for the history feed.
export function formatRelativeTime(date: Date): string {
  const secs = Math.floor((Date.now() - date.getTime()) / 1000);
  if (secs < 45) return t('just now');
  const mins = Math.floor(secs / 60);
  if (mins < 60) return t('{n} min ago', { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t('{n} h ago', { n: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return t('{n} d ago', { n: days });
  return localDate(date, { day: 'numeric', month: 'short' });
}

/** An ISO date `days` days later (or earlier, when negative). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return toISODate(new Date(y, m - 1, d + days));
}

/** "Wednesday, 30 December 2026". */
export function formatLongDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return localDate(new Date(y, m - 1, d), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** A heading for a day's entries: "Today", "Yesterday" or "Thu, 24 Dec". */
export function formatDayHeading(iso: string, today: string = todayISO()): string {
  if (iso === today) return t('Today');
  if (iso === addDays(today, -1)) return t('Yesterday');
  const [y, m, d] = iso.split('-').map(Number);
  return capitalised(localDate(new Date(y, m - 1, d), { weekday: 'short', day: 'numeric', month: 'short' }));
}

/** The first word of a display name: "Ana Petrova" → "Ana". */
export const firstName = (fullName: string | undefined) => fullName?.split(' ')[0];

/**
 * A typed number, with a decimal comma or point: "12,5", "12.5", "1.234,56",
 * "1,234.56", "1 234", "12.500". With both marks, the last one is the decimal;
 * one of a kind repeated ("1.234.567") groups thousands. A single point with
 * three digits after it groups thousands too, as the app writes amounts
 * ("12.500" ден); any other single mark is the decimal.
 * Null when it isn't a non-negative number.
 */
export function parseDecimal(value: string): number | null {
  let s = value.trim().replace(/[\s\u00a0']/g, '');
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  const marks = s.match(/[.,]/g) ?? [];
  const [mark] = marks;
  const thousandsOnly = mark && marks.every((m) => m === mark) && (marks.length > 1 || (mark === '.' && /^\d+\.\d{3}$/.test(s)));
  if (thousandsOnly) s = s.split(mark).join('');
  else if (last >= 0) s = s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1);
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** A typed amount as whole denars, or null when it isn't a non-negative number. */
export function parseDenars(value: string): number | null {
  const n = parseDecimal(value);
  return n === null ? null : Math.round(n);
}

/** "YYYY-MM" for a year and a zero-based month index. */
export const monthKey = (year: number, monthIndex: number): string => `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

/** 1 → "1st", 22 → "22nd", 13 → "13th"; in Macedonian "1-ви", "22-ри", "13-ти". */
export function ordinal(n: number): string {
  const tens = n % 100;
  if (getLanguage() === 'mk') {
    const teen = tens >= 11 && tens <= 19;
    const last = n % 10;
    const end = teen ? 'ти' : last === 1 ? 'ви' : last === 2 ? 'ри' : last === 7 || last === 8 ? 'ми' : 'ти';
    return `${n}-${end}`;
  }
  const end = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${end}`;
}

/** A number as it goes back into a text field: at most two decimals, with a decimal comma. */
export function decimalText(value: number): string {
  return String(Math.round(value * 100) / 100).replace('.', ',');
}
