// The looks of buttons, shared by <Button> and by elements that must look like
// one (a file-picker label).

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent font-semibold hover:bg-accent-strong',
  secondary: 'bg-raised text-fg font-medium hover:bg-line-strong',
  ghost: 'text-fg-muted font-medium hover:text-fg hover:bg-raised',
  danger: 'bg-danger text-on-accent font-semibold hover:opacity-90',
  link: 'text-accent font-medium hover:underline underline-offset-2',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-caption gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-control',
  lg: 'h-12 px-5 text-base gap-2 rounded-control',
};

/** The classes of a button, for elements that must look like one (a file-picker label). */
export function buttonClass({ variant = 'primary', size = 'md', block = false }: {
  variant?: ButtonVariant; size?: ButtonSize; block?: boolean;
} = {}) {
  const shape = variant === 'link' ? 'gap-1' : SIZES[size];
  return `inline-flex items-center justify-center whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${shape} ${VARIANTS[variant]} ${block ? 'w-full' : ''}`;
}
