import { useEffect, useRef } from 'react';
import type { Account, Category } from '@/db/types';
import type { EntryKind } from '@/utils/spending';
import {
  FLOWS, INCOME_PREFIX, NO_FILTER, OUT_KINDS, SORT_ORDERS, isFiltered, withFlow,
  type Flow, type SortOrder, type TransactionFilter,
} from '@/utils/transactionFilter';
import { IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Segmented } from '@/components/ui/Segmented';
import { inputClass, selectClass } from '@/components/ui/field';
import { t } from '@/i18n/t';

const pill = `${selectClass} h-10 rounded-full bg-surface border-line`;

/** A kind of money out, offered in the category list with Spending. */
const KIND_PREFIX = 'kind:';

/** Typing "/" anywhere but in a field jumps to the search. */
function useSlashToSearch(input: React.RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || target.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [input]);
}

// Search and filters for the Transactions screen: the search and order, then
// which way the money went, all in one row on wide screens. The category list
// follows that choice: spending categories (and kinds of money out) for
// Spending, income ones for Income, both for All.
export function FilterBar({ filter, onChange, categories, incomeCategories, accounts }: {
  filter: TransactionFilter;
  onChange: (f: TransactionFilter) => void;
  categories: readonly Pick<Category, 'id' | 'name'>[];
  incomeCategories: readonly Pick<Category, 'id' | 'name'>[];
  accounts: Account[];
}) {
  const search = useRef<HTMLInputElement>(null);
  useSlashToSearch(search);
  const set = <K extends keyof TransactionFilter>(key: K, value: TransactionFilter[K]) => onChange({ ...filter, [key]: value });
  // With Spending, the category list also offers the kind of money out: spending only, savings or investments.
  const categoryValue = filter.kind ? `${KIND_PREFIX}${filter.kind}` : filter.categoryId;
  const pickCategory = (value: string) => onChange(value.startsWith(KIND_PREFIX)
    ? { ...filter, kind: value.slice(KIND_PREFIX.length) as EntryKind, categoryId: '' }
    : { ...filter, kind: '', categoryId: value });
  const spendingOptions = categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>);
  const incomeOptions = incomeCategories.map((c) => <option key={c.id} value={`${INCOME_PREFIX}${c.id}`}>{c.name}</option>);

  return (
    <div className="flex flex-wrap items-center gap-2">
        {/* On phones the search shares its line with the order only; on wide screens it's all one row, the order last. */}
        <div className="relative min-w-[10rem] flex-1 basis-[60%] lg:basis-0">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
          <input
            ref={search} type="search" value={filter.text} onChange={(e) => set('text', e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape' && filter.text) { e.stopPropagation(); set('text', ''); } }}
            placeholder={t('Search a name or amount')} aria-label={t('Search transactions by name, category or amount')}
            title={t('Find a name, a category or a note in either alphabet, an amount (1200) or a range (>5000, <500, 1000-2000). Press / to jump here.')}
            className={`${inputClass} h-10 rounded-full border-line bg-surface pl-10`}
          />
        </div>
        <select value={filter.sort} onChange={(e) => set('sort', e.target.value as SortOrder)} aria-label={t('Order')} className={`${pill} shrink-0 lg:order-last`}>
          {SORT_ORDERS.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}
        </select>
        <Segmented<Flow> options={FLOWS} value={filter.flow} onChange={(flow) => onChange(withFlow(filter, flow))} label={t('Which way the money went')} className="rounded-full [&>button]:rounded-full" />
        {filter.flow !== 'transfer' && (
          <select value={categoryValue} onChange={(e) => pickCategory(e.target.value)} aria-label={t('Category')} className={pill}>
            <option value="">{filter.flow === 'in' ? t('All income') : filter.flow === 'out' ? t('All money out') : t('All categories')}</option>
            {filter.flow === 'out' && (
              <>
                <optgroup label={t('Kind')}>
                  {OUT_KINDS.filter((k) => k.value).map((k) => <option key={k.value} value={`${KIND_PREFIX}${k.value}`}>{t(k.label)}</option>)}
                </optgroup>
                <optgroup label={t('Categories')}>{spendingOptions}</optgroup>
              </>
            )}
            {filter.flow === 'in' && incomeOptions}
            {filter.flow === '' && (
              <>
                <optgroup label={t('Spending')}>{spendingOptions}</optgroup>
                <optgroup label={t('Income')}>{incomeOptions}</optgroup>
              </>
            )}
          </select>
        )}
        {accounts.length > 0 && (
          <select value={filter.accountId} onChange={(e) => set('accountId', e.target.value)} aria-label={t('Account')} className={pill}>
            <option value="">{t('All accounts')}</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        )}
        {isFiltered(filter) && (
          <IconButton icon="close" label={t('Clear the search and filters')} tone="raised" onClick={() => onChange({ ...NO_FILTER, sort: filter.sort })} />
        )}
    </div>
  );
}
