import { useMemo, useState } from 'react';
import type { Account, Expense } from '@/db/types';
import { setPaidFrom } from '@/db/expenses';
import { guessPayer } from '@/utils/accounts';
import { formatMKD, formatMonthLabel, formatShortDate } from '@/utils/format';
import { useHouseholdData } from '@/context/householdDataContext';
import { Modal, SIDE_PANEL_WIDTH } from '@/components/Modal';
import { Button } from '@/components/ui/Button';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { AccountChoice } from '@/components/ui/AccountChoice';
import { useToast } from '@/components/ui/toastContext';
import { t, tn } from '@/i18n/t';

// The month's shared entries (paid from no one account), each with who paid
// it: guessed from who added it, changed one by one or all at once, and
// saved together.
export function WhoPaidSheet({ month, entries, accounts, onClose }: {
  month: string;
  entries: Expense[];
  accounts: Account[];
  onClose: () => void;
}) {
  const { categoryName } = useHouseholdData();
  const notify = useToast();
  const sorted = useMemo(() => [...entries].sort((a, b) => b.date.localeCompare(a.date)), [entries]);
  const [paidBy, setPaidBy] = useState<Map<string, string>>(
    () => new Map(sorted.map((e) => [e.id!, guessPayer(e, accounts) ?? ''])),
  );
  const [saving, setSaving] = useState(false);
  const changes = sorted.filter((e) => (paidBy.get(e.id!) ?? '') !== (e.accountId ?? ''));
  const guessed = sorted.filter((e) => guessPayer(e, accounts)).length;

  const setAll = (accountId: string) => setPaidBy(new Map(sorted.map((e) => [e.id!, accountId])));
  const setOne = (id: string, accountId: string) => setPaidBy((m) => new Map(m).set(id, accountId));

  async function save() {
    setSaving(true);
    try {
      await setPaidFrom(changes.map((e) => ({ id: e.id!, accountId: paidBy.get(e.id!) || null })));
      notify(tn(changes.length, 'Updated who paid {n} entry', 'Updated who paid {n} entries'));
      onClose();
    } catch (err) {
      console.error('Failed to save who paid', err);
      notify(t('Couldn’t save who paid'), 'danger');
      setSaving(false);
    }
  }

  return (
    <Modal title={t('Who paid?')} placement="side" maxWidth={SIDE_PANEL_WIDTH} onClose={onClose}>
      <div className="space-y-5 px-5 pb-6 sm:px-6">
        <p className="text-sm text-fg-muted">
          {tn(sorted.length, '{n} entry in {month} aren’t tied to an account.', '{n} entries in {month} aren’t tied to an account.', { month: formatMonthLabel(month) })}
          {guessed > 0 && ` ${t('{n} are set to whoever added them; check them and save.', { n: guessed })}`}
        </p>

        {sorted.length > 1 && (
          <div className="rounded-card bg-raised/50 p-4">
            <p className="mb-2 text-sm font-medium text-fg">{t('Set all to')}</p>
            <AccountChoice accounts={accounts} value="-" onChange={setAll} allowShared />
          </div>
        )}

        <ul className="divide-y divide-line">
          {sorted.map((e) => (
            <li key={e.id} className="space-y-2.5 py-3.5">
              <div className="flex items-center gap-3">
                <CategoryIcon name={categoryName(e.categoryId)} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-fg">{e.description || categoryName(e.categoryId)}</p>
                  <p className="truncate text-xs text-fg-muted">
                    {formatShortDate(e.date)}{e.createdByName ? `, ${t('added by {name}', { name: e.createdByName.split(' ')[0] })}` : ''}
                  </p>
                </div>
                <span className="fig font-semibold text-fg">−{formatMKD(e.amount)}</span>
              </div>
              <div className="pl-11"><AccountChoice accounts={accounts} value={paidBy.get(e.id!) ?? ''} onChange={(id) => setOne(e.id!, id)} allowShared /></div>
            </li>
          ))}
        </ul>

        <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-line bg-surface px-5 pt-4 sm:-mx-6 sm:px-6">
          <Button block onClick={save} disabled={saving || changes.length === 0}>
            {saving ? t('Saving…') : changes.length ? tn(changes.length, 'Save {n} change', 'Save {n} changes') : t('Nothing changed')}
          </Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </div>
    </Modal>
  );
}
