import { useCallback, useState, type ReactNode } from 'react';
import { ADD_ENTRY_KEY, isSubScreen, screenOf, type View } from '@/navigation';
import { useHotkey } from '@/hooks/useHotkey';
import { useHiddenAmounts } from '@/hooks/useHiddenAmounts';
import { useHideOnScroll } from '@/hooks/useHideOnScroll';
import { Button, IconButton } from '@/components/ui/Button';
import { CountBadge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { BrandMark } from './BrandMark';
import { BottomNav } from './BottomNav';
import { MonthSwitcher } from './MonthSwitcher';
import { MoreSheet } from './MoreSheet';
import type { SignedInUser } from './signedInUser';
import { Sidebar } from './Sidebar';
import { t, tn } from '@/i18n/t';

interface AppShellProps {
  view: View;
  onNavigate: (view: View) => void;
  month: string;
  onMonthChange: (month: string) => void;
  onAddEntry: () => void;
  /** What the main add button adds on this screen; "Add entry" when not given. */
  addLabel?: string;
  /** Buttons for the current screen, beside "Add entry" in the top bar. */
  actions?: ReactNode;
  /** The screen's own name in the top bar, e.g. a shop's, in place of its usual one. */
  title?: string;
  /** Back to the screen before; the button shows on screens opened from inside another. */
  onBack: () => void;
  unseenCount: number;
  /** The clock button: what others added lately, in Transactions. */
  onOpenNew: () => void;
  user: SignedInUser;
  onSignOut: () => void;
  children: ReactNode;
}

// The frame around every screen: sidebar and top bar on desktop; top bar,
// floating tab bar and add button on phones.
export function AppShell({ view, onNavigate, month, onMonthChange, onAddEntry, addLabel, actions, title, onBack, unseenCount, onOpenNew, user, onSignOut, children }: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [amountsHidden, toggleAmounts] = useHiddenAmounts();
  // On phones the tab bar steps aside while scrolling down, and the add button drops into its place.
  const [dockHidden, showDock] = useHideOnScroll(view);
  const screen = screenOf(view);
  const parent = screen.parent ? screenOf(screen.parent) : undefined;
  const addEntry = useCallback(() => onAddEntry(), [onAddEntry]);
  useHotkey(ADD_ENTRY_KEY, addEntry);

  return (
    <div className="min-h-screen">
      <Sidebar view={view} month={month} onNavigate={onNavigate} user={user} onSignOut={onSignOut} amountsHidden={amountsHidden} onToggleAmounts={toggleAmounts} />

      <div className="lg:pl-[calc(var(--spacing-sidebar)+1.5rem)]">
        <header className="sticky top-0 z-30 bg-canvas safe-top lg:bg-canvas/85 lg:backdrop-blur-md">
          {/* One row everywhere: the screen's name, the month, new entries; on desktop also the actions and Add entry. */}
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 pt-3 pb-2 sm:gap-3 sm:px-6 lg:h-16 lg:gap-4 lg:py-0">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              {isSubScreen(view)
                ? <IconButton icon="chevronLeft" label={t('Back')} tone="raised" onClick={onBack} className="shrink-0" />
                : <BrandMark className="size-8 lg:hidden" />}
              <h1 className="flex min-w-0 items-center gap-2 text-headline font-bold tracking-[-0.02em] lg:text-2xl">
                {/* The screen it hangs off; on phones the back button stands for it. */}
                {parent && (
                  <span className="hidden min-w-0 items-center gap-2 lg:flex">
                    <button type="button" onClick={() => onNavigate(parent.view)} className="truncate text-fg-muted transition-colors hover:text-fg">{t(parent.label)}</button>
                    <Icon name="chevronRight" aria-hidden className="size-5 shrink-0 text-fg-muted" />
                  </span>
                )}
                <span className="truncate lg:hidden">{title ?? t(screen.phoneLabel ?? screen.label)}</span>
                <span className="hidden truncate lg:inline">{title ?? t(screen.label)}</span>
              </h1>
            </div>
            {screen.usesMonth && <div className="shrink-0"><MonthSwitcher month={month} onChange={onMonthChange} /></div>}
            <div className="relative shrink-0">
              <IconButton
                icon="history" tone="raised" onClick={onOpenNew}
                label={unseenCount ? tn(unseenCount, '{n} new entry, open Transactions', '{n} new entries, open Transactions') : t('Latest entries, open Transactions')}
              />
              <CountBadge count={unseenCount} className="absolute -top-0.5 -right-0.5 ring-2 ring-canvas" />
            </div>
            {actions && <div className="hidden items-center gap-2 lg:flex">{actions}</div>}
            <div className="hidden lg:block">
              <Button onClick={addEntry} icon="plus">
                {addLabel ?? t('Add entry')}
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
        aria-label={addLabel ?? t('Add entry')}
        className={`fixed right-4 bottom-[calc(var(--spacing-dock)+max(0.25rem,env(safe-area-inset-bottom)))] z-40 inline-flex size-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-pop transition-[translate,background-color] duration-300 ease-out hover:bg-accent-strong motion-reduce:transition-none lg:hidden ${
          dockHidden ? 'translate-y-[calc(var(--spacing-dock)-0.75rem)]' : ''
        }`}
      >
        <Icon name="plus" className="size-7" strokeWidth={2.4} />
      </button>

      <BottomNav view={view} onNavigate={onNavigate} onMore={() => setMoreOpen(true)} hidden={dockHidden} onShow={showDock} />
      {moreOpen && (
        <MoreSheet view={view} onNavigate={onNavigate} onClose={() => setMoreOpen(false)} user={user} onSignOut={onSignOut} amountsHidden={amountsHidden} onToggleAmounts={toggleAmounts} />
      )}
    </div>
  );
}
