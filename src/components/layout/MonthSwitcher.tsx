import { useCallback, useMemo, useRef, useState } from 'react';
import { formatMonthLabel, nextMonth, prevMonth } from '@/utils/format';
import { Icon } from '@/components/ui/Icon';
import { useDismiss } from '@/hooks/useDismiss';
import { useHouseholdData } from '@/context/householdDataContext';
import { MonthPicker } from './MonthPicker';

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
        <button type="button" onClick={() => onChange(prevMonth(month))} aria-label="Previous month" className={step}>
          <Icon name="chevronLeft" className="size-3.5" />
        </button>
        <button
          type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog"
          className="inline-flex h-7 min-w-28 items-center justify-center gap-1 rounded-full px-2.5 text-caption font-semibold text-fg transition-colors hover:bg-line-strong"
        >
          {formatMonthLabel(month)}
          <Icon name="chevronDown" className={`size-3.5 text-fg-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        <button type="button" onClick={() => onChange(nextMonth(month))} aria-label="Next month" className={step}>
          <Icon name="chevronRight" className="size-3.5" />
        </button>
      </div>
      {open && (
        <div className="absolute top-full left-1/2 z-40 mt-2 -translate-x-1/2">
          <MonthPicker month={month} marked={marked} onPick={(m) => { onChange(m); setOpen(false); }} />
        </div>
      )}
    </div>
  );
}
