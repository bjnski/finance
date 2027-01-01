import { useState, type KeyboardEvent } from 'react';
import { amountInputClass } from '@/components/ui/field';
import { BASE_CURRENCY, currencyOf } from '@/config/currencies';
import type { ForeignAmount } from '@/db/types';
import { convert, toDenars } from '@/utils/currency';
import { CURRENCY, decimalText, formatNumber, parseDecimal, parseDenars } from '@/utils/format';
import { FieldRow } from './FieldRow';
import { t } from '@/i18n/t';

// A transaction's amount, large, saved when the field is left or Enter is
// pressed; Escape puts it back. The sign says which way the money went.
export function AmountField({ amount, sign, onSave, onInvalid, className = 'text-fg' }: {
  amount: number;
  sign: '−' | '+' | '';
  onSave: (amount: number) => void;
  /** Told when what's typed isn't an amount above zero; the field goes back. */
  onInvalid: () => void;
  /** The sign's colour. */
  className?: string;
}) {
  const [text, setText] = useState(String(amount));
  function save() {
    const v = parseDenars(text);
    if (v === null || v <= 0) { setText(String(amount)); onInvalid(); return; }
    if (v !== amount) onSave(v);
  }
  return (
    <label className="flex items-center gap-2 py-4">
      <span className="sr-only">{t('Amount in denars')}</span>
      {sign && <span aria-hidden className={`text-display font-semibold leading-none ${className}`}>{sign}</span>}
      <input
        type="text" inputMode="decimal" autoComplete="off" value={text}
        onChange={(e) => setText(e.target.value)} onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.preventDefault(); setText(String(amount)); } }}
        className={`${amountInputClass} min-w-0 flex-1`}
      />
      <span className="text-lg text-fg-muted">{CURRENCY}</span>
    </label>
  );
}

// An amount that was paid in another currency, edited in that currency: the
// amount and the rate it's counted at, with the denars they come to. Saved
// when either field is left or Enter is pressed; Escape puts it back.
export function ForeignAmountField({ original, sign, onSave, onInvalid, className = 'text-fg' }: {
  original: ForeignAmount;
  sign: '−' | '+' | '';
  /** The new amount in denars, and what it was in the other currency. */
  onSave: (amount: number, original: ForeignAmount) => void;
  /** Told when the amount or rate isn't above zero; both go back. */
  onInvalid: () => void;
  className?: string;
}) {
  const [text, setText] = useState(decimalText(original.amount));
  const [rateText, setRateText] = useState(decimalText(original.rate));
  const typed = parseDecimal(text);
  const typedRate = parseDecimal(rateText);
  const { symbol } = currencyOf(original.currency);
  const reset = () => { setText(decimalText(original.amount)); setRateText(decimalText(original.rate)); };
  function save() {
    if (typed === null || typed <= 0 || typedRate === null || typedRate <= 0) { reset(); onInvalid(); return; }
    // The fields show two decimals: what's left as shown keeps its exact saved value.
    const amount = text === decimalText(original.amount) ? original.amount : typed;
    const rate = rateText === decimalText(original.rate) ? original.rate : typedRate;
    if (amount === original.amount && rate === original.rate) return;
    const next = convert(amount, original.currency, rate);
    if (next.original) onSave(next.amount, next.original);
  }
  const keys = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.preventDefault(); reset(); } };
  const shownRate = rateText === decimalText(original.rate) ? original.rate : typedRate;
  const shownAmount = text === decimalText(original.amount) ? original.amount : typed;
  const denars = shownAmount !== null && shownRate !== null ? toDenars(shownAmount, shownRate) : null;
  return (
    <>
      <label className="flex items-center gap-2 py-4">
        <span className="sr-only">{t('Amount in {currency}', { currency: original.currency })}</span>
        {sign && <span aria-hidden className={`text-display font-semibold leading-none ${className}`}>{sign}</span>}
        <input
          type="text" inputMode="decimal" autoComplete="off" value={text}
          onChange={(e) => setText(e.target.value)} onBlur={save} onKeyDown={keys}
          className={`${amountInputClass} min-w-0 flex-1`}
        />
        <span className="text-lg text-fg-muted">{symbol}</span>
      </label>
      <FieldRow label={t('Amount in {currency}', { currency: BASE_CURRENCY })}>
        <span className="fig rounded-control bg-raised px-3 py-1.5 font-semibold text-fg">{denars === null ? '–' : formatNumber(denars)}</span>
      </FieldRow>
      <FieldRow label={t('Exchange rate')}>
        <span className="flex items-center gap-2 text-sm text-fg-muted">
          1 {symbol} =
          <input
            type="text" inputMode="decimal" autoComplete="off" aria-label={t('Denars per {currency}', { currency: original.currency })}
            value={rateText} onChange={(e) => setRateText(e.target.value)} onBlur={save} onKeyDown={keys}
            className="fig w-20 rounded-control bg-raised px-2 py-1.5 text-right font-semibold text-fg focus:outline-hidden focus:ring-2 focus:ring-accent"
          />
          {CURRENCY}
        </span>
      </FieldRow>
    </>
  );
}
