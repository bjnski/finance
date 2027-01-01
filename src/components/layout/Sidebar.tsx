import { MAIN, TOOLS, isOnScreen, type ScreenItem, type View } from '@/navigation';
import { useHouseholdData } from '@/context/householdDataContext';
import { BrandMark } from './BrandMark';
import { UserMenu } from './UserMenu';
import type { SignedInUser } from './signedInUser';
import { NavRow } from './NavRow';
import { SidebarAccounts } from './SidebarAccounts';
import { SidebarSection } from './SidebarSection';
import { t } from '@/i18n/t';

// The desktop sidebar: screens, the accounts, then tools, then the signed-in
// person, whose name opens the settings.
export function Sidebar({ view, month, onNavigate, user, onSignOut, amountsHidden, onToggleAmounts }: {
  view: View;
  month: string;
  onNavigate: (view: View) => void;
  user: SignedInUser;
  onSignOut: () => void;
  amountsHidden: boolean;
  onToggleAmounts: () => void;
}) {
  const row = (s: ScreenItem) => (
    <NavRow
      key={s.view} icon={s.icon} label={t(s.label)}
      active={isActive(s)} onClick={() => onNavigate(s.view)}
    />
  );
  const { householdName } = useHouseholdData();
  const isActive = (s: ScreenItem) => isOnScreen(view, s.view);
  const openTool = TOOLS.find(isActive);
  return (
    <aside className="fixed inset-y-3 left-3 z-30 hidden w-sidebar flex-col overflow-y-auto rounded-card border border-line bg-surface p-3 scrollbar-thin lg:flex">
      <div className="flex items-center gap-2.5 px-2 pt-1 pb-3">
        <BrandMark />
        <span className="truncate text-lead font-semibold tracking-[-0.01em]">{householdName}</span>
      </div>

      <nav aria-label={t('Screens')} className="space-y-0.5">{MAIN.map(row)}</nav>

      <SidebarAccounts month={month} onOpen={() => onNavigate('accounts')} />

      <SidebarSection
        title={t('Tools')}
        whenClosed={openTool && <nav aria-label={t('Tools')} className="space-y-0.5">{row(openTool)}</nav>}
      >
        <nav aria-label={t('Tools')} className="space-y-0.5">{TOOLS.map(row)}</nav>
      </SidebarSection>

      <div className="mt-auto border-t border-line pt-3">
        <UserMenu
          user={user} view={view} onNavigate={onNavigate} onSignOut={onSignOut}
          amountsHidden={amountsHidden} onToggleAmounts={onToggleAmounts}
        />
      </div>
    </aside>
  );
}
