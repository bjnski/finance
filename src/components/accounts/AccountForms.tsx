import { useState } from 'react';
import type { Account } from '@/db/types';
import { auth } from '@/db/firebase';
import { firstName, formatMonthLabel, parseDenars } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { MoneyField } from '@/components/ui/MoneyField';
import { AccountChoice } from '@/components/ui/AccountChoice';
import { formBoxClass, inputClass, labelClass, selectClass } from '@/components/ui/field';
import { t } from '@/i18n/t';

// The small forms for accounts and income, shared by Budgets and Accounts.

export function FormButtons({ saveLabel, onCancel, extra }: { saveLabel: string; onCancel: () => void; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="submit" size="sm">{saveLabel}</Button>
      <Button variant="ghost" size="sm" onClick={onCancel}>{t('Cancel')}</Button>
      {extra && <span className="ml-auto">{extra}</span>}
    </div>
  );
}

export interface PaySave { name: string; pay: number; forFuture: boolean; ownerUid: string | null }

export function PayForm({ account, pay, month, people, onSave, onCancel, onRemove }: {
  account: Account; pay: number; month: string;
  /** Sign-ins the account can belong to (uid → first name), the account's own included. */
  people: Map<string, string>;
  onSave: (v: PaySave) => void; onCancel: () => void; onRemove: () => void;
}) {
  const [name, setName] = useState(account.name);
  const [ownerUid, setOwnerUid] = useState(account.ownerUid ?? '');
  const [value, setValue] = useState(String(pay || account.pay));
  const [forFuture, setForFuture] = useState(true);
  const [error, setError] = useState('');
  return (
    <form className={`${formBoxClass} mb-2`} onSubmit={(e) => {
      e.preventDefault();
      const v = parseDenars(value);
      if (!name.trim()) { setError(t('Give the account a name.')); return; }
      if (v === null) { setError(t('Enter the pay in denars.')); return; }
      onSave({ name: name.trim(), pay: v, forFuture, ownerUid: ownerUid || null });
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className={labelClass}>{t('Name')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={inputClass} />
        </label>
        <MoneyField label={t('Pay in {month}', { month: formatMonthLabel(month).split(' ')[0] })} value={value} onChange={setValue} autoFocus />
      </div>
      <label className="flex items-center gap-2 text-sm text-fg">
        <input type="checkbox" checked={forFuture} onChange={(e) => setForFuture(e.target.checked)} />
        {t('Use this pay for the months to come')}
      </label>
      {people.size > 0 && (
        <label className="block"><span className={labelClass}>{t('Signs in as')}</span>
          <select value={ownerUid} onChange={(e) => setOwnerUid(e.target.value)} className={`${selectClass} w-full`}>
            <option value="">{t('No one')}</option>
            {[...people].map(([uid, first]) => <option key={uid} value={uid}>{first}</option>)}
          </select>
          <span className="mt-1 block text-xs text-fg-muted">{t('Their new entries and bank imports are paid from this account.')}</span>
        </label>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
      <FormButtons saveLabel={t('Save')} onCancel={onCancel} extra={<Button variant="ghost" size="sm" onClick={onRemove} className="text-danger">{t('Remove account')}</Button>} />
    </form>
  );
}

export function ExtraForm({ accounts, initialAccountId, onSave, onCancel }: {
  accounts: Account[]; initialAccountId?: string;
  onSave: (amount: number, note: string, accountId?: string) => void; onCancel: () => void;
}) {
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(initialAccountId ?? '');
  const [error, setError] = useState('');
  return (
    <form className={formBoxClass} onSubmit={(e) => {
      e.preventDefault();
      const v = parseDenars(amount);
      if (!v) { setError(t('Enter the amount in denars.')); return; }
      onSave(v, note, accountId || undefined);
    }}>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="block"><span className={labelClass}>{t('What is it?')}</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={100} autoFocus placeholder={t('e.g. Bonus, 13th salary')} className={inputClass} />
        </label>
        <MoneyField label={t('Amount')} value={amount} onChange={setAmount} className="sm:w-44" />
      </div>
      {accounts.length > 0 && (
        <AccountChoice accounts={accounts} value={accountId} onChange={setAccountId} allowShared />
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
      <FormButtons saveLabel={t('Add to income')} onCancel={onCancel} />
    </form>
  );
}

export function NewAccountForm({ hasMine, onSave, onCancel }: {
  hasMine: boolean; onSave: (v: { name: string; pay: number; isMine: boolean }) => void; onCancel: () => void;
}) {
  const me = firstName(auth.currentUser?.displayName ?? undefined) ?? '';
  const [name, setName] = useState(hasMine ? '' : me);
  const [pay, setPay] = useState('');
  const [isMine, setIsMine] = useState(!hasMine);
  const [error, setError] = useState('');
  return (
    <form className={formBoxClass} onSubmit={(e) => {
      e.preventDefault();
      const v = parseDenars(pay);
      if (!name.trim()) { setError(t('Give the account a name, e.g. your first name.')); return; }
      if (v === null) { setError(t('Enter the monthly pay in denars.')); return; }
      onSave({ name: name.trim(), pay: v, isMine });
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className={labelClass}>{t('Whose account')}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus placeholder={t('e.g. Ana')} className={inputClass} />
        </label>
        <MoneyField label={t('Monthly pay')} value={pay} onChange={setPay} />
      </div>
      {!hasMine && (
        <label className="flex items-center gap-2 text-sm text-fg">
          <input type="checkbox" checked={isMine} onChange={(e) => setIsMine(e.target.checked)} />
          {t('This is my account')}
        </label>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
      <FormButtons saveLabel={t('Add account')} onCancel={onCancel} />
    </form>
  );
}
