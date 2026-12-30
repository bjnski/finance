import { IconButton } from '@/components/ui/Button';

/** The eye that blurs every amount, for showing the app without the money. */
export function AmountsToggle({ hidden, onToggle, className = '', tone }: {
  hidden: boolean;
  onToggle: () => void;
  className?: string;
  tone?: 'ghost' | 'raised';
}) {
  return (
    <IconButton
      icon={hidden ? 'eyeOff' : 'eye'} label={hidden ? 'Show amounts' : 'Hide amounts'} aria-pressed={hidden}
      onClick={onToggle} tone={tone} className={className}
    />
  );
}
