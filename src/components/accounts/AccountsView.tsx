import { CardBoard } from '@/components/arrange/CardBoard';
import { useMemo, useState } from 'react';
import type { Account, Budget } from '@/db/types';
import type { MonthBudget } from '@/hooks/useMonthBudget';
import { useHouseholdData } from '@/context/householdDataContext';
import { accountBalances, entriesOfRow, HOUSEHOLD_KEY, leftByDay, transfersOfRow, type AccountBalance } from '@/utils/accounts';
import { monthProgress } from '@/utils/analysis';
import { formatMonthLabel, formatNumber } from '@/utils/format';
import { Panel } from '@/components/ui/Panel';
import { BigAmount } from '@/components/ui/BigAmount';
import { Avatar } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { FlowChip } from '@/components/ui/FlowChip';
import { Icon } from '@/components/ui/Icon';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ExtraForm, NewAccountForm, PayForm } from './AccountForms';
import { useAccountActions } from './useAccountActions';
import { LeftChart } from './LeftChart';
import { WhoPaidSheet } from './WhoPaidSheet';
import { TransfersList } from './TransfersList';
import { SavingsAccounts } from './SavingsAccounts';
import { useAccounts } from '@/hooks/useAccounts';
import { useToast } from '@/components/ui/toastContext';
import { t, tn } from '@/i18n/t';

/** Column widths, shared by the header and the rows on wider screens. */
const COLUMNS = 'sm:grid sm:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_6.5rem_7.5rem_2.5rem] sm:items-center sm:gap-3';

type Editing = { kind: 'pay'; account: Account } | { kind: 'extra'; accountId?: string } | { kind: 'newAccount' } | null;

