import type { ReactNode } from 'react';

// A tool's screen: its content on one card, as wide as it reads well. The
// title is the screen's, shown in the top bar.
export function ToolPage({ title, width = 'max-w-3xl', children }: { title: string; width?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={`mx-auto w-full ${width} rounded-card bg-surface pt-5`}>
      {children}
    </section>
  );
}
