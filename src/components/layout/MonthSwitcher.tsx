import { useCallback, useMemo, useRef, useState } from 'react';
import { formatMonthLabel, formatMonthShort, nextMonth, prevMonth } from '@/utils/format';
import { Icon } from '@/components/ui/Icon';
import { useDismiss } from '@/hooks/useDismiss';
import { useHouseholdData } from '@/context/householdDataContext';
import { MonthPicker } from './MonthPicker';
import { t } from '@/i18n/t';

// The month being looked at, with steps either side. The label opens a
// picker for jumping to any month.
export function MonthSwitcher({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const { budgets } = useHouseholdData();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, close, open);
  const marked = useMemo(() => new Set(Object.keys(budgets)), [budgets]);

  const step = 'inline-flex size-7 items-center justify-center rounded-full text-fg-muted hover:text-fg hover:bg-line-strong transition-colors';
  return (
    <div ref={box} className="relative">
      <div className="inline-flex h-8 items-center gap-0.5 rounded-full border border-line bg-surface p-0.5">
        <button type="button" onClick={() => onChange(prevMonth(month))} aria-label={t('Previous month')} className={step}>
          <Icon name="chevronLeft" className="size-3.5" />
        </button>
        <button
          type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog"
          aria-label={t('{month}, pick a month', { month: formatMonthLabel(month) })}
          className="inline-flex h-7 items-center justify-center gap-1 rounded-full px-2 text-caption font-semibold text-fg transition-colors hover:bg-line-strong lg:min-w-28 lg:px-2.5"
        >
          {/* Short on phones, where it shares the top row with the screen's name. */}
          <span className="whitespace-nowrap lg:hidden">{formatMonthShort(month, true)}</span>
          <span className="hidden whitespace-nowrap lg:inline">{formatMonthLabel(month)}</span>
          <Icon name="chevronDown" className={`size-3.5 text-fg-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        <button type="button" onClick={() => onChange(nextMonth(month))} aria-label={t('Next month')} className={step}>
          <Icon name="chevronRight" className="size-3.5" />
        </button>
      </div>
      {open && (
        <div className="absolute top-full right-0 z-40 mt-2 lg:right-auto lg:left-1/2 lg:-translate-x-1/2">
          <MonthPicker month={month} marked={marked} onPick={(m) => { onChange(m); setOpen(false); }} />
        </div>
      )}
    </div>
  );
}
