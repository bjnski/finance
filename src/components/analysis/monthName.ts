import { dateLocale } from '@/i18n/t';

/** A month's name alone, as it reads inside a sentence: "December", "декември". */
export function monthName(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return new Date(year, m - 1, 1).toLocaleDateString(dateLocale(), { month: 'long' });
}
