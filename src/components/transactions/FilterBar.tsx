import { useEffect, useRef } from 'react';
import { HOUSEHOLD_NAME } from '@/utils/accounts';
import type { Account, Category } from '@/db/types';
import type { EntryKind } from '@/utils/spending';
import {
  FLOWS, INCOME_PREFIX, NO_FILTER, OUT_KINDS, SORT_ORDERS, isFiltered, withFlow,
  type Flow, type SortOrder, type TransactionFilter,
} from '@/utils/transactionFilter';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Segmented } from '@/components/ui/Segmented';
import { inputClass, selectClass } from '@/components/ui/field';

const pill = `${selectClass} h-10 rounded-full bg-surface border-line`;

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
// which way the money went. The category list follows that choice: spending
// categories for Spending, income ones for Income, both for All.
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
  const spendingOptions = categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>);
  const incomeOptions = incomeCategories.map((c) => <option key={c.id} value={`${INCOME_PREFIX}${c.id}`}>{c.name}</option>);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
          <input
            ref={search} type="search" value={filter.text} onChange={(e) => set('text', e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape' && filter.text) { e.stopPropagation(); set('text', ''); } }}
            placeholder="Search, e.g. Vero, 1200 or >5000" aria-label="Search transactions by name, category or amount"
            title="Find a name, a category or a note in either alphabet, an amount (1200) or a range (>5000, <500, 1000-2000). Press / to jump here."
            className={`${inputClass} h-10 rounded-full border-line bg-surface pl-10`}
          />
        </div>
        <select value={filter.sort} onChange={(e) => set('sort', e.target.value as SortOrder)} aria-label="Order" className={pill}>
          {SORT_ORDERS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented<Flow> options={FLOWS} value={filter.flow} onChange={(flow) => onChange(withFlow(filter, flow))} label="Which way the money went" className="rounded-full [&>button]:rounded-full" />
        {filter.flow !== 'transfer' && (
          <select value={filter.categoryId} onChange={(e) => set('categoryId', e.target.value)} aria-label="Category" className={pill}>
            <option value="">{filter.flow === 'in' ? 'All income' : 'All categories'}</option>
            {filter.flow === 'out' && spendingOptions}
            {filter.flow === 'in' && incomeOptions}
            {filter.flow === '' && (
              <>
                <optgroup label="Spending">{spendingOptions}</optgroup>
                <optgroup label="Income">{incomeOptions}</optgroup>
              </>
            )}
          </select>
        )}
        {filter.flow === 'out' && (
          <select value={filter.kind} onChange={(e) => set('kind', e.target.value as EntryKind | '')} aria-label="Kind of money out" className={pill}>
            {OUT_KINDS.map((k) => <option key={k.value || 'all'} value={k.value}>{k.label}</option>)}
          </select>
        )}
        {accounts.length > 0 && (
          <select value={filter.accountId} onChange={(e) => set('accountId', e.target.value)} aria-label="Account" className={pill}>
            <option value="">{HOUSEHOLD_NAME}, all accounts</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        )}
        {isFiltered(filter) && (
          <Button variant="link" icon="close" onClick={() => onChange({ ...NO_FILTER, sort: filter.sort })}>Clear</Button>
        )}
      </div>
    </div>
  );
}
