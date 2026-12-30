import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonStyles';

export function Button({ variant, size, block, icon, className = '', type = 'button', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  icon?: IconName;
}) {
  return (
    <button type={type} className={`${buttonClass({ variant, size, block })} ${className}`} {...rest}>
      {icon && <Icon name={icon} className={size === 'sm' ? 'size-4' : 'size-[18px]'} />}
      {children}
    </button>
  );
}

// A round button holding only an icon; `label` is what screen readers hear.
export function IconButton({ icon, label, className = '', tone = 'ghost', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName;
  label: string;
  tone?: 'ghost' | 'raised';
}) {
  const look = tone === 'raised' ? 'bg-raised text-fg hover:bg-line-strong' : 'text-fg-muted hover:text-fg hover:bg-raised';
  return (
    <button type="button" aria-label={label} title={label} className={`inline-flex size-10 items-center justify-center rounded-full transition-colors ${look} ${className}`} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
