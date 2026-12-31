import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { tint } from '@/theme';
import { Icon } from './Icon';

const SIZES = {
  sm: { box: 'size-8', icon: 'size-4' },
  md: { box: 'size-9', icon: 'size-4.5' },
  lg: { box: 'size-14', icon: 'size-7' },
  xl: { box: 'size-24', icon: 'size-11' },
};

// A category's icon on a tinted disc of its colour.
export function CategoryIcon({ name, size = 'md', className = '' }: { name: string; size?: keyof typeof SIZES; className?: string }) {
  const { icon, color } = useCategoryStyle()(name);
  const s = SIZES[size];
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${s.box} ${className}`}
      style={{ color, backgroundColor: tint(color, 16) }}
    >
      <Icon name={icon} className={s.icon} />
    </span>
  );
}
