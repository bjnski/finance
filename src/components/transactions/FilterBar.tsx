import { HOUSEHOLD_NAME } from '@/utils/accounts';
import type { Account, Category } from '@/db/types';
import type { EntryKind } from '@/utils/spending';
import { SORT_ORDERS, type SortOrder, type TransactionFilter } from '@/utils/transactionFilter';
import { Icon } from '@/components/ui/Icon';
import { inputClass, selectClass } from '@/components/ui/field';

const KINDS: { value: EntryKind | ''; label: string }[] = [
  { value: '', label: 'All types' },
  { value: 'spending', label: 'Spending' },
  { value: 'saved', label: 'Savings' },
  { value: 'invested', label: 'Investments' },
];

const pill = `${selectClass} h-10 rounded-full bg-surface border-line`;

// Search and filters for the Transactions screen.
export function FilterBar({ filter, onChange, categories, accounts }: {
  filter: TransactionFilter;
  onChange: (f: TransactionFilter) => void;
  categories: Category[];
  accounts: Account[];
}) {
  const set = <K extends keyof TransactionFilter>(key: K, value: TransactionFilter[K]) => onChange({ ...filter, [key]: value });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[12rem] flex-1">
        <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
        <input
          type="search" value={filter.text} onChange={(e) => set('text', e.target.value)}
          placeholder="Search, e.g. Vero, 1200 or >5000" aria-label="Search transactions by name, category or amount" title="Find a name or category, an amount (1200), or a range (>5000, <500, 1000-2000)"
          className={`${inputClass} h-10 rounded-full border-line bg-surface pl-10`}
        />
      </div>
      <select value={filter.categoryId} onChange={(e) => set('categoryId', e.target.value)} aria-label="Category" className={pill}>
        <option value="">All categories</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      {accounts.length > 0 && (
        <select value={filter.accountId} onChange={(e) => set('accountId', e.target.value)} aria-label="Account" className={pill}>
          <option value="">{HOUSEHOLD_NAME}, all accounts</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      )}
      <select value={filter.kind} onChange={(e) => set('kind', e.target.value as EntryKind | '')} aria-label="Type" className={pill}>
        {KINDS.map((k) => <option key={k.value || 'all'} value={k.value}>{k.label}</option>)}
      </select>
      <select value={filter.sort} onChange={(e) => set('sort', e.target.value as SortOrder)} aria-label="Order" className={pill}>
        {SORT_ORDERS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}
