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
import { fullName, splitName, type PersonName } from '@/utils/personName';
import { accountOfMember, householdPeople } from '@/utils/accounts';
import { t } from '@/i18n/t';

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
  const ownProfile = profiles.find((p) => p.id === uid);
  const ownName: PersonName = ownProfile?.firstName !== undefined
    ? { firstName: ownProfile.firstName, lastName: ownProfile.lastName ?? '' }
    : splitName(ownProfile?.name);

  const fail = (what: string, message: string) => (err: unknown) => {
    console.error(`Failed to ${what}`, err);
    notify(message, 'danger');
  };

  return (
    <ToolPage title={t('Household')} width="max-w-xl">
      <div className="space-y-4 p-5 sm:p-5">
        <NameForm
          key={householdName} label={t('Household name')} initial={householdName === t(DEFAULT_HOUSEHOLD_NAME) ? '' : householdName}
          placeholder={t('e.g. Home')} hint={t('Shown at the top of the sidebar.')}
          onSave={(name) => renameHousehold(name).then(() => notify(t('Household renamed'))).catch(fail('rename the household', t('Couldn’t rename the household')))}
        />

        <section className="space-y-2 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-fg">{t('Members')}</h3>
          <ul className="divide-y divide-line">
            {members.map((m) => (
              <MemberRow
                key={m} isYou={m === uid}
                name={m === uid ? fullName(ownName) || people.get(m) : profiles.find((p) => p.id === m)?.name ?? people.get(m)}
                code={m} account={accountOfMember(accounts, m)?.name}
                ownName={m === uid ? ownName : undefined}
                onRename={m === uid ? (name) => saveMemberName(uid, name).then(() => notify(t('Name saved'))).catch(fail('save your name', t('Couldn’t save your name'))) : undefined}
              />
            ))}
          </ul>
        </section>

        <AddMember members={members} onAddMember={addMember} />

        <section className="space-y-2 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-fg">{t('Your link code')}</h3>
          <p className="text-xs text-fg-muted">{t('Share this when someone else needs to add you to their household.')}</p>
          <LinkCode code={uid} />
        </section>

        {households.length > 1 && <OtherHouseholds households={households} currentId={current.id} onOpen={choose} />}
      </div>
    </ToolPage>
  );
}

function MemberRow({ name, isYou, code, account, ownName, onRename }: {
  name: string | undefined;
  isYou: boolean;
  code: string;
  account: string | undefined;
  /** Your own first name and surname, to edit. */
  ownName?: PersonName;
  onRename?: (name: PersonName) => void;
}) {
  const [editing, setEditing] = useState(false);
  const shown = name ?? t('New member');
  const detail = [
    isYou ? t('You') : null,
    account ? t('pays from {account}', { account }) : t('no account linked yet'),
    name ? null : t('code …{code}, named once they open the app', { code: code.slice(-CODE_TAIL) }),
  ].filter(Boolean).join(', ');

  if (editing && onRename) {
    return (
      <li className="py-3">
        <PersonNameForm
          initial={ownName ?? splitName(name)}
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
      {onRename && <IconButton icon="pencil" label={t('Change your name')} onClick={() => setEditing(true)} className="size-9" />}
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
          <Button type="submit" disabled={!changed}>{t('Save')}</Button>
          {onCancel && <Button variant="ghost" onClick={onCancel}>{t('Cancel')}</Button>}
        </div>
      </label>
      {hint && <p className="text-xs text-fg-muted">{hint}</p>}
    </form>
  );
}

/** Your first name and surname, side by side. */
function PersonNameForm({ initial, onSave, onCancel }: {
  initial: PersonName;
  onSave: (name: PersonName) => void;
  onCancel: () => void;
}) {
  const [firstName, setFirstName] = useState(initial.firstName);
  const [lastName, setLastName] = useState(initial.lastName);
  const changed = (firstName.trim() !== initial.firstName.trim() || lastName.trim() !== initial.lastName.trim())
    && firstName.trim() !== '';
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (changed) onSave({ firstName, lastName }); }}>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-fg">{t('First name')}</span>
          <input value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={MAX_NAME_LENGTH} autoComplete="given-name" autoFocus className={inputClass} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-fg">{t('Surname')}</span>
          <input value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={MAX_NAME_LENGTH} autoComplete="family-name" className={inputClass} />
        </label>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={!changed}>{t('Save')}</Button>
        <Button variant="ghost" onClick={onCancel}>{t('Cancel')}</Button>
      </div>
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
    if (!trimmed) { setError(t('Paste their link code.')); return; }
    if (members.includes(trimmed)) { setError(t('That person is already a member.')); return; }
    setError('');
    setBusy(true);
    try {
      await onAddMember(trimmed);
      setCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Couldn’t add the member.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleAdd} className="space-y-2 border-t border-line pt-5">
      <h3 className="text-sm font-semibold text-fg">{t('Add a member')}</h3>
      <p className="text-xs text-fg-muted">
        {t('Ask them to sign in, copy the link code shown on their screen, and paste it here.')}
      </p>
      <input
        type="text" value={code} onChange={(e) => setCode(e.target.value)}
        placeholder={t('Paste link code…')} aria-label={t('Their link code')} className={inputClass}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
      <Button type="submit" block disabled={busy}>{busy ? t('Adding…') : t('Add member')}</Button>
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
      .then((pairs) => { if (live) setNames(Object.fromEntries(pairs.map(([id, n]) => [id, n ?? t(DEFAULT_HOUSEHOLD_NAME)]))); });
    return () => { live = false; };
  }, [households]);

  return (
    <section className="space-y-2 border-t border-line pt-5">
      <h3 className="text-sm font-semibold text-fg">{t('Your households')}</h3>
      <ul className="divide-y divide-line">
        {households.map((h) => (
          <li key={h.id} className="flex items-center gap-3 py-2.5">
            <Avatar name={names[h.id!] ?? '…'} />
            <p className="min-w-0 flex-1 truncate font-medium text-fg">{names[h.id!] ?? '…'}</p>
            {h.id === currentId
              ? <span className="text-xs text-fg-muted">{t('Open')}</span>
              : <Button variant="secondary" size="sm" onClick={() => onOpen(h.id!)}>{t('Switch')}</Button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
