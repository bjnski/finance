import { useState } from 'react';
import type { Expense } from '@/db/types';
import { useHouseholdData } from '@/context/householdDataContext';
import { firstName, formatMKD, formatShortDate } from '@/utils/format';
import type { CategoryShare } from '@/utils/year';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { EntryRow } from '@/components/entries/EntryRow';
import { EntryDetails } from '@/components/entries/EntryDetails';
import { t, tn } from '@/i18n/t';

/** Entries listed at first when a category opens; the rest come on request. */
const FIRST_ENTRIES = 10;

// Spending by category, each with a bar for its share. A category opens to
// list its entries, newest first, and an entry opens to its details.
export function WhereItWent({ rows, spending, limit }: {
  rows: CategoryShare[];
  /** The entries behind the rows. */
  spending: readonly Expense[];
  /** How many categories to show; all when not given. */
  limit?: number;
}) {
  const { categoryName } = useHouseholdData();
  const [opened, setOpened] = useState<string | null>(null);
  const [shownCount, setShownCount] = useState(FIRST_ENTRIES);
  const [entry, setEntry] = useState<Expense | null>(null);
  const shown = limit ? rows.slice(0, limit) : rows;

  const toggle = (id: string) => { setOpened(opened === id ? null : id); setShownCount(FIRST_ENTRIES); };

  return (
    <>
      <ul className="space-y-1">
        {shown.map((c) => {
          const name = categoryName(c.categoryId);
          const open = opened === c.categoryId;
          const entries = open ? spending.filter((e) => e.categoryId === c.categoryId).sort((a, b) => b.date.localeCompare(a.date)) : [];
          return (
            <li key={c.categoryId}>
              <button
                type="button" onClick={() => toggle(c.categoryId)} aria-expanded={open}
                className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-control px-2 py-2 text-left transition-colors hover:bg-hover"
              >
                <CategoryIcon name={name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm text-fg">{name}</span>
                    <span className="fig whitespace-nowrap text-sm font-semibold text-fg">{formatMKD(c.amount)}</span>
                  </span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                      <span className="block h-full rounded-full bg-accent-strong" style={{ width: `${c.share * 100}%` }} />
                    </span>
                    <span className="w-9 text-right text-xs text-fg-muted">{Math.round(c.share * 100)}%</span>
                  </span>
                </span>
                <Icon name="chevronDown" className={`size-4 shrink-0 text-fg-muted transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>
              {open && (
                <div className="inset-box mt-1 mb-2 rounded-card p-2">
                  <p className="px-2 pt-1 pb-2 text-xs text-fg-muted">{tn(entries.length, '{n} entry', '{n} entries')}</p>
                  <ul>
                    {entries.slice(0, shownCount).map((e) => (
                      <li key={e.id}>
                        <EntryRow entry={e} showCategory={false} onOpen={setEntry} detail={[formatShortDate(e.date), firstName(e.createdByName) ? t('by {name}', { name: firstName(e.createdByName)! }) : null].filter(Boolean).join(', ')} />
                      </li>
                    ))}
                  </ul>
                  {entries.length > shownCount && (
                    <Button variant="link" className="mt-1 px-2" onClick={() => setShownCount((n) => n + 50)}>
                      {t('Show more ({n} left)', { n: entries.length - shownCount })}
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {entry && <EntryDetails entry={entry} onClose={() => setEntry(null)} />}
    </>
  );
}
