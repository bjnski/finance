import { t } from '@/i18n/t';
// A row of mutually exclusive options, e.g. "Amount | % of budget". Option
// labels are English, marked with tx(), and shown through t().
export function Segmented<T extends string>({ options, value, onChange, label, className = '' }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string; // what the choice is about, for screen readers
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex rounded-control bg-raised p-1 ${className}`}>
      {options.map((o) => (
        <button
          key={o.value} type="button" role="radio" aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-8 flex-1 rounded-lg px-3 text-sm font-medium transition-colors ${
            value === o.value ? 'bg-line-strong text-fg' : 'text-fg-muted hover:text-fg'
          }`}
        >
          {t(o.label)}
        </button>
      ))}
    </div>
  );
}
