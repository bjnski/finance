// The currencies an entry can be paid in. Everything is stored in the base
// currency, the denar, so totals, budgets and limits add up; an entry paid
// in another currency also keeps what was paid and at what rate.

export interface Currency {
  code: string; // ISO 4217
  name: string;
  symbol: string;
  /** Decimal places a typed amount may have. */
  decimals: number;
}

export const BASE_CURRENCY = 'MKD';

export const CURRENCIES: readonly Currency[] = [
  { code: 'MKD', name: 'Macedonian denar', symbol: 'ден', decimals: 0 },
  { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2 },
  { code: 'USD', name: 'US dollar', symbol: 'US$', decimals: 2 },
  { code: 'AUD', name: 'Australian dollar', symbol: 'A$', decimals: 2 },
  { code: 'CHF', name: 'Swiss franc', symbol: 'CHF', decimals: 2 },
];

/**
 * Denars per euro. The National Bank of North Macedonia holds the denar at
 * this rate to the euro, so it's used as the euro's rate and to turn the
 * European Central Bank's euro rates into denar rates.
 */
export const DENARS_PER_EURO = 61.5;

/** Denars per unit, used until today's rates arrive (and when offline). Approximate. */
export const FALLBACK_RATES: Readonly<Record<string, number>> = {
  MKD: 1,
  EUR: DENARS_PER_EURO,
  USD: 58,
  AUD: 38,
  CHF: 66,
};

/** The European Central Bank's daily euro rates, through Frankfurter (free, no key, no personal data sent). */
export const RATES_URL = 'https://api.frankfurter.dev/v1/latest';

/** How long fetched rates are used before asking again. */
export const RATES_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export const currencyOf = (code: string): Currency => CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
