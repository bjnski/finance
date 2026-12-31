import { useState } from 'react';
import { ForeignNote } from '@/components/entries/ForeignNote';
import type { Account, Transfer } from '@/db/types';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { SHARED_NAME } from '@/utils/accounts';
import { formatMKD, formatNumber, formatShortDate } from '@/utils/format';

// The month's transfers between the household's own accounts, newest first,
// each with a way to undo it.
export function TransfersList({ transfers, accounts, onRemove }: {
  transfers: readonly Transfer[];
  accounts: readonly Account[];
  onRemove: (id: string) => void;
}) {
  const [removing, setRemoving] = useState<Transfer | null>(null);
  if (transfers.length === 0) return null;
  const name = (id: string | undefined) => accounts.find((a) => a.id === id)?.name ?? SHARED_NAME;
  const newestFirst = [...transfers].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <section>
      <h2 className="mb-2 px-1 text-lg font-semibold text-fg">Transfers</h2>
      <ul className="divide-y divide-line rounded-card bg-surface">
        {newestFirst.map((t) => (
          <li key={t.id} className="flex items-center gap-3 px-4 py-3">
            <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-transfer/15 text-transfer">
              <Icon name="transfer" className="size-4.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-fg">{name(t.fromAccountId)} → {name(t.toAccountId)}</span>
              <span className="block truncate text-xs text-fg-muted">{formatShortDate(t.date)}{t.note ? `, ${t.note}` : ''}</span>
            </span>
            <span className="fig shrink-0 text-right font-semibold text-transfer">
              {formatNumber(t.amount)}
              <ForeignNote original={t.original} />
            </span>
            <IconButton icon="trash" label={`Undo the transfer of ${formatMKD(t.amount)}`} onClick={() => setRemoving(t)} className="size-9 hover:text-danger" />
          </li>
        ))}
      </ul>
      {removing && (
        <ConfirmDialog
          message={`Undo moving ${formatMKD(removing.amount)} from ${name(removing.fromAccountId)} to ${name(removing.toAccountId)}?`}
          confirmLabel="Undo" onConfirm={() => { onRemove(removing.id); setRemoving(null); }} onCancel={() => setRemoving(null)}
        />
      )}
    </section>
  );
}
