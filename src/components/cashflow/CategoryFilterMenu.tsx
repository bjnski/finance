import { useCallback, useRef, useState } from 'react';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Icon } from '@/components/ui/Icon';
import { Segmented } from '@/components/ui/Segmented';
import { inputClass } from '@/components/ui/field';
import { useDismiss } from '@/hooks/useDismiss';
import { t, tn, tx } from '@/i18n/t';

export interface FilterCategory {
  id: string;
  name: string;
}

type Side = 'out' | 'in';
const SIDES: { value: Side; label: string }[] = [
  { value: 'out', label: tx('Expenses') },
  { value: 'in', label: tx('Income') },
];

// "27 categories ▾": a menu to choose which expense and income categories
// count, with a search, the two kinds as tabs and "Select all".
export function CategoryFilterMenu({ expense, income, hiddenOut, hiddenIn, onChange }: {
  expense: readonly FilterCategory[];
  income: readonly FilterCategory[];
  hiddenOut: ReadonlySet<string>;
  hiddenIn: ReadonlySet<string>;
  onChange: (hiddenOut: Set<string>, hiddenIn: Set<string>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<Side>('out');
  const [search, setSearch] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useDismiss(box, useCallback(() => setOpen(false), []), open);

  const list = side === 'out' ? expense : income;
  const hidden = side === 'out' ? hiddenOut : hiddenIn;
  const shownList = list.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));
  const allOn = list.every((c) => !hidden.has(c.id));
  const count = expense.filter((c) => !hiddenOut.has(c.id)).length + income.filter((c) => !hiddenIn.has(c.id)).length;
  const everything = count === expense.length + income.length;

  const save = (next: Set<string>) => (side === 'out' ? onChange(next, new Set(hiddenIn)) : onChange(new Set(hiddenOut), next));
  const toggle = (id: string) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    save(next);
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog"
        className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors ${
          everything ? 'bg-accent/15 text-accent hover:bg-accent/25' : 'bg-warning/15 text-warning hover:bg-warning/25'
        }`}
      >
        {tn(count, '{n} category', '{n} categories')}
        <Icon name="chevronDown" className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div role="dialog" aria-label={t('Categories to count')} className="absolute top-full left-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-card border border-line-strong bg-raised p-2 shadow-pop">
          <label className="relative block">
            <span className="sr-only">{t('Search categories')}</span>
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted" />
            <input
              type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('Search')} autoFocus
              className={`${inputClass} rounded-full border-line bg-surface pl-9`}
            />
          </label>
          <Segmented options={SIDES} value={side} onChange={setSide} label={t('Kind of category')} className="mt-2" />
          <button
            type="button" onClick={() => save(allOn ? new Set(list.map((c) => c.id)) : new Set())}
            className="mt-2 flex w-full items-center justify-between rounded-control px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-line-strong/60"
          >
            {allOn ? t('Clear all') : t('Select all')}
          </button>
          <ul className="max-h-80 overflow-y-auto">
            {shownList.map((c) => {
              const on = !hidden.has(c.id);
              return (
                <li key={c.id}>
                  <button
                    type="button" role="checkbox" aria-checked={on} onClick={() => toggle(c.id)}
                    className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left text-sm text-fg hover:bg-line-strong/60"
                  >
                    <CategoryIcon name={c.name} size="sm" />
                    <span className={`min-w-0 flex-1 truncate ${on ? '' : 'text-fg-muted'}`}>{c.name}</span>
                    {on && <Icon name="check" className="size-4 text-accent" strokeWidth={2.5} />}
                  </button>
                </li>
              );
            })}
            {shownList.length === 0 && <li className="px-3 py-4 text-center text-sm text-fg-muted">{t('No category matches.')}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
