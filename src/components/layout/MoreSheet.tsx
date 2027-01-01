import { MAIN, PHONE_MORE_EXTRAS, PHONE_TABS, SETTINGS, TOOLS, screenOf, type ScreenItem, type View } from '@/navigation';
import { Modal } from '@/components/Modal';
import { NavRow } from './NavRow';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { DarkModeSwitch } from './UserMenu';
import { useDisplayName, type SignedInUser } from './signedInUser';
import { t } from '@/i18n/t';

// The phone's "More": every screen, tool and setting the bottom bar has no room for.
export function MoreSheet({ view, onNavigate, onClose, user, onSignOut, amountsHidden, onToggleAmounts }: {
  view: View;
  onNavigate: (view: View) => void;
  onClose: () => void;
  user: SignedInUser;
  onSignOut: () => void;
  amountsHidden: boolean;
  onToggleAmounts: () => void;
}) {
  const name = useDisplayName(user);
  const group = 'rounded-card bg-raised/50 p-1.5';
  const row = (s: ScreenItem) => (
    <NavRow
      key={s.view} size="lg" icon={s.icon} label={t(s.label)} active={view === s.view}
      onClick={() => { onClose(); onNavigate(s.view); }}
    />
  );
  return (
    <Modal title={t('More')} onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-3 px-4 pb-5">
        <div className={group}>
          {[...MAIN.filter((s) => !PHONE_TABS.includes(s.view)), ...PHONE_MORE_EXTRAS.map(screenOf)].map(row)}
        </div>
        <div className={group}>{TOOLS.map(row)}</div>
        <section aria-label={t('Profile and settings')} className={group}>
          <div className="flex items-center gap-3 px-3 py-2.5">
            <Avatar name={name} photoURL={user.photoURL} size="sm" />
            <span className="min-w-0 flex-1 truncate font-semibold text-fg">{name}</span>
          </div>
          {SETTINGS.map(row)}
          <DarkModeSwitch size="lg" />
          <NavRow size="lg" icon={amountsHidden ? 'eyeOff' : 'eye'} label={amountsHidden ? t('Show amounts') : t('Hide amounts')} onClick={onToggleAmounts} />
          <button
            type="button" onClick={() => { onClose(); onSignOut(); }}
            className="flex h-12 w-full items-center gap-3 rounded-control px-3 text-left text-body font-medium text-danger transition-colors hover:bg-danger/10"
          >
            <Icon name="signOut" className="size-4.5" />
            <span className="flex-1">{t('Sign out')}</span>
          </button>
        </section>
      </div>
    </Modal>
  );
}
