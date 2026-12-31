import { useState, type FormEvent } from 'react';
import { LinkCode } from './LinkCode';
import { Button } from '@/components/ui/Button';
import { inputClass, labelClass } from '@/components/ui/field';
import { MAX_NAME_LENGTH } from '@/config/household';

interface HouseholdSetupProps {
  uid: string;
  onCreate: (name: string) => Promise<void>;
  onSignOut: () => void;
}

// Shown to someone signed in who isn't in a household yet: start one, or
// send their link code to a member to be added. Once added, the household
// opens by itself.
export function HouseholdSetup({ uid, onCreate, onSignOut }: HouseholdSetupProps) {
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      await onCreate(name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the household.');
      setCreating(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8">
      <div className="w-full max-w-md space-y-6 rounded-card bg-surface p-7 shadow-pop sm:p-8">
        <form onSubmit={handleCreate}>
          <h2 className="text-heading font-semibold text-fg">Start a household</h2>
          <p className="mb-4 mt-1 text-sm text-fg-muted">
            A shared space for your budgets and spending. You can add your partner or family afterwards.
          </p>
          <label htmlFor="household-name" className={labelClass}>Name</label>
          <input
            id="household-name" value={name} onChange={(e) => setName(e.target.value)}
            maxLength={MAX_NAME_LENGTH} placeholder="e.g. Home" className={inputClass}
          />
          {error && <p className="mt-2 text-xs text-danger">{error}</p>}
          <Button type="submit" block disabled={creating} className="mt-4">
            {creating && <span className="size-4 animate-spin rounded-full border-2 border-on-accent border-t-transparent" />}
            {creating ? 'Starting…' : 'Start household'}
          </Button>
        </form>

        <section className="border-t border-line pt-6">
          <h2 className="text-heading font-semibold text-fg">Or join one</h2>
          <p className="mb-4 mt-1 text-sm text-fg-muted">
            Send this link code to someone in the household and ask them to add you from
            their <strong className="text-fg">Household</strong> screen. It opens here as soon as they do.
          </p>
          <p className={labelClass}>Your link code</p>
          <LinkCode code={uid} />
        </section>

        <Button variant="ghost" size="sm" onClick={onSignOut} className="-ml-3">Sign out</Button>
      </div>
    </div>
  );
}

// Shown when the households someone is in couldn't be looked up. Nothing is
// offered to start, so nobody ends up in a new, empty household by mistake.
export function HouseholdUnavailable({ onSignOut }: { onSignOut: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8">
      <div className="w-full max-w-md rounded-card bg-surface p-7 shadow-pop sm:p-8">
        <h2 className="text-heading font-semibold text-fg">Couldn’t open your household</h2>
        <p className="mb-5 mt-1 text-sm text-fg-muted">
          Check your connection and try again. If it keeps happening, sign out and back in.
        </p>
        <div className="flex gap-2">
          <Button onClick={() => window.location.reload()}>Try again</Button>
          <Button variant="ghost" onClick={onSignOut}>Sign out</Button>
        </div>
      </div>
    </div>
  );
}
