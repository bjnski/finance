import { useId } from 'react';
import { CURRENCY } from '@/utils/format';
import { inputClass, labelClass } from './field';

// A whole-denar amount with the currency inside the box. `inline` puts the
// label beside the box instead of above it.
export function MoneyField({ label, value, onChange, inline = false, autoFocus, className = '' }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  inline?: boolean;
  autoFocus?: boolean;
  className?: string;
}) {
  const id = useId();
  const box = (
    <div className={`relative ${inline ? 'w-44' : ''}`}>
      <input
        id={id} type="text" inputMode="decimal" autoComplete="off" value={value} placeholder="0" autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)} className={`fig pr-12 text-right ${inputClass}`}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-fg-muted">{CURRENCY}</span>
    </div>
  );
  return inline ? (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <label htmlFor={id} className="text-fg">{label}</label>
      {box}
    </div>
  ) : (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>{label}</label>
      {box}
    </div>
  );
}

