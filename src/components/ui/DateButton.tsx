import type { MouseEvent } from 'react';
import { formatDayHeading } from '@/utils/format';
import { Icon } from './Icon';
import { t } from '@/i18n/t';

/** Opens the browser's date picker; desktop browsers don't on a plain click. */
function openPicker(e: MouseEvent<HTMLInputElement>) {
  try {
    e.currentTarget.showPicker();
  } catch {
    // Older browsers open the picker themselves, or let the date be typed.
  }
}

// A date shown as "Today" / "Mon, 28 Dec" with a calendar icon. The real date
// input lies over it, so a tap opens the phone's wheel and a click opens the
// desktop picker.
export function DateButton({ id, value, min, max, onChange, label = t('Date') }: {
  id?: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (iso: string) => void;
  label?: string;
}) {
  return (
    <label className="relative inline-flex cursor-pointer items-center gap-2 rounded-control px-2 py-1 text-fg transition-colors hover:bg-raised focus-within:ring-2 focus-within:ring-accent">
      <Icon name="calendar" className="size-4 text-fg-muted" />
      <span aria-hidden>{formatDayHeading(value)}</span>
      <Icon name="chevronDown" className="size-4 text-fg-muted" />
      <input
        id={id} type="date" value={value} min={min} max={max} aria-label={label}
        onClick={openPicker} onChange={(e) => e.target.value && onChange(e.target.value)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  );
}
