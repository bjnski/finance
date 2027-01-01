import { Icon } from '@/components/ui/Icon';

// A choice shown as a row's value with a chevron, picked from the browser's
// own list (a native select under it), so it works with touch, mouse and keys.
export function RowSelect<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const shown = options.find((o) => o.value === value)?.label ?? '';
  return (
    <label className="relative inline-flex min-w-0 cursor-pointer items-center gap-2 rounded-control px-2 py-1 text-fg transition-colors hover:bg-raised focus-within:ring-2 focus-within:ring-accent">
      <span className="truncate">{shown}</span>
      <Icon name="chevronDown" className="size-4 shrink-0 text-fg-muted" />
      <select
        aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
