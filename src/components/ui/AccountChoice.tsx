import type { Account } from '@/db/types';
import { t } from '@/i18n/t';

/** Account picker as a row of chips; `allowShared` adds "Shared" for no account. */
export function AccountChoice({ accounts, value, onChange, allowShared = false }: {
  accounts: Account[]; value: string; onChange: (id: string) => void; allowShared?: boolean;
}) {
  const options = [...accounts.map((a) => ({ id: a.id!, name: a.name })), ...(allowShared ? [{ id: '', name: t('Shared') }] : [])];
  return (
    <div role="radiogroup" aria-label={t('Account')} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id || 'shared'} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
          className={`inline-flex h-8 items-center gap-2 rounded-full border px-3 text-sm transition-colors ${
            value === o.id ? 'border-accent bg-accent/15 text-fg' : 'border-line text-fg-muted hover:text-fg'
          }`}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}
