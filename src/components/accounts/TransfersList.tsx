import { useState } from 'react';
import { SignedAmount } from '@/components/entries/SignedAmount';
import type { Account, Transfer } from '@/db/types';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { SHARED_NAME } from '@/utils/accounts';
import { formatMKD, formatShortDate } from '@/utils/format';
import { t } from '@/i18n/t';

// The month's transfers between the household's own accounts, newest first,
// each with a way to delete it.
export function TransfersList({ transfers, accounts, onRemove }: {
  transfers: readonly Transfer[];
  accounts: readonly Account[];
  onRemove: (id: string) => void;
}) {
  const [removing, setRemoving] = useState<Transfer | null>(null);
  if (transfers.length === 0) return null;
  const name = (id: string | undefined) => accounts.find((a) => a.id === id)?.name ?? t(SHARED_NAME);
  const newestFirst = [...transfers].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <section>
      <h2 className="mb-2 px-1 text-lg font-semibold text-fg">{t('Transfers')}</h2>
      <ul className="divide-y divide-line rounded-card bg-surface">
        {newestFirst.map((tr) => (
          <li key={tr.id} className="flex items-center gap-3 px-4 py-3">
            <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-transfer/15 text-transfer">
              <Icon name="transfer" className="size-4.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-fg">{name(tr.fromAccountId)} → {name(tr.toAccountId)}</span>
              <span className="block truncate text-xs text-fg-muted">{formatShortDate(tr.date)}{tr.note ? `, ${tr.note}` : ''}</span>
            </span>
            <SignedAmount kind="transfer" amount={tr.amount} original={tr.original} className="shrink-0" />
            <IconButton icon="trash" label={t('Delete the transfer of {amount}', { amount: formatMKD(tr.amount) })} onClick={() => setRemoving(tr)} className="size-9 hover:text-danger" />
          </li>
        ))}
      </ul>
      {removing && (
        <ConfirmDialog
          message={t('Delete moving {amount} from {from} to {to}? This can’t be undone.', { amount: formatMKD(removing.amount), from: name(removing.fromAccountId), to: name(removing.toAccountId) })}
          confirmLabel={t('Delete')} onConfirm={() => { onRemove(removing.id); setRemoving(null); }} onCancel={() => setRemoving(null)}
        />
      )}
    </section>
  );
}
