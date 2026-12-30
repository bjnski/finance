import { tint } from '@/theme';
import { nameColor } from '@/theme/categoryStyle';

const SIZES = { xs: 'size-5 text-[11px]', sm: 'size-8 text-sm', md: 'size-10 text-base' };

// A person's initial on a disc of their colour.
export function Avatar({ name, size = 'md' }: { name: string; size?: keyof typeof SIZES }) {
  const c = nameColor(name);
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${SIZES[size]}`} style={{ color: c, backgroundColor: tint(c, 18) }}>
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}
