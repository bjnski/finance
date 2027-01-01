import { useState } from 'react';
import { BASE_CURRENCY, CURRENCIES, currencyOf } from '@/config/currencies';
import { useSavingsAccounts, type NewSavingsAccount } from '@/hooks/useSavingsAccounts';
import type { SavingsBalance } from '@/utils/savings';
import { formatForeign } from '@/utils/currency';
import { formatMKD, formatShortDate, parseDecimal } from '@/utils/format';
import { Panel } from '@/components/ui/Panel';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/ui/toastContext';
import { formBoxClass, inputClass, labelClass, selectClass } from '@/components/ui/field';
import { FormButtons } from './AccountForms';
import { t, tn } from '@/i18n/t';

/** "12.000 ден" or "150,00 US$". */
const formatIn = (amount: number, currency: string) =>
  currency === BASE_CURRENCY ? formatMKD(amount) : formatForeign({ amount, currency });

// Where the savings are kept: each account's balance in its own currency
// (and in denars), what it started from, and what was put in since. A
// savings entry names the account it went into.
export function SavingsAccounts() {
  const { balances, addSavingsAccount, updateSavingsAccount, removeSavingsAccount } = useSavingsAccounts();
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [removing, setRemoving] = useState<SavingsBalance | null>(null);
  const notify = useToast();
  const total = balances.reduce((s, b) => s + b.inDenars, 0);
  const fail = (message: string) => (err: unknown) => { console.error(message, err); notify(message, 'danger'); };

  return (
    <Panel title={t('Savings accounts')} aside={balances.length > 0 ? <span className="fig font-semibold text-fg">{formatMKD(total)}</span> : undefined}>
      {balances.length === 0 && editing !== 'new' && (
        <p className="mb-3 text-sm text-fg-muted">{t('Add where your savings are kept, with what’s in each today. Then each savings entry asks which one it goes into.')}</p>
      )}
      <ul className="divide-y divide-line">
        {balances.map((b) => (
          <li key={b.account.id} className="py-3">
            <div className="flex items-center gap-3">
              <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-success/15 text-success"><Icon name="landmark" className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-fg">{b.account.name}</span>
                <span className="money block truncate text-xs text-fg-muted">
                  {b.deposits > 0
                    ? tn(b.deposits, '{amount} put in since {date}, {n} entry', '{amount} put in since {date}, {n} entries', { amount: formatIn(b.added, b.account.currency), date: shortDate(b.account.since) })
                    : t('Started with {amount} on {date}', { amount: formatIn(b.account.startBalance, b.account.currency), date: shortDate(b.account.since) })}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="fig block font-semibold text-fg">{formatIn(b.balance, b.account.currency)}</span>
                {b.account.currency !== BASE_CURRENCY && <span className="fig block text-xs text-fg-muted">≈ {formatMKD(b.inDenars)}</span>}
              </span>
              <IconButton icon="pencil" label={t('Edit {name}', { name: b.account.name })} onClick={() => setEditing(editing === b.account.id ? null : b.account.id!)} className="size-9" />
            </div>
            {editing === b.account.id && (
              <EditForm
                balance={b} onCancel={() => setEditing(null)} onRemove={() => { setRemoving(b); setEditing(null); }}
                onSave={(patch) => { setEditing(null); updateSavingsAccount(b, patch).then(() => notify(t('Saved'))).catch(fail(t('Couldn’t save the account'))); }}
              />
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3">
        {editing === 'new'
          ? <NewForm onCancel={() => setEditing(null)} onSave={(v) => { setEditing(null); addSavingsAccount(v).then(() => notify(t('Added {name}', { name: v.name }))).catch(fail(t('Couldn’t add the account'))); }} />
          : <Button variant="secondary" icon="plus" onClick={() => setEditing('new')}>{t('Add a savings account')}</Button>}
      </div>
      {removing && (
        <ConfirmDialog
          message={t('Remove {name}? The savings entries put into it stay, as savings in no account.', { name: removing.account.name })}
          confirmLabel={t('Remove')}
          onConfirm={() => { const id = removing.account.id!; setRemoving(null); removeSavingsAccount(id).catch(fail(t('Couldn’t remove the account'))); }}
          onCancel={() => setRemoving(null)}
        />
      )}
    </Panel>
  );
}

const shortDate = formatShortDate;

/** A typed amount in `currency`, or null when it isn't one. */
function parseIn(value: string, currency: string): number | null {
  const n = parseDecimal(value);
  if (n === null || n < 0) return null;
  return currencyOf(currency).decimals === 0 ? Math.round(n) : Math.round(n * 100) / 100;
}

function NewForm({ onSave, onCancel }: { onSave: (v: NewSavingsAccount) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState(BASE_CURRENCY);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  return (
    <form className={formBoxClass} onSubmit={(e) => {
      e.preventDefault();
      const balance = value.trim() ? parseIn(value, currency) : 0;
      if (!name.trim()) { setError(t('Give the account a name.')); return; }
      if (balance === null) { setError(t('Enter what’s in it now.')); return; }
      onSave({ name: name.trim(), currency, balance });
    }}>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_minmax(0,1fr)]">
        <label className="block"><span className={labelClass}>{t('Name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={t('e.g. Holiday fund')} className={inputClass} autoFocus />
        </label>
        <label className="block"><span className={labelClass}>{t('Currency')}</span>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${selectClass} w-full`}>
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>)}
          </select>
        </label>
        <label className="block"><span className={labelClass}>{t('In it now')}</span>
          <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" placeholder="0" className={inputClass} />
        </label>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <FormButtons saveLabel={t('Add')} onCancel={onCancel} />
    </form>
  );
}

function EditForm({ balance: b, onSave, onCancel, onRemove }: {
  balance: SavingsBalance;
  onSave: (patch: { name?: string; balance?: number }) => void;
  onCancel: () => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(b.account.name);
  const [value, setValue] = useState(String(b.balance).replace('.', ','));
  const [error, setError] = useState('');
  return (
    <form className={`${formBoxClass} mt-3`} onSubmit={(e) => {
      e.preventDefault();
      const balance = parseIn(value, b.account.currency);
      if (!name.trim()) { setError(t('Give the account a name.')); return; }
      if (balance === null) { setError(t('Enter what’s in it now.')); return; }
      onSave({ ...(name.trim() !== b.account.name ? { name } : {}), ...(balance !== b.balance ? { balance } : {}) });
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className={labelClass}>{t('Name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={inputClass} />
        </label>
        <label className="block"><span className={labelClass}>{t('In it now, in {currency}', { currency: b.account.currency })}</span>
          <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" className={inputClass} />
        </label>
      </div>
      <p className="text-xs text-fg-muted">{t('Change it when interest comes in or money is taken out. Savings entries keep adding to it.')}</p>
      {error && <p className="text-sm text-danger">{error}</p>}
      <FormButtons saveLabel={t('Save')} onCancel={onCancel} extra={<Button variant="ghost" size="sm" onClick={onRemove} className="text-danger">{t('Remove account')}</Button>} />
    </form>
  );
}
