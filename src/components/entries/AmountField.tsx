import { useState } from 'react';
import { amountInputClass } from '@/components/ui/field';
import { CURRENCY, parseDenars } from '@/utils/format';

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
      <span className="sr-only">Amount in denars</span>
      {sign && <span aria-hidden className={`text-display font-semibold leading-none ${className}`}>{sign}</span>}
      <input
        type="text" inputMode="decimal" autoComplete="off" value={text}
        onChange={(e) => setText(e.target.value)} onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setText(String(amount)); }}
        className={`${amountInputClass} min-w-0 flex-1`}
      />
      <span className="text-lg text-fg-muted">{CURRENCY}</span>
    </label>
  );
}
