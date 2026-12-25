import type { ReactNode } from 'react';

// The white statement card used across the app, with an eyebrow title and an
// optional note or action on the right.
export function Panel({ title, aside, children, className = '' }: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white rounded-lg border border-rule p-5 ${className}`}>
      {(title || aside) && (
        <div className="flex items-baseline justify-between gap-3 mb-4">
          {title && <h2 className="eyebrow">{title}</h2>}
          {aside && <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-ink-soft text-right">{aside}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
