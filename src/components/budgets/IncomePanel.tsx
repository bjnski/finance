import { useState } from 'react';
import { SignedAmount } from '@/components/entries/SignedAmount';
import { useHouseholdData } from '@/context/householdDataContext';
import type { Account, Budget, ExtraIncome } from '@/db/types';
import type { MonthBudget } from '@/hooks/useMonthBudget';
import { useAccountActions } from '@/components/accounts/useAccountActions';
import { ExtraForm, FormButtons, NewAccountForm, PayForm } from '@/components/accounts/AccountForms';
import { incomeByAccount, totalIncome } from '@/utils/budget';
import { firstName, formatMKD, formatMonthLabel, parseDenars } from '@/utils/format';
import { Panel } from '@/components/ui/Panel';
import { Avatar } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { MoneyField } from '@/components/ui/MoneyField';
import { formBoxClass } from '@/components/ui/field';
import { ConfirmDialog } from '@/components/ConfirmDialog';

type IncomeActions = Pick<MonthBudget, 'saveIncome' | 'saveAccountPay' | 'addExtra' | 'removeExtra'>;

/** Which form is open: one at a time across the panel. */
type Editing =
  | { kind: 'pay'; account: Account }
  | { kind: 'extra'; accountId?: string }
  | { kind: 'newAccount' }
  | { kind: 'income' }
  | null;

