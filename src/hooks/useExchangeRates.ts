import { useEffect, useState } from 'react';
import { CURRENCIES, FALLBACK_RATES, RATES_MAX_AGE_MS, RATES_URL } from '@/config/currencies';
import { denarRates, parseRatesResponse } from '@/utils/currency';

const STORE_KEY = 'exchangeRates.v1';

interface Stored {
  fetchedAt: number;
  date: string; // the central bank's date for the rates
  rates: Record<string, number>; // denars per unit
}

export interface ExchangeRates {
  /** Denars per unit of each currency. */
  rates: Readonly<Record<string, number>>;
  /** The central bank's date for them; null while on the built-in approximations. */
  date: string | null;
}

function readStored(): Stored | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

const foreignCodes = CURRENCIES.map((c) => c.code).filter((c) => c !== 'MKD' && c !== 'EUR');

/**
 * Today's denar rates: kept on the device and asked for again after
 * RATES_MAX_AGE_MS. Offline, or until the first answer, the built-in
 * approximations stand in.
 */
export function useExchangeRates(): ExchangeRates {
  const [stored, setStored] = useState<Stored | null>(readStored);

  useEffect(() => {
    if (stored && Date.now() - stored.fetchedAt < RATES_MAX_AGE_MS) return;
    const ask = new AbortController();
    fetch(`${RATES_URL}?base=EUR&symbols=${foreignCodes.join(',')}`, { signal: ask.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Rates: HTTP ${r.status}`))))
      .then((raw: unknown) => {
        const body = parseRatesResponse(raw);
        if (!body) throw new Error('Rates: unexpected answer');
        const next: Stored = { fetchedAt: Date.now(), date: body.date, rates: denarRates(body.rates, foreignCodes) };
        try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* private mode: just don't keep them */ }
        setStored(next);
      })
      .catch((err) => { if (!ask.signal.aborted) console.warn('Exchange rates unavailable; using approximations', err); });
    return () => ask.abort();
  }, [stored]);

  return { rates: { ...FALLBACK_RATES, ...stored?.rates }, date: stored?.date ?? null };
}
