import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { useHouseholdNames } from '@/hooks/useHouseholdNames';
import type { Household } from '@/db/types';
import { t } from '@/i18n/t';

// For someone in more than one household, on a device that hasn't opened one
// yet: they pick, rather than getting whichever is oldest. The choice is kept
// on the device; Household settings switches later.
export function HouseholdPicker({ households, onOpen, onSignOut }: {
  households: Household[];
  onOpen: (id: string) => void;
  onSignOut: () => void;
}) {
  const names = useHouseholdNames(households);
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8">
      <div className="w-full max-w-md space-y-5 rounded-card bg-surface p-7 shadow-pop sm:p-8">
        <div>
          <h2 className="text-heading font-semibold text-fg">{t('Which household?')}</h2>
          <p className="mt-1 text-sm text-fg-muted">{t('You’re in more than one. You can switch later in Household.')}</p>
        </div>
        <ul className="divide-y divide-line">
          {households.map((h) => (
            <li key={h.id} className="flex items-center gap-3 py-2.5">
              <Avatar name={names[h.id!] ?? '…'} />
              <p className="min-w-0 flex-1 truncate font-medium text-fg">{names[h.id!] ?? '…'}</p>
              <Button size="sm" onClick={() => onOpen(h.id!)}>{t('Open household')}</Button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onSignOut} className="text-sm text-fg-muted hover:text-fg">{t('Sign out')}</button>
      </div>
    </div>
  );
}
