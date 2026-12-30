import { BASE_CURRENCY, DENARS_PER_EURO, currencyOf } from '@/config/currencies';
import type { ForeignAmount } from '@/db/types';

/** An amount in another currency counted in denars, rounded to whole denars as everything is stored. */
export const toDenars = (amount: number, rate: number) => Math.round(amount * rate);

/** What's saved for an amount typed in `currency`: the denars, and the original when it wasn't denars. */
export function convert(amount: number, currency: string, rate: number): { amount: number; original?: ForeignAmount } {
  if (currency === BASE_CURRENCY) return { amount: Math.round(amount) };
  return { amount: toDenars(amount, rate), original: { amount, currency, rate } };
}

const twoDecimals = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "25,00 €", in the app's number style. */
export const formatForeign = (o: Pick<ForeignAmount, 'amount' | 'currency'>) => `${twoDecimals.format(o.amount)} ${currencyOf(o.currency).symbol}`;

/** "1 € = 61,50 ден". */
export const formatRate = (o: Pick<ForeignAmount, 'currency' | 'rate'>) =>
  `1 ${currencyOf(o.currency).symbol} = ${twoDecimals.format(o.rate)} ${currencyOf(BASE_CURRENCY).symbol}`;

/**
 * Denar rates from the European Central Bank's euro rates: the denar is held
 * to the euro, so a currency's denar rate is the denars per euro over its
 * euro rate. Currencies the response lacks are left out.
 */
export function denarRates(eurRates: Readonly<Record<string, number>>, codes: readonly string[]): Record<string, number> {
  const out: Record<string, number> = { [BASE_CURRENCY]: 1, EUR: DENARS_PER_EURO };
  for (const code of codes) {
    const perEuro = eurRates[code];
    if (code !== BASE_CURRENCY && code !== 'EUR' && perEuro > 0) out[code] = DENARS_PER_EURO / perEuro;
  }
  return out;
}

/**
 * The rates service's answer, checked: a date and a positive number per
 * currency. Anything else (an error page, a changed format) gives null, and
 * the built-in rates stay in use.
 */
export function parseRatesResponse(body: unknown): { date: string; rates: Record<string, number> } | null {
  if (!body || typeof body !== 'object') return null;
  const { date, rates } = body as { date?: unknown; rates?: unknown };
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !rates || typeof rates !== 'object') return null;
  const clean = Object.fromEntries(
    Object.entries(rates as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] > 0),
  );
  return Object.keys(clean).length ? { date, rates: clean } : null;
}
