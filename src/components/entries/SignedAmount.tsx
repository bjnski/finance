import type { ForeignAmount } from '@/db/types';
import type { EntryKind } from '@/utils/spending';
import { formatMKD } from '@/utils/format';
import { ForeignNote } from './ForeignNote';

/** What an amount in a list is: an entry's kind, money in, or money moved between accounts. */
export type AmountKind = EntryKind | 'income' | 'transfer';

// Spending is plain, money in and money put aside are green, transfers blue;
// investments are quiet, as they aren't counted as spending.
const LOOK: Record<AmountKind, { sign: string; className: string }> = {
  spending: { sign: '−', className: 'text-fg' },
  saved: { sign: '', className: 'text-success' },
  invested: { sign: '−', className: 'text-fg-muted' },
  income: { sign: '+', className: 'text-success' },
  transfer: { sign: '', className: 'text-transfer' },
};

/** "−310 ден", "+3.000 ден", with what was paid in another currency under it. */
export function SignedAmount({ kind, amount, original, className = '' }: {
  kind: AmountKind;
  amount: number;
  original?: ForeignAmount;
  className?: string;
}) {
  const look = LOOK[kind];
  return (
    <span className={`fig whitespace-nowrap text-right font-semibold ${look.className} ${className}`}>
      {look.sign}{formatMKD(amount)}
      <ForeignNote original={original} />
    </span>
  );
}