// Each of the household's accounts for the month: what came in (pay and
// extras), what went out (entries recorded from it) and what's left. The
// Household account adds them all up. The one picked shows its money left
// day by day on top.
export function AccountsView({ month, budget, actions }: {
  month: string;
  budget: Budget;
  actions: Pick<MonthBudget, 'saveAccountPay' | 'addExtra' | 'removeTransfer'>;
}) {
  const { forMonth, kindOf } = useHouseholdData();
  const { accounts, mine, savePay, peopleFor, create, remove, fail } = useAccountActions(actions);
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<Account | null>(null);
  const [whoPaid, setWhoPaid] = useState(false);
  const [selectedKey, setSelectedKey] = useState(HOUSEHOLD_KEY);
  const { claimAccount } = useAccounts();
  const notify = useToast();
  const close = () => setEditing(null);

  const { all } = forMonth(month);
  const known = new Set(accounts.map((a) => a.id));
  const sharedEntries = all.filter((e) => (!e.accountId || !known.has(e.accountId)) && kindOf(e) !== 'invested');
  const { rows, shared, total } = useMemo(() => accountBalances(budget, accounts, all, kindOf), [budget, accounts, all, kindOf]);
  const selected = [total, ...rows, ...(shared ? [shared] : [])].find((r) => r.key === selectedKey) ?? total;
  const progress = monthProgress(month);
  const points = useMemo(
    () => leftByDay(
      selected.income, entriesOfRow(selected.key, accounts, all), kindOf, progress.days, progress.isFuture ? 0 : progress.day,
      transfersOfRow(selected.key, budget.transfers ?? [], accounts),
    ),
    [selected.income, selected.key, accounts, all, kindOf, progress.days, progress.isFuture, progress.day, budget.transfers],
  );
  const monthName = formatMonthLabel(month).split(' ')[0];
  // The account's name is drawn in bold, inside the sentence.
  const [beforeName, afterName] = t('{name}, left of {month}’s money', { month: monthName }).split('{name}');

  return (
    <>
    <CardBoard screen="accounts" cards={[
      {
        id: 'left', label: t('Money left'), node: (
      <Panel>
        <p className="text-sm text-fg-muted">{beforeName}<span className="font-medium text-fg">{selected.name}</span>{afterName}</p>
        <BigAmount amount={selected.left} className="mt-1" />
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          <FlowChip direction="in" label={t('In')} amount={selected.income} />
          <FlowChip direction="out" label={t('Out')} amount={selected.spent + selected.saved} />
          {selected.moved !== 0 && (
            <FlowChip direction={selected.moved > 0 ? 'in' : 'out'} label={selected.moved > 0 ? t('Moved in') : t('Moved out')} amount={Math.abs(selected.moved)} />
          )}
        </div>
        <div className="mt-5"><LeftChart month={month} points={points} /></div>
      </Panel>
        ),
      },
      {
        id: 'accounts', label: t('Accounts'), node: (
      <section>
        <div className={`mb-2 flex items-end justify-between px-4 text-xs font-medium text-fg-muted ${COLUMNS}`}>
          <h2 className="text-lg font-semibold text-fg">{t('Accounts')}</h2>
          <span className="hidden text-right sm:block">{t('In')}</span>
          <span className="hidden text-right sm:block">{t('Spent')}</span>
          <span className="hidden text-right sm:block">{t('Saved')}</span>
          <span className="hidden text-right sm:block">{t('Left')}</span>
          <span className="hidden sm:block" />
        </div>

        <ul className="space-y-2">
          <li className={rowBox(selectedKey === total.key)}>
            <BalanceRow row={total} household selected={selectedKey === total.key} onSelect={() => setSelectedKey(total.key)} />
          </li>
          {rows.map((row) => (
            <li key={row.key} className={rowBox(selectedKey === row.key)}>
              <BalanceRow
                row={row} isMine={row.account!.id === mine?.id} selected={selectedKey === row.key} onSelect={() => setSelectedKey(row.key)}
                onClaim={!mine && !row.account!.ownerUid ? () => {
                  claimAccount(row.account!.id!).then(() => notify(t('{name} is now your account', { name: row.name }))).catch(fail(t('Couldn’t link the account')));
                } : undefined}
                onEdit={() => setEditing(editing?.kind === 'pay' && editing.account.id === row.account!.id ? null : { kind: 'pay', account: row.account! })}
              />
              {editing?.kind === 'pay' && editing.account.id === row.account!.id && (
                <div className="px-4 pb-4">
                  <PayForm
                    people={peopleFor(editing.account)} account={editing.account} pay={budget.incomes?.[editing.account.id!] ?? editing.account.pay} month={month} onCancel={close}
                    onRemove={() => { setRemoving(editing.account); close(); }}
                    onSave={(v) => { savePay(editing.account, v); close(); }}
                  />
                </div>
              )}
            </li>
          ))}
          {shared && (
            <li className={rowBox(selectedKey === shared.key)}>
              <BalanceRow row={shared} selected={selectedKey === shared.key} onSelect={() => setSelectedKey(shared.key)} onEdit={accounts.length > 0 && sharedEntries.length > 0 ? () => setWhoPaid(true) : undefined} editLabel={t('Choose who paid the shared entries')} />
            </li>
          )}
        </ul>

        {accounts.length === 0 && (
          <p className="mt-3 px-1 text-sm text-fg-muted">
            {t('Add an account for each of you with your monthly pay. Then entries can be paid from one of you, and a bonus goes to whoever got it.')}
          </p>
        )}

        <div className="mt-3">
          {editing?.kind === 'newAccount' ? (
            <NewAccountForm hasMine={!!mine} onCancel={close} onSave={(v) => { close(); void create(v); }} />
          ) : editing?.kind === 'extra' ? (
            <ExtraForm
              accounts={accounts} initialAccountId={mine?.id} onCancel={close}
              onSave={(amount, note, accountId) => { actions.addExtra({ amount, note, accountId }).catch(fail(t('Couldn’t add the extra income'))); close(); }}
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon="plus" onClick={() => setEditing({ kind: 'newAccount' })}>{t('Add an account')}</Button>
              <Button variant="ghost" icon="gift" onClick={() => setEditing({ kind: 'extra' })}>{t('Add a bonus or extra')}</Button>
            </div>
          )}
        </div>
      </section>
        ),
      },
      { id: 'savings', label: t('Savings accounts'), node: <SavingsAccounts /> },
      {
        id: 'transfers', label: t('Transfers'), node: (budget.transfers ?? []).length > 0 && (
      <TransfersList
        transfers={budget.transfers ?? []} accounts={accounts}
        onRemove={(id) => actions.removeTransfer(id).then(() => notify(t('Transfer deleted'))).catch(fail(t('Couldn’t delete the transfer')))}
      />
        ),
      },
    ]} />

      {whoPaid && <WhoPaidSheet month={month} entries={sharedEntries} accounts={accounts} onClose={() => setWhoPaid(false)} />}
      {removing && (
        <ConfirmDialog
          message={t('Remove {name}’s account? Their pay leaves {month}’s income; earlier months keep it. Entries paid from it stay, as shared.', { name: removing.name, month: monthName })}
          confirmLabel={t('Remove')}
          onConfirm={() => { remove(removing); setRemoving(null); }}
          onCancel={() => setRemoving(null)}
        />
      )}
    </>
  );
}

