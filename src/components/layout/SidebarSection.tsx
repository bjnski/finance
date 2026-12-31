import { useId, useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';

// A sidebar heading that folds its rows away. It starts folded each time the
// app opens, so the sidebar stays short. `aside` sits at the heading's end,
// and `whenClosed` is still shown while folded (say, the screen you're on).
export function SidebarSection({ title, aside, whenClosed, children }: {
  title: string;
  aside?: ReactNode;
  whenClosed?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const body = useId();
  return (
    <section className="mt-4">
      <button
        type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={body}
        className="flex w-full items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-medium text-fg-muted hover:text-fg"
      >
        <Icon name="chevronDown" className={`size-3.5 transition-transform ${open ? '' : '-rotate-90'}`} />
        <span className="flex-1 text-left">{title}</span>
        {aside}
      </button>
      <div id={body} className="mt-0.5">{open ? children : whenClosed}</div>
    </section>
  );
}
