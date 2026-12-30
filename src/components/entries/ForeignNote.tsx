import type { ForeignAmount } from '@/db/types';
import { formatForeign } from '@/utils/currency';

/** "25,00 €" under an amount that was paid in another currency; nothing otherwise. */
export function ForeignNote({ original, className = '' }: { original?: ForeignAmount; className?: string }) {
  if (!original) return null;
  return <span className={`fig block text-xs font-normal text-fg-muted ${className}`}>{formatForeign(original)}</span>;
}
