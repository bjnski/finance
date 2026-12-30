import { useCallback, useState, type ReactNode } from 'react';
import { ADD_ENTRY_KEY, screenOf, type View } from '@/navigation';
import { useHotkey } from '@/hooks/useHotkey';
import { useHiddenAmounts } from '@/hooks/useHiddenAmounts';
import { AmountsToggle } from './AmountsToggle';
import { Button, IconButton } from '@/components/ui/Button';
import { CountBadge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { BrandMark } from './BrandMark';
import { BottomNav } from './BottomNav';
import { MonthSwitcher } from './MonthSwitcher';
import { MoreSheet } from './MoreSheet';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  view: View;
  onNavigate: (view: View) => void;
  month: string;
  onMonthChange: (month: string) => void;
  onAddEntry: () => void;
  /** Buttons for the current screen, beside "Add entry" in the top bar. */
  actions?: ReactNode;
  unseenCount: number;
  userName: string;
  onSignOut: () => void;
  children: ReactNode;
}

// The frame around every screen: sidebar and top bar on desktop; top bar,
// floating tab bar and add button on phones.
export function AppShell({ view, onNavigate, month, onMonthChange, onAddEntry, actions, unseenCount, userName, onSignOut, children }: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [amountsHidden, toggleAmounts] = useHiddenAmounts();
  const screen = screenOf(view);
  const parent = screen.parent ? screenOf(screen.parent) : undefined;
  const addEntry = useCallback(() => onAddEntry(), [onAddEntry]);
  useHotkey(ADD_ENTRY_KEY, addEntry);

  return (
    <div className="min-h-screen">
      <Sidebar view={view} month={month} onNavigate={onNavigate} unseenCount={unseenCount} userName={userName} onSignOut={onSignOut} amountsHidden={amountsHidden} onToggleAmounts={toggleAmounts} />

      <div className="lg:pl-[calc(var(--spacing-sidebar)+1.5rem)]">
        <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md safe-top">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 pt-3 pb-3 sm:px-6 lg:h-20 lg:flex-nowrap lg:py-0">
            <div className="flex flex-1 items-center gap-2.5">
              <BrandMark className="size-8 text-[17px] lg:hidden" />
              <h1 className="flex min-w-0 items-center gap-2 text-[26px] font-bold tracking-[-0.02em] lg:text-[30px]">
                {parent && (
                  <>
                    <button type="button" onClick={() => onNavigate(parent.view)} className="truncate text-fg-muted transition-colors hover:text-fg">
                      <span className="lg:hidden">{parent.phoneLabel ?? parent.label}</span>
                      <span className="hidden lg:inline">{parent.label}</span>
                    </button>
                    <Icon name="chevronRight" aria-hidden className="size-5 shrink-0 text-fg-muted" />
                  </>
                )}
                <span className="truncate lg:hidden">{screen.phoneLabel ?? screen.label}</span>
                <span className="hidden truncate lg:inline">{screen.label}</span>
              </h1>
            </div>
            <AmountsToggle hidden={amountsHidden} onToggle={toggleAmounts} tone="raised" className="lg:hidden" />
            <div className="relative lg:hidden">
              <IconButton icon="history" label={unseenCount ? `Recently added, ${unseenCount} new` : 'Recently added'} tone="raised" onClick={() => onNavigate('history')} />
              <CountBadge count={unseenCount} className="absolute -top-0.5 -right-0.5 ring-2 ring-canvas" />
            </div>
            {screen.usesMonth && (
              <div className="order-last flex w-full justify-center lg:order-none lg:w-auto">
                <MonthSwitcher month={month} onChange={onMonthChange} />
              </div>
            )}
            {actions && <div className="hidden items-center gap-2 lg:flex">{actions}</div>}
            <div className="hidden lg:block">
              <Button onClick={addEntry} icon="plus">
                Add entry
                <kbd className="ml-1 rounded-md bg-on-accent/20 px-1.5 text-xs font-semibold">{ADD_ENTRY_KEY.toUpperCase()}</kbd>
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pt-2 pb-[calc(var(--spacing-dock)+env(safe-area-inset-bottom))] sm:px-6 lg:pb-12">
          {children}
        </main>
      </div>

      <button
        type="button"
        onClick={addEntry}
        aria-label="Add entry"
        className="fixed right-4 bottom-[calc(var(--spacing-dock)+max(0.25rem,env(safe-area-inset-bottom)))] z-40 inline-flex size-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-pop transition-colors hover:bg-accent-strong lg:hidden"
      >
        <Icon name="plus" className="size-7" strokeWidth={2.4} />
      </button>

      <BottomNav view={view} onNavigate={onNavigate} onMore={() => setMoreOpen(true)} moreBadge={unseenCount} />
      {moreOpen && (
        <MoreSheet view={view} onNavigate={onNavigate} onClose={() => setMoreOpen(false)} unseenCount={unseenCount} userName={userName} onSignOut={onSignOut} amountsHidden={amountsHidden} onToggleAmounts={toggleAmounts} />
      )}
    </div>
  );
}
