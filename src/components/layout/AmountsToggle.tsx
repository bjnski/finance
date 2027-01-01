import { IconButton } from '@/components/ui/Button';
import { t } from '@/i18n/t';

/** The eye that blurs every amount, for showing the app without the money. */
export function AmountsToggle({ hidden, onToggle, className = '', tone }: {
  hidden: boolean;
  onToggle: () => void;
  className?: string;
  tone?: 'ghost' | 'raised';
}) {
  return (
    <IconButton
      icon={hidden ? 'eyeOff' : 'eye'} label={hidden ? t('Show amounts') : t('Hide amounts')} aria-pressed={hidden}
      onClick={onToggle} tone={tone} className={className}
    />
  );
}