// The month's money in, person by person: each account's pay and any extras
// (a bonus goes into the account it came into). Without accounts, the month
// has one income, as before.
export function IncomePanel({ month, budget, actions }: { month: string; budget: Budget; actions: IncomeActions }) {
  const { accounts, mine, savePay, peopleFor, create, remove, fail } = useAccountActions(actions);
  const [editing, setEditing] = useState<Editing>(null);
  const [removingAccount, setRemovingAccount] = useState<Account | null>(null);
  const [removingExtra, setRemovingExtra] = useState<ExtraIncome | null>(null);
  const { extraName } = useHouseholdData();

  const split = incomeByAccount(budget, accounts);
  const close = () => setEditing(null);

  return (
    <Panel title="Income" aside={<span className="fig text-sm text-fg-muted">{formatMKD(totalIncome(budget))} in {formatMonthLabel(month).split(' ')[0]}</span>}>
      {accounts.length === 0 && (
        <div className="mb-4 space-y-3">
          <p className="text-sm text-fg-muted">
            Add an account for each of you with your monthly pay. The month’s income is then your pay added up, and a bonus can go to whoever got it.
          </p>
          {editing?.kind === 'income' ? (
            <IncomeForm initial={budget.income} onCancel={close} onSave={(v) => { actions.saveIncome(v).catch(fail('save the income')); close(); }} />
          ) : (
            <Row title="Income this month" amount={budget.income} action={<Button variant="link" icon="pencil" onClick={() => setEditing({ kind: 'income' })}>Edit</Button>} />
          )}
        </div>
      )}

      <ul className="space-y-1">
        {split.accounts.map(({ account, pay, extras, total }) => (
          <li key={account.id} className="rounded-control">
            <div className="flex items-center gap-3 py-2">
              <Avatar name={account.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-fg">
                  {account.name}{account.id === mine?.id && <span className="ml-1.5 text-xs font-normal text-fg-muted">you</span>}
                </p>
                <p className="money text-xs text-fg-muted">Pay {formatMKD(pay)}{extras.length > 0 && `, plus ${extras.length} extra`}</p>
              </div>
              <span className="fig font-semibold text-fg">{formatMKD(total)}</span>
              <IconButton icon="pencil" label={`Edit ${account.name}’s pay`} onClick={() => setEditing({ kind: 'pay', account })} className="size-8" />
            </div>
            {editing?.kind === 'pay' && editing.account.id === account.id && (
              <PayForm
                people={peopleFor(account)} account={account} pay={pay} month={month} onCancel={close}
                onRemove={() => { close(); setRemovingAccount(account); }}
                onSave={(v) => { savePay(account, v); close(); }}
              />
            )}
            <ExtrasList extras={extras} onRemove={setRemovingExtra} />
          </li>
        ))}
      </ul>

      {split.household.length > 0 && (
        <div className="mt-2">
          {accounts.length > 0 && <p className="eyebrow pt-2">Shared</p>}
          <ExtrasList extras={split.household} onRemove={setRemovingExtra} />
        </div>
      )}

      <div className="mt-3 space-y-3 border-t border-line pt-3">
        {editing?.kind === 'extra' ? (
          <ExtraForm
            accounts={accounts} initialAccountId={editing.accountId ?? mine?.id} onCancel={close}
            onSave={(amount, note, accountId) => { actions.addExtra({ amount, note, accountId }).catch(fail('add the extra income')); close(); }}
          />
        ) : editing?.kind === 'newAccount' ? (
          <NewAccountForm
            hasMine={!!mine} onCancel={close}
            onSave={(v) => { close(); void create(v); }}
          />
        ) : (
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Button variant="link" icon="plus" onClick={() => setEditing({ kind: 'extra' })}>Add a bonus or extra</Button>
            <Button variant="link" icon="plus" onClick={() => setEditing({ kind: 'newAccount' })}>Add an account</Button>
          </div>
        )}
      </div>

      {removingAccount && (
        <ConfirmDialog
          message={`Remove ${removingAccount.name}’s account? Their pay leaves this month’s income; earlier months keep it. Their extras stay, as shared income.`}
          confirmLabel="Remove"
          onConfirm={() => {
            remove(removingAccount);
            setRemovingAccount(null);
          }}
          onCancel={() => setRemovingAccount(null)}
        />
      )}
      {removingExtra && (
        <ConfirmDialog
          message={`Remove “${extraName(removingExtra)}” (${formatMKD(removingExtra.amount)}) from this month’s income?`}
          confirmLabel="Remove"
          onConfirm={() => { actions.removeExtra(removingExtra.id).catch(fail('remove the extra income')); setRemovingExtra(null); }}
          onCancel={() => setRemovingExtra(null)}
        />
      )}
    </Panel>
  );
}

function Row({ title, amount, action }: { title: string; amount: number; action?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-fg">{title}</span>
      <span className="flex items-baseline gap-3">{action}<span className="fig font-semibold text-fg">{formatMKD(amount)}</span></span>
    </div>
  );
}

function ExtrasList({ extras, onRemove }: { extras: ExtraIncome[]; onRemove: (x: ExtraIncome) => void }) {
  const { extraName } = useHouseholdData();
  if (extras.length === 0) return null;
  return (
    <ul className="mb-1 ml-[3.25rem]">
      {extras.map((x) => (
        <li key={x.id} className="flex items-center justify-between gap-3 py-1">
          <span className="min-w-0 text-sm">
            <span className="block truncate text-fg">{extraName(x)}</span>
            {x.addedBy && <span className="block text-xs text-fg-muted">Extra this month, added by {firstName(x.addedBy)}</span>}
          </span>
          <span className="flex items-center gap-1 whitespace-nowrap">
            <SignedAmount kind="income" amount={x.amount} original={x.original} className="text-sm" />
            <IconButton icon="close" label={`Remove ${extraName(x)}`} onClick={() => onRemove(x)} className="size-7 hover:text-danger" />
          </span>
        </li>
      ))}
    </ul>
  );
}

function IncomeForm({ initial, onSave, onCancel }: { initial: number; onSave: (v: number) => void; onCancel: () => void }) {
  const [value, setValue] = useState(String(initial));
  const [error, setError] = useState('');
  return (
    <form className={formBoxClass} onSubmit={(e) => {
      e.preventDefault();
      const v = parseDenars(value);
      if (v === null) { setError('Enter the income in denars.'); return; }
      onSave(v);
    }}>
      <MoneyField label="Income this month" value={value} onChange={setValue} inline autoFocus />
      {error && <p className="text-sm text-danger">{error}</p>}
      <FormButtons saveLabel="Save" onCancel={onCancel} />
    </form>
  );
}

