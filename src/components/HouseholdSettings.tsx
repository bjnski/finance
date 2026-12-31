import { useState } from 'react';
import { ToolPage } from '@/components/layout/ToolPage';
import { LinkCode } from './LinkCode';
import { Avatar } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/field';
import { useToast } from '@/components/ui/toastContext';
import { useHouseholdData } from '@/context/householdDataContext';
import { renameHousehold, saveMemberName } from '@/db/household';
import { DEFAULT_HOUSEHOLD_NAME } from '@/config/household';
import { accountOfMember, householdPeople } from '@/utils/accounts';

interface HouseholdSettingsProps {
  uid: string;
  members: string[];
  onAddMember: (memberUid: string) => Promise<void>;
}

/** How much of a link code to show for a member who hasn't been named yet. */
const CODE_TAIL = 6;

// The household's name, its members by name with the account each pays from,
// and adding a partner by link code.
export function HouseholdSettings({ uid, members, onAddMember }: HouseholdSettingsProps) {
  const { householdName, profiles, expenses, accounts } = useHouseholdData();
  const notify = useToast();
  const people = householdPeople(null, expenses, profiles);
  const ownName = profiles.find((p) => p.id === uid)?.name ?? '';

  const fail = (what: string) => (err: unknown) => {
    console.error(`Failed to ${what}`, err);
    notify(`Couldn’t ${what}`, 'danger');
  };

  return (
    <ToolPage title="Household" width="max-w-xl">
      <div className="space-y-4 p-5 sm:p-5">
        <NameForm
          key={householdName} label="Household name" initial={householdName === DEFAULT_HOUSEHOLD_NAME ? '' : householdName}
          placeholder="e.g. Home" hint="Shown at the top of the sidebar."
          onSave={(name) => renameHousehold(name).then(() => notify('Household renamed')).catch(fail('rename the household'))}
        />

        <section className="space-y-2 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-fg">Members</h3>
          <ul className="divide-y divide-line">
            {members.map((m) => (
              <MemberRow
                key={m} isYou={m === uid}
                name={m === uid ? ownName || people.get(m) : profiles.find((p) => p.id === m)?.name ?? people.get(m)}
                code={m} account={accountOfMember(accounts, m)?.name}
                onRename={m === uid ? (name) => saveMemberName(uid, name).then(() => notify('Name saved')).catch(fail('save your name')) : undefined}
              />
            ))}
          </ul>
        </section>

        <AddPartner members={members} onAddMember={onAddMember} />

        <section className="space-y-2 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-fg">Your link code</h3>
          <p className="text-xs text-fg-muted">Share this if your partner needs to add you instead.</p>
          <LinkCode code={uid} />
        </section>
      </div>
    </ToolPage>
  );
}

function MemberRow({ name, isYou, code, account, onRename }: {
  name: string | undefined;
  isYou: boolean;
  code: string;
  account: string | undefined;
  onRename?: (name: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const shown = name ?? 'New member';
  const detail = [
    isYou ? 'You' : null,
    account ? `pays from ${account}` : 'no account linked yet',
    name ? null : `code …${code.slice(-CODE_TAIL)}, named once they open the app`,
  ].filter(Boolean).join(', ');

  if (editing && onRename) {
    return (
      <li className="py-3">
        <NameForm
          label="Your name" initial={name ?? ''} placeholder="Your name" autoFocus
          onSave={(n) => { onRename(n); setEditing(false); }} onCancel={() => setEditing(false)}
        />
      </li>
    );
  }
  return (
    <li className="flex items-center gap-3 py-3">
      <Avatar name={shown} />
      <div className="min-w-0 flex-1">
        <p className={`truncate font-medium ${name ? 'text-fg' : 'text-fg-muted'}`}>{shown}</p>
        <p className="truncate text-xs text-fg-muted first-letter:uppercase">{detail}</p>
      </div>
      {onRename && <IconButton icon="pencil" label="Change your name" onClick={() => setEditing(true)} className="size-9" />}
    </li>
  );
}

function NameForm({ label, initial, placeholder, hint, autoFocus, onSave, onCancel }: {
  label: string;
  initial: string;
  placeholder: string;
  hint?: string;
  autoFocus?: boolean;
  onSave: (name: string) => void;
  onCancel?: () => void;
}) {
  const [value, setValue] = useState(initial);
  const changed = value.trim() !== initial.trim() && value.trim() !== '';
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (changed) onSave(value); }}>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-fg">{label}</span>
        <div className="flex gap-2">
          <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={60} placeholder={placeholder} autoFocus={autoFocus} className={inputClass} />
          <Button type="submit" disabled={!changed}>Save</Button>
          {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        </div>
      </label>
      {hint && <p className="text-xs text-fg-muted">{hint}</p>}
    </form>
  );
}

function AddPartner({ members, onAddMember }: { members: string[]; onAddMember: (memberUid: string) => Promise<void> }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) { setError('Paste your partner’s link code.'); return; }
    if (members.includes(trimmed)) { setError('That person is already a member.'); return; }
    setError('');
    setBusy(true);
    try {
      await onAddMember(trimmed);
      setCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add member.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleAdd} className="space-y-2 border-t border-line pt-5">
      <h3 className="text-sm font-semibold text-fg">Add your partner</h3>
      <p className="text-xs text-fg-muted">
        Ask your partner to sign in, copy the link code shown on their screen, and paste it here.
      </p>
      <input
        type="text" value={code} onChange={(e) => setCode(e.target.value)}
        placeholder="Paste link code…" aria-label="Partner’s link code" className={inputClass}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
      <Button type="submit" block disabled={busy}>{busy ? 'Adding…' : 'Add member'}</Button>
    </form>
  );
}
