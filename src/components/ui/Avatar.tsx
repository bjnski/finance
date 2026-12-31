import { useState } from 'react';
import { tint } from '@/theme';
import { nameColor } from '@/theme/categoryStyle';

const SIZES = { xs: 'size-5 text-2xs', sm: 'size-8 text-sm', md: 'size-10 text-base' };

// A person's photo, or their initial on a disc of their colour when there's
// no photo or it doesn't load.
export function Avatar({ name, photoURL, size = 'md' }: { name: string; photoURL?: string | null; size?: keyof typeof SIZES }) {
  const [broken, setBroken] = useState(false);
  if (photoURL && !broken) {
    return (
      <img
        src={photoURL} alt="" aria-hidden referrerPolicy="no-referrer" onError={() => setBroken(true)}
        className={`shrink-0 rounded-full object-cover ${SIZES[size]}`}
      />
    );
  }
  const c = nameColor(name);
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${SIZES[size]}`} style={{ color: c, backgroundColor: tint(c, 18) }}>
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}
