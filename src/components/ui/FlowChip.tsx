import { formatMKD } from '@/utils/format';
import { Icon } from './Icon';

const TONES = { in: { icon: 'plus', look: 'text-success bg-success/15' }, out: { icon: 'minus', look: 'text-danger bg-danger/15' } } as const;

// Money in (+) or out (−): a small coloured sign and the amount.
export function FlowChip({ direction, label, amount }: { direction: 'in' | 'out'; label: string; amount: number }) {
  const t = TONES[direction];
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className={`inline-flex size-6 items-center justify-center rounded-full ${t.look}`}>
        <Icon name={t.icon} className="size-3.5" strokeWidth={3} />
      </span>
      <span className="sr-only">{label}</span>
      <span className="fig font-semibold">{formatMKD(amount)}</span>
    </div>
  );
}
