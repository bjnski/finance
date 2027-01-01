import type { EntryKind } from '@/utils/spending';

/** What an amount in a list is: an entry's kind, money in, or money moved between accounts. */
export type AmountKind = EntryKind | 'income' | 'transfer';

// Spending is plain, money in and money put aside are green, transfers blue;
// investments are quiet, as they aren't counted as spending.
export const AMOUNT_LOOK: Record<AmountKind, { sign: '−' | '+' | ''; className: string }> = {
  spending: { sign: '−', className: 'text-fg' },
  saved: { sign: '', className: 'text-success' },
  invested: { sign: '−', className: 'text-fg-muted' },
  income: { sign: '+', className: 'text-success' },
  transfer: { sign: '', className: 'text-transfer' },
};