const rowBox = (selected: boolean) =>
  `rounded-card bg-surface ${selected ? 'ring-1 ring-accent' : ''}`;

/** ", 5.000 moved in" / ", 2.000 moved out", for an account's subtitle. */
const moved = (row: AccountBalance) =>
  row.moved === 0 ? '' : `, ${row.moved > 0
    ? t('{amount} moved in', { amount: formatNumber(row.moved) })
    : t('{amount} moved out', { amount: formatNumber(-row.moved) })}`;

function BalanceRow({ row, household = false, selected, onSelect, isMine = false, onEdit, editLabel, onClaim }: {
  row: AccountBalance;
  /** The Household account: every account added up. */
  household?: boolean;
  selected: boolean;
  /** Shows this account in the chart on top. */
  onSelect: () => void;
  isMine?: boolean;
  onEdit?: () => void;
  editLabel?: string;
  /** Offered when the signed-in person has no account yet and this one has no owner. */
  onClaim?: () => void;
}) {
  const sub = household
    ? tn(row.entries, 'Every account together, {n} entry', 'Every account together, {n} entries')
    : row.account
      ? `${tn(row.entries, '{n} entry', '{n} entries')}${isMine ? `, ${t('yours')}` : ''}${moved(row)}`
      : t('Extras and entries not paid from one account');
  return (
    <div className={`relative flex items-center gap-3 rounded-card px-4 py-3.5 transition-colors hover:bg-hover ${COLUMNS}`}>
      <span className="flex min-w-0 flex-1 items-center gap-3">
        {household ? (
          <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent"><Icon name="wallet" className="size-5" /></span>
        ) : row.account ? <Avatar name={row.name} /> : (
          <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-raised text-fg-muted"><Icon name="household" className="size-5" /></span>
        )}
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <button
              type="button" onClick={onSelect} aria-pressed={selected} title={t('Show {name} in the chart', { name: row.name })}
              className={`truncate text-left font-medium text-fg after:absolute after:inset-0 after:rounded-card ${household ? 'font-semibold' : ''}`}
            >
              {row.name}
            </button>
            {onClaim && (
              <button type="button" onClick={onClaim} className="relative z-10 shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent hover:bg-accent/25">
                {t('This is me')}
              </button>
            )}
          </span>
          <span className="block truncate text-xs text-fg-muted">
            <span className="money sm:hidden">{t('In {in}, out {out}', { in: formatNumber(row.income), out: formatNumber(row.spent + row.saved) })}</span>
            <span className="money hidden sm:inline">{sub}</span>
          </span>
        </span>
      </span>
      <span className="fig hidden text-right text-sm text-success sm:block">+{formatNumber(row.income)}</span>
      <span className="fig hidden text-right text-sm text-fg sm:block">−{formatNumber(row.spent)}</span>
      <span className="fig hidden text-right text-sm text-fg-muted sm:block">{row.saved ? `−${formatNumber(row.saved)}` : '—'}</span>
      <span className={`fig shrink-0 text-right text-lg font-semibold ${row.left < 0 ? 'text-danger' : 'text-fg'}`}>{row.left < 0 ? '−' : ''}{formatNumber(Math.abs(row.left))}</span>
      {onEdit ? <IconButton icon="pencil" label={editLabel ?? t('Edit {name}', { name: row.name })} onClick={onEdit} className="relative z-10 size-9" /> : <span aria-hidden className="size-9 shrink-0" />}
    </div>
  );
}
