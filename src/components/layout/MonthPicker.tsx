import { useState } from 'react';
import { currentMonth, formatMonthLabel, formatMonthShort, monthKey } from '@/utils/format';
import { Icon } from '@/components/ui/Icon';
import { t } from '@/i18n/t';

const MONTH_INDEXES = Array.from({ length: 12 }, (_, i) => i);

// A year of months to jump to, with the year stepping either side. Months
// with a budget get a dot; this month is outlined.
export function MonthPicker({ month, marked, onPick }: {
  month: string;
  /** Months that have a budget set. */
  marked: ReadonlySet<string>;
  onPick: (month: string) => void;
}) {
  const [year, setYear] = useState(() => Number(month.slice(0, 4)));
  const today = currentMonth();
  const step = 'inline-flex size-8 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-line-strong hover:text-fg';

  return (
    <div role="dialog" aria-label={t('Pick a month')} className="w-72 rounded-card border border-line-strong bg-raised p-3 shadow-pop">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => setYear((y) => y - 1)} aria-label={t('Previous year')} className={step}>
          <Icon name="chevronLeft" className="size-4" />
        </button>
        <span className="fig text-sm font-semibold text-fg" aria-live="polite">{year}</span>
        <button type="button" onClick={() => setYear((y) => y + 1)} aria-label={t('Next year')} className={step}>
          <Icon name="chevronRight" className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {MONTH_INDEXES.map((i) => {
          const key = monthKey(year, i);
          const selected = key === month;
          return (
            <button
              key={key} type="button" onClick={() => onPick(key)} aria-pressed={selected}
              aria-label={formatMonthLabel(key)}
              className={`relative flex h-11 flex-col items-center justify-center rounded-control text-sm transition-colors ${
                selected ? 'bg-accent font-semibold text-on-accent' : `text-fg hover:bg-line-strong ${key === today ? 'ring-1 ring-accent ring-inset' : ''}`
              }`}
            >
              {formatMonthShort(key)}
              {marked.has(key) && <span aria-hidden className={`absolute bottom-1.5 size-1 rounded-full ${selected ? 'bg-on-accent' : 'bg-accent'}`} />}
            </button>
          );
        })}
      </div>
      {month !== today && (
        <button type="button" onClick={() => onPick(today)} className="mt-3 w-full rounded-control py-2 text-sm font-medium text-accent transition-colors hover:bg-line-strong">
          {t('Back to this month')}
        </button>
      )}
    </div>
  );
}
