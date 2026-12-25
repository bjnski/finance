import type { ReactNode } from 'react';

// A section of a screen: a serif heading on the page, with an optional note or
// action on its right, above a light panel holding the content.
export function Panel({ title, aside, children, className = '', bare = false }: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Content sits straight on the page, without the light panel. */
  bare?: boolean;
}) {
  return (
    <section className={className}>
      {(title || aside) && (
        <div className="flex items-baseline justify-between gap-3 px-2 mb-2.5">
          {title && <h2 className="section-title">{title}</h2>}
          {aside && <div className="text-[13px] text-ink-soft text-right">{aside}</div>}
        </div>
      )}
      {bare ? children : <div className="bg-panel rounded-2xl border border-rule-bold p-4 sm:p-5">{children}</div>}
    </section>
  );
}
