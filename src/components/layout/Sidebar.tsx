import { MAIN, SETTINGS, TOOLS, isOnScreen, type ScreenItem, type View } from '@/navigation';
import { IconButton } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { useHouseholdData } from '@/context/householdDataContext';
import { BrandMark } from './BrandMark';
import { AmountsToggle } from './AmountsToggle';
import { NavRow } from './NavRow';
import { SidebarAccounts } from './SidebarAccounts';
import { SidebarSection } from './SidebarSection';

// The desktop sidebar: screens, the accounts, then tools, then household settings and the
// signed-in person.
export function Sidebar({ view, month, onNavigate, unseenCount, userName, onSignOut, amountsHidden, onToggleAmounts }: {
  view: View;
  month: string;
  onNavigate: (view: View) => void;
  unseenCount: number;
  userName: string;
  onSignOut: () => void;
  amountsHidden: boolean;
  onToggleAmounts: () => void;
}) {
  const row = (s: ScreenItem) => (
    <NavRow
      key={s.view} icon={s.icon} label={s.label} badge={s.view === 'history' ? unseenCount : 0}
      active={isActive(s)} onClick={() => onNavigate(s.view)}
    />
  );
  const { householdName } = useHouseholdData();
  const isActive = (s: ScreenItem) => isOnScreen(view, s.view);
  const openTool = TOOLS.find(isActive);
  return (
    <aside className="fixed inset-y-3 left-3 z-30 hidden w-sidebar flex-col overflow-y-auto rounded-card border border-line bg-surface p-3 scrollbar-thin lg:flex">
      <div className="flex items-center gap-2.5 px-2 pt-1 pb-5">
        <BrandMark />
        <span className="truncate text-[17px] font-semibold tracking-[-0.01em]">{householdName}</span>
      </div>

      <nav aria-label="Screens" className="space-y-0.5">{MAIN.map(row)}</nav>

      <SidebarAccounts month={month} onOpen={() => onNavigate('accounts')} />

      <SidebarSection
        title="Tools"
        aside={unseenCount > 0 ? <span className="size-2 rounded-full bg-accent" aria-label={`${unseenCount} new`} /> : undefined}
        whenClosed={openTool && <nav aria-label="Tools" className="space-y-0.5">{row(openTool)}</nav>}
      >
        <nav aria-label="Tools" className="space-y-0.5">{TOOLS.map(row)}</nav>
      </SidebarSection>

      <div className="mt-auto space-y-0.5 border-t border-line pt-3">
        {SETTINGS.map(row)}
        <div className="flex items-center gap-2.5 px-3 pt-2">
          <Avatar name={userName} size="sm" />
          <span className="flex-1 truncate text-sm font-medium">{userName}</span>
          <AmountsToggle hidden={amountsHidden} onToggle={onToggleAmounts} className="size-8" />
          <IconButton icon="signOut" label="Sign out" onClick={onSignOut} className="size-8" />
        </div>
      </div>
    </aside>
  );
}
