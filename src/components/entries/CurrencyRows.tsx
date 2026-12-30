import { BASE_CURRENCY } from '@/config/currencies';
import { formatNumber, formatShortDate } from '@/utils/format';
import { FieldRow } from './FieldRow';

// Under an amount typed in another currency: what it comes to in denars, and
// the rate it's counted at, today's unless typed over.
export function CurrencyRows({ currency, denars, rate, typedRate, onRateChange, ratesDate }: {
  currency: string;
  /** The amount in denars; NaN until an amount is typed. */
  denars: number;
  rate: number;
  /** The rate as typed, or null to use today's. */
  typedRate: string | null;
  onRateChange: (rate: string | null) => void;
  /** The central bank's date for today's rates; null while they're approximate. */
  ratesDate: string | null;
}) {
  const source = typedRate !== null ? 'Your rate' : ratesDate ? `European Central Bank, ${formatShortDate(ratesDate)}` : 'Approximate, offline';
  return (
    <>
      <FieldRow label={`Amount in ${BASE_CURRENCY}`}>
        <span className="fig rounded-control bg-raised px-3 py-1.5 font-semibold text-fg">{isNaN(denars) ? '0' : formatNumber(Math.round(denars))}</span>
      </FieldRow>
      <FieldRow label="Exchange rate">
        <span className="flex items-center gap-2 text-sm text-fg-muted" title={source}>
          1 {currency} =
          <input
            type="number" inputMode="decimal" min="0" step="0.0001" aria-label={`Denars per ${currency}`}
            value={typedRate ?? String(Math.round(rate * 100) / 100)}
            onChange={(e) => onRateChange(e.target.value)}
            className="fig w-20 rounded-control bg-raised px-2 py-1.5 text-right font-semibold text-fg focus:outline-hidden focus:ring-2 focus:ring-accent"
          />
          {BASE_CURRENCY}
          {typedRate !== null && (
            <button type="button" onClick={() => onRateChange(null)} className="text-xs text-accent hover:underline">Today’s</button>
          )}
        </span>
      </FieldRow>
    </>
  );
}
