import { useEffect, useState } from 'react';
import { ToolPage } from '@/components/layout/ToolPage';
import { LinkCode } from './LinkCode';
import { Avatar } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/field';
import { useToast } from '@/components/ui/toastContext';
import { useHouseholdData } from '@/context/householdDataContext';
import { householdName, renameHousehold, saveMemberName } from '@/db/household';
import { DEFAULT_HOUSEHOLD_NAME, MAX_NAME_LENGTH } from '@/config/household';
import type { HouseholdMembership } from '@/hooks/useHousehold';
import type { Household } from '@/db/types';
import { accountOfMember, householdPeople } from '@/utils/accounts';

interface HouseholdSettingsProps {
  uid: string;
  membership: HouseholdMembership;
}

/** How much of a link code to show for a member who hasn't been named yet. */
const CODE_TAIL = 6;

// The household's name, its members by name with the account each pays from,
// adding someone by link code, and switching to another household you're in.
export function HouseholdSettings({ uid, membership }: HouseholdSettingsProps) {
  const { households, current, choose, addMember } = membership;
  const members = current.members;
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

        <AddMember members={members} onAddMember={addMember} />

        <section className="space-y-2 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-fg">Your link code</h3>
          <p className="text-xs text-fg-muted">Share this when someone else needs to add you to their household.</p>
          <LinkCode code={uid} />
        </section>

        {households.length > 1 && <OtherHouseholds households={households} currentId={current.id} onOpen={choose} />}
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
          <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={MAX_NAME_LENGTH} placeholder={placeholder} autoFocus={autoFocus} className={inputClass} />
          <Button type="submit" disabled={!changed}>Save</Button>
          {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        </div>
      </label>
      {hint && <p className="text-xs text-fg-muted">{hint}</p>}
    </form>
  );
}

function AddMember({ members, onAddMember }: { members: string[]; onAddMember: (memberUid: string) => Promise<void> }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) { setError('Paste their link code.'); return; }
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
      <h3 className="text-sm font-semibold text-fg">Add a member</h3>
      <p className="text-xs text-fg-muted">
        Ask them to sign in, copy the link code shown on their screen, and paste it here.
      </p>
      <input
        type="text" value={code} onChange={(e) => setCode(e.target.value)}
        placeholder="Paste link code…" aria-label="Their link code" className={inputClass}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
      <Button type="submit" block disabled={busy}>{busy ? 'Adding…' : 'Add member'}</Button>
    </form>
  );
}

/** Every household you're in, by name, with a way to open another. */
function OtherHouseholds({ households, currentId, onOpen }: {
  households: Household[];
  currentId: string | undefined;
  onOpen: (id: string) => void;
}) {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    Promise.all(households.map(async (h) => [h.id!, await householdName(h.id!).catch(() => undefined)] as const))
      .then((pairs) => { if (live) setNames(Object.fromEntries(pairs.map(([id, n]) => [id, n ?? DEFAULT_HOUSEHOLD_NAME]))); });
    return () => { live = false; };
  }, [households]);

  return (
    <section className="space-y-2 border-t border-line pt-5">
      <h3 className="text-sm font-semibold text-fg">Your households</h3>
      <ul className="divide-y divide-line">
        {households.map((h) => (
          <li key={h.id} className="flex items-center gap-3 py-2.5">
            <Avatar name={names[h.id!] ?? '…'} />
            <p className="min-w-0 flex-1 truncate font-medium text-fg">{names[h.id!] ?? '…'}</p>
            {h.id === currentId
              ? <span className="text-xs text-fg-muted">Open</span>
              : <Button variant="secondary" size="sm" onClick={() => onOpen(h.id!)}>Switch</Button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
