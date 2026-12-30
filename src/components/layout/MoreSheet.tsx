import { MAIN, PHONE_TABS, SETTINGS, TOOLS, type ScreenItem, type View } from '@/navigation';
import { Modal } from '@/components/Modal';
import { NavRow } from './NavRow';

// The phone's "More": every screen, tool and setting the bottom bar has no room for.
export function MoreSheet({ view, onNavigate, onClose, unseenCount, userName, onSignOut, amountsHidden, onToggleAmounts }: {
  view: View;
  onNavigate: (view: View) => void;
  onClose: () => void;
  unseenCount: number;
  userName: string;
  onSignOut: () => void;
  amountsHidden: boolean;
  onToggleAmounts: () => void;
}) {
  const group = 'rounded-card bg-raised/50 p-1.5';
  const row = (s: ScreenItem) => (
    <NavRow
      key={s.view} size="lg" icon={s.icon} label={s.label} active={view === s.view}
      badge={s.view === 'history' ? unseenCount : 0} onClick={() => { onClose(); onNavigate(s.view); }}
    />
  );
  return (
    <Modal title="More" onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-3 px-4 pb-5">
        <div className={group}>{MAIN.filter((s) => !PHONE_TABS.includes(s.view)).map(row)}</div>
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
