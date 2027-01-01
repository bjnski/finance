import type { ForeignAmount } from '@/db/types';
import { formatMKD } from '@/utils/format';
import { ForeignNote } from './ForeignNote';
import { AMOUNT_LOOK, type AmountKind } from './amountLook';

/** "−310 ден", "+3.000 ден", with what was paid in another currency under it. */
export function SignedAmount({ kind, amount, original, className = '' }: {
  kind: AmountKind;
  amount: number;
  original?: ForeignAmount;
  className?: string;
}) {
  const look = AMOUNT_LOOK[kind];
  return (
    <span className={`fig whitespace-nowrap text-right font-semibold ${look.className} ${className}`}>
      {look.sign}{formatMKD(amount)}
      <ForeignNote original={original} />
    </span>
  );
}
