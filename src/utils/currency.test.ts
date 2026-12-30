import { describe, expect, it } from 'vitest';
import { convert, denarRates, formatForeign, formatRate, parseRatesResponse, toDenars } from './currency';

describe('currencies', () => {
  it('stores denars as typed and other currencies in denars with the original kept', () => {
    expect(convert(1200, 'MKD', 1)).toEqual({ amount: 1200 });
    expect(convert(25.5, 'EUR', 61.5)).toEqual({ amount: 1568, original: { amount: 25.5, currency: 'EUR', rate: 61.5 } });
    expect(toDenars(10, 57.84)).toBe(578);
  });

  it('turns the central bank’s euro rates into denar rates through the euro peg', () => {
    const rates = denarRates({ USD: 1.06, AUD: 1.62, CHF: 0.94 }, ['MKD', 'EUR', 'USD', 'AUD', 'CHF', 'GBP']);
    expect(rates.MKD).toBe(1);
    expect(rates.EUR).toBe(61.5);
    expect(rates.USD).toBeCloseTo(58.02, 2);
    expect(rates.CHF).toBeCloseTo(65.43, 2);
    expect(rates).not.toHaveProperty('GBP'); // not in the response
  });

  it('formats in the app’s number style', () => {
    expect(formatForeign({ amount: 1234.5, currency: 'EUR' })).toBe('1.234,50 €');
    expect(formatRate({ currency: 'USD', rate: 58.07 })).toBe('1 US$ = 58,07 ден');
  });
});

describe('the rates service’s answer', () => {
  it('keeps a well-formed answer and drops anything that isn’t a positive number', () => {
    expect(parseRatesResponse({ amount: 1, base: 'EUR', date: '2026-12-30', rates: { USD: 1.0597, AUD: '1.6', CHF: -1, JPY: NaN } }))
      .toEqual({ date: '2026-12-30', rates: { USD: 1.0597 } });
  });
  it('refuses an answer it can’t trust', () => {
    expect(parseRatesResponse('<html>error</html>')).toBeNull();
    expect(parseRatesResponse({ date: 'yesterday', rates: { USD: 1 } })).toBeNull();
    expect(parseRatesResponse({ date: '2026-12-30', rates: {} })).toBeNull();
    expect(parseRatesResponse(null)).toBeNull();
  });
});
