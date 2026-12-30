import { ICONS, type IconName } from './icons';

export type { IconName };

// An icon from the set in icons.ts. Decorative unless given a `label`.
export function Icon({ name, className = 'size-5', strokeWidth = 2, label }: {
  name: IconName;
  className?: string;
  strokeWidth?: number;
  label?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {ICONS[name].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
