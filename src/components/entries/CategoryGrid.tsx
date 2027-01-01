import { useState } from 'react';
import type { Category } from '@/db/types';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Icon } from '@/components/ui/Icon';
import { t } from '@/i18n/t';

/** Categories shown before "More": a full first row and a half. */
const TOP_CHIPS = 7;

// Categories as big tappable icons, the most likely first; the rest behind "More".
export function CategoryGrid({ categories, selectedId, onSelect }: {
  categories: readonly Pick<Category, 'id' | 'name'>[]; // in the order to show them
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const chips = showAll ? [...categories] : categories.slice(0, TOP_CHIPS);
  const selected = categories.find((c) => c.id === selectedId);
  if (selected && !chips.includes(selected)) chips.push(selected);

  return (
    <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-5">
      {chips.map((c) => {
        const picked = c.id === selectedId;
        return (
          <button key={c.id} type="button" aria-pressed={picked} onClick={() => onSelect(c.id!)} className="group flex min-w-0 flex-col items-center gap-1.5">
            <CategoryIcon name={c.name} size="lg" className={`transition-shadow ${picked ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'group-hover:ring-1 group-hover:ring-line-strong'}`} />
            <span className={`w-full truncate text-center text-xs ${picked ? 'font-semibold text-fg' : 'text-fg-muted'}`}>{c.name}</span>
          </button>
        );
      })}
      {categories.length > TOP_CHIPS && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="flex flex-col items-center gap-1.5 text-fg-muted hover:text-fg">
          <span className="inline-flex size-14 items-center justify-center rounded-full border border-dashed border-line-strong">
            <Icon name={showAll ? 'chevronDown' : 'more'} className="size-6" />
          </span>
          <span className="text-xs">{showAll ? t('Fewer') : t('More')}</span>
        </button>
      )}
    </div>
  );
}
