import { useState } from 'react';
import type { HouseholdStatus } from '@/hooks/useHousehold';
import { LinkCode } from './LinkCode';
import { Button } from '@/components/ui/Button';
import { labelClass } from '@/components/ui/field';

interface HouseholdSetupProps {
  uid: string;
  status: Extract<HouseholdStatus, 'none' | 'exists-not-member'>;
  onCreate: () => Promise<void>;
  onSignOut: () => void;
}

// Shown to a signed-in person who isn't in the household yet.
export function HouseholdSetup({ uid, status, onCreate, onSignOut }: HouseholdSetupProps) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate() {
    setCreating(true);
    setError('');
    try {
      await onCreate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not set up the household.');
      setCreating(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md rounded-card bg-surface p-7 shadow-pop sm:p-8">
        {status === 'none' ? (
          <>
            <h2 className="text-heading font-semibold text-fg">Set up your shared household</h2>
            <p className="mb-6 mt-1 text-sm text-fg-muted">
              This creates one shared space for your finances and copies your existing data into it.
              Your partner can then be added so you both see the same budgets and expenses.
            </p>
            {error && <p className="mb-3 text-xs text-danger">{error}</p>}
            <Button block onClick={handleCreate} disabled={creating}>
              {creating && <span className="size-4 animate-spin rounded-full border-2 border-on-accent border-t-transparent" />}
              {creating ? 'Setting up…' : 'Create shared household'}
            </Button>
          </>
        ) : (
          <>
            <h2 className="text-heading font-semibold text-fg">Ask your partner to add you</h2>
            <p className="mb-5 mt-1 text-sm text-fg-muted">
              The shared household already exists. Send this link code to your partner and ask them
              to add you from their <strong className="text-fg">Household</strong> screen.
              Once added, reload this page.
            </p>
            <p className={labelClass}>Your link code</p>
            <LinkCode code={uid} />
          </>
        )}

        <Button variant="ghost" size="sm" onClick={onSignOut} className="-ml-3 mt-4">Sign out</Button>
      </div>
    </div>
  );
}
