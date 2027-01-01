import type { MouseEvent, ReactNode } from 'react';
import { Icon } from './Icon';
import { t } from '@/i18n/t';

/**
 * A card that leads somewhere: on hover it lifts, brightens a little and
 * gains a faint outline. Without motion it only brightens.
 */
const OPENABLE = [
  'group/card cursor-pointer ring-1 ring-transparent',
  'transition-[translate,box-shadow,background-color] duration-200 ease-out',
  'hover:-translate-y-1 hover:bg-raised/60 light:hover:bg-surface hover:shadow-pop hover:ring-line-strong',
  'motion-reduce:hover:translate-y-0',
].join(' ');

/** Clicks on these, inside an openable card, do their own thing instead of opening it. */
const OWN_CLICK = 'button, a, input, select, textarea, label, [data-own-click]';

// A card on the page: a heading (with a quieter note beside it, like "This
// month") and an optional note or action on its right, then the content.
// With `onOpen` the card leads somewhere: a "More" link on the right (for
// keyboards and screen readers), and a click anywhere on the card that isn't
// on a control of its own follows it too; the card lifts on hover.
export function Panel({ title, subtitle, aside, children, className = '', bare = false, onOpen, openLabel }: {
  title?: ReactNode;
  subtitle?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Content sits straight on the page under the heading, without the card. */
  bare?: boolean;
  /** Where the card leads. */
  onOpen?: () => void;
  /** Says where it leads, e.g. "Open Budgets", for the "More" link. */
  openLabel?: string;
}) {
  const more = onOpen && (
    <button type="button" onClick={onOpen} aria-label={openLabel} className="inline-flex items-center gap-0.5 text-sm font-medium text-fg transition-colors hover:text-accent">
      {t('More')} <Icon name="chevronRight" className="size-4 transition-transform group-hover/card:translate-x-0.5" />
    </button>
  );
  const header = (title || aside || more) && (
    <div className={`flex items-center justify-between gap-3 ${bare ? 'px-1 mb-2' : 'mb-3'}`}>
      <div className="flex min-w-0 items-baseline gap-2">
        {title && <h2 className="section-title">{title}</h2>}
        {subtitle && <span className="truncate text-sm text-fg-muted">{subtitle}</span>}
      </div>
      {(aside || more) && (
        <div className="flex shrink-0 items-center gap-3 text-right text-caption text-fg-muted">{aside}{more}</div>
      )}
    </div>
  );
  if (bare) {
    return <section className={className}>{header}{children}</section>;
  }

  const openFromCard = onOpen && ((e: MouseEvent<HTMLElement>) => {
    // A panel opened from the card sits elsewhere on the page, but its clicks
    // still bubble here through React: only clicks on the card itself count.
    if (!e.currentTarget.contains(e.target as Node)) return;
    if (!(e.target as Element).closest(OWN_CLICK) && !window.getSelection()?.toString()) onOpen();
  });
  return (
    <section
      onClick={openFromCard}
      className={`rounded-card bg-surface p-4 sm:p-5 ${onOpen ? OPENABLE : ''} ${className}`}
    >
      {header}
      {children}
    </section>
  );
}
