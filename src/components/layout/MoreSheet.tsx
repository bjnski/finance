import { MAIN, PHONE_MORE_EXTRAS, PHONE_TABS, SETTINGS, TOOLS, screenOf, type ScreenItem, type View } from '@/navigation';
import { Modal } from '@/components/Modal';
import { NavRow } from './NavRow';

// The phone's "More": every screen, tool and setting the bottom bar has no room for.
export function MoreSheet({ view, onNavigate, onClose, userName, onSignOut, amountsHidden, onToggleAmounts }: {
  view: View;
  onNavigate: (view: View) => void;
  onClose: () => void;
  userName: string;
  onSignOut: () => void;
  amountsHidden: boolean;
  onToggleAmounts: () => void;
}) {
  const group = 'rounded-card bg-raised/50 p-1.5';
  const row = (s: ScreenItem) => (
    <NavRow
      key={s.view} size="lg" icon={s.icon} label={s.label} active={view === s.view}
      onClick={() => { onClose(); onNavigate(s.view); }}
    />
  );
  return (
    <Modal title="More" onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-3 px-4 pb-5">
        <div className={group}>
          {[...MAIN.filter((s) => !PHONE_TABS.includes(s.view)), ...PHONE_MORE_EXTRAS.map(screenOf)].map(row)}
        </div>
        <div className={group}>{TOOLS.map(row)}</div>
        <div className={group}>
          {SETTINGS.map(row)}
          <NavRow size="lg" icon={amountsHidden ? 'eye' : 'eyeOff'} label={amountsHidden ? 'Show amounts' : 'Hide amounts'} onClick={onToggleAmounts} />
          <NavRow size="lg" icon="signOut" label={`Sign out ${userName.split(' ')[0]}`} onClick={() => { onClose(); onSignOut(); }} />
        </div>
      </div>
    </Modal>
  );
}
