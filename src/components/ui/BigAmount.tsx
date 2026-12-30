import { CURRENCY, formatNumber } from '@/utils/format';

// A card's headline amount with the currency after it; red with a minus when below zero.
export function BigAmount({ amount, className = '' }: { amount: number; className?: string }) {
  return (
    <p className={`fig text-[34px] font-bold leading-none tracking-[-0.02em] ${amount < 0 ? 'text-danger' : 'text-fg'} ${className}`}>
      {amount < 0 ? '−' : ''}{formatNumber(Math.abs(amount))}<span className="ml-1.5 text-base font-semibold text-fg-muted">{CURRENCY}</span>
    </p>
  );
}
