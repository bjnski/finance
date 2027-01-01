import { useState } from 'react';
import type { ExtraIncome, ForeignAmount, Transfer } from '@/db/types';
import { PAY_INCOME_CATEGORY } from '@/config/categories';
import { useHouseholdData } from '@/context/householdDataContext';
import { deleteExtra, deleteTransfer, saveExtra, savePay, saveTransfer } from '@/db/monthMoney';
import { MAX_NOTE } from '@/hooks/useMonthBudget';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { DateButton } from '@/components/ui/DateButton';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/toastContext';
import { noteAreaClass } from '@/components/ui/field';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { color } from '@/theme';
import type { Activity } from '@/utils/activity';
import { SHARED_NAME, accountNameOf } from '@/utils/accounts';
import { firstName, formatDayHeading, formatMKD, formatMonthLabel, monthDateBounds } from '@/utils/format';
import { AmountField, ForeignAmountField } from './AmountField';
import { CategoryGrid } from './CategoryGrid';
import { DetailSheet } from './DetailSheet';
import { EntryDetails } from './EntryDetails';
import { FieldRow } from './FieldRow';
import { RowSelect } from './RowSelect';
import { t } from '@/i18n/t';

const SHARED = '';

/** The sheet for any row of a money list: an entry, income, pay or a transfer. */
export function ActivityDetails({ item, onClose }: { item: Activity; onClose: () => void }) {
  switch (item.kind) {
    case 'entry': return <EntryDetails entry={item.entry} onClose={onClose} />;
    case 'income': return <IncomeDetails extra={item.extra} month={item.month} date={item.date} onClose={onClose} />;
    case 'pay': return <PayDetails amount={item.amount} accountId={item.accountId} month={item.month} onClose={onClose} />;
    case 'transfer': return <TransferDetails transfer={item.transfer} month={item.month} onClose={onClose} />;
  }
}

/** Saves with a toast, and puts what's shown back if it fails. */
function useSaver<T>(initial: T) {
  const notify = useToast();
  const [current, setCurrent] = useState(initial);
  function save(next: T, write: (next: T) => Promise<void>) {
    const before = current;
    setCurrent(next);
    write(next).then(() => notify(t('Saved'))).catch((err: unknown) => {
      console.error('Failed to save', err);
      setCurrent(before);
      notify(t('Couldn’t save. Check the connection and try again.'), 'danger');
    });
  }
  async function remove(write: () => Promise<void>, done: string, onClose: () => void) {
    try {
      await write();
      notify(done);
      onClose();
    } catch (err) {
      console.error('Failed to delete', err);
      notify(t('Couldn’t delete it. Check the connection and try again.'), 'danger');
    }
  }
  const invalid = () => notify(t('Enter an amount above zero.'), 'danger');
  return { current, save, remove, invalid };
}

/** A note saved when the field is left. */
function NoteField({ id, value, placeholder, onSave }: { id: string; value: string; placeholder: string; onSave: (note: string) => void }) {
  const [note, setNote] = useState(value);
  return (
    <div className="rounded-card bg-raised/50 p-1">
      <label htmlFor={id} className="sr-only">{t('Note')}</label>
      <textarea
        id={id} value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={MAX_NOTE} placeholder={placeholder}
        onBlur={() => { if (note.trim() !== value) onSave(note.trim()); }}
        className={`${noteAreaClass} min-h-20`}
      />
    </div>
  );
}

/** The amount, in the currency it was paid in when that wasn't denars. */
function Amount({ original, amount, sign, className, invalid, onSave }: {
  original?: ForeignAmount;
  amount: number;
  sign: '+' | '';
  className?: string;
  invalid: () => void;
  onSave: (amount: number, original: ForeignAmount | undefined) => void;
}) {
  return original
    ? <ForeignAmountField original={original} sign={sign} className={className} onInvalid={invalid} onSave={onSave} />
    : <AmountField amount={amount} sign={sign} className={className} onInvalid={invalid} onSave={(v) => onSave(v, undefined)} />;
}

function Facts({ items }: { items: (string | null | undefined)[] }) {
  const shown = items.filter(Boolean);
  return shown.length > 0 ? <p className="px-1 text-xs text-fg-muted">{shown.join(' · ')}</p> : null;
}

/** Money that came in on top of pay: amount, category, account, date and note. */
function IncomeDetails({ extra, month, date, onClose }: { extra: ExtraIncome; month: string; date: string; onClose: () => void }) {
  const { budgets, accounts, incomeCategories, incomeCategoryOf, incomeCategoryName } = useHouseholdData();
  const categoryStyle = useCategoryStyle();
  const { current, save, remove, invalid } = useSaver({ ...extra, date: extra.date ?? date });
  const [pickingCategory, setPickingCategory] = useState(false);
  const categoryId = incomeCategoryOf(current.categoryId);
  const category = incomeCategoryName(categoryId);
  const write = (next: ExtraIncome) => saveExtra(month, budgets[month]?.extras ?? [], next);
  const change = (patch: Partial<ExtraIncome>) => save({ ...current, ...patch }, write);

  return (
    <DetailSheet
      accent={categoryStyle(category).color} icon={<CategoryIcon name={category} size="xl" />} heading={category}
      subheading={formatDayHeading(current.date)} deleteLabel={t('Delete income')} onClose={onClose}
      confirmMessage={t('Delete {amount} of {category}? This can’t be undone.', { amount: formatMKD(current.amount), category })}
      onDelete={() => void remove(() => deleteExtra(month, budgets[month]?.extras ?? [], extra.id), t('Deleted {amount} of {category}', { amount: formatMKD(current.amount), category }), onClose)}
    >
      <div className="divide-y divide-line rounded-card bg-raised/50 px-4">
        <Amount original={current.original} amount={current.amount} sign="+" className="text-success" invalid={invalid} onSave={(amount, original) => change({ amount, original })} />

        <FieldRow label={t('Category')}>
          <button type="button" onClick={() => setPickingCategory((v) => !v)} aria-expanded={pickingCategory} className="flex min-w-0 items-center gap-2 rounded-control px-2 py-1 text-fg hover:bg-raised">
            <CategoryIcon name={category} size="sm" />
            <span className="truncate">{category}</span>
            <Icon name="chevronDown" className={`size-4 shrink-0 text-fg-muted transition-transform ${pickingCategory ? 'rotate-180' : ''}`} />
          </button>
        </FieldRow>
        {pickingCategory && (
          <div className="py-4">
            <CategoryGrid
              categories={incomeCategories} selectedId={categoryId}
              onSelect={(id) => { setPickingCategory(false); if (id !== categoryId) change({ categoryId: id }); }}
            />
          </div>
        )}

        {accounts.length > 0 && (
          <FieldRow label={t('Paid into')}>
            <RowSelect
              label={t('Paid into')} value={current.accountId && accounts.some((a) => a.id === current.accountId) ? current.accountId : SHARED}
              options={[...accounts.map((a) => ({ value: a.id!, label: a.name })), { value: SHARED, label: t(SHARED_NAME) }]}
              onChange={(id) => change({ accountId: id || undefined })}
            />
          </FieldRow>
        )}

        <FieldRow label={t('Date')}>
          <DateButton value={current.date} {...monthDateBounds(month)} onChange={(d) => { if (d !== current.date) change({ date: d }); }} />
        </FieldRow>
      </div>

      <NoteField id="income-note" value={current.note} placeholder={t('What it was, e.g. Birthday')} onSave={(note) => change({ note })} />
      <Facts items={[current.addedBy && t('Added by {name}', { name: firstName(current.addedBy) ?? current.addedBy })]} />
    </DetailSheet>
  );
}

/** A month's pay into one account, or the household's pay as one sum. */
function PayDetails({ amount, accountId, month, onClose }: { amount: number; accountId?: string; month: string; onClose: () => void }) {
  const { budgets, accounts, incomeCategoryName } = useHouseholdData();
  const categoryStyle = useCategoryStyle();
  const { current, save, remove, invalid } = useSaver(amount);
  const category = incomeCategoryName(PAY_INCOME_CATEGORY);
  const into = accountNameOf(accounts, accountId);
  const budget = budgets[month] ?? {};

  return (
    <DetailSheet
      accent={categoryStyle(category).color} icon={<CategoryIcon name={category} size="xl" />} heading={category}
      subheading={t('Monthly pay, {month}', { month: formatMonthLabel(month) })} onClose={onClose}
      {...(accountId && {
        deleteLabel: t('Remove this pay'),
        confirmMessage: t('Remove {name}’s pay of {amount} from {month}?', { name: into, amount: formatMKD(current), month: formatMonthLabel(month) }),
        onDelete: () => void remove(() => savePay(month, budget, accountId, null), t('Removed {name}’s pay', { name: into }), onClose),
      })}
    >
      <div className="divide-y divide-line rounded-card bg-raised/50 px-4">
        <AmountField amount={current} sign="+" className="text-success" onInvalid={invalid} onSave={(next) => save(next, (v) => savePay(month, budget, accountId, v))} />
        <FieldRow label={t('Paid into')}><span className="px-2 text-fg">{into}</span></FieldRow>
        <FieldRow label={t('Month')}><span className="px-2 text-fg">{formatMonthLabel(month)}</span></FieldRow>
      </div>
      <p className="px-1 text-xs text-fg-muted">{t('Pay is set for each month. This changes {month} only.', { month: formatMonthLabel(month) })}</p>
    </DetailSheet>
  );
}

/** Money moved between two of the household's accounts: amount, from, to, date and note. */
function TransferDetails({ transfer, month, onClose }: { transfer: Transfer; month: string; onClose: () => void }) {
  const { budgets, accounts } = useHouseholdData();
  const notify = useToast();
  const { current, save, remove, invalid } = useSaver(transfer);
  const write = (next: Transfer) => saveTransfer(month, budgets[month]?.transfers ?? [], next);
  const change = (patch: Partial<Transfer>) => save({ ...current, ...patch }, write);
  const options = [...accounts.map((a) => ({ value: a.id!, label: a.name })), { value: SHARED, label: t(SHARED_NAME) }];
  const valueOf = (id: string | undefined) => (id && accounts.some((a) => a.id === id) ? id : SHARED);
  const route = `${accountNameOf(accounts, current.fromAccountId)} → ${accountNameOf(accounts, current.toAccountId)}`;
  function move(side: 'fromAccountId' | 'toAccountId', id: string) {
    const other = side === 'fromAccountId' ? current.toAccountId : current.fromAccountId;
    if (valueOf(other) === id) { notify(t('A transfer needs two different accounts.'), 'danger'); return; }
    change({ [side]: id || undefined });
  }

  return (
    <DetailSheet
      accent={color('transfer')} heading={t('Transfer')} subheading={`${formatDayHeading(current.date)}, ${route}`} onClose={onClose}
      icon={(
        <span aria-hidden className="inline-flex size-24 items-center justify-center rounded-full bg-transfer/15 text-transfer">
          <Icon name="transfer" className="size-11" />
        </span>
      )}
      deleteLabel={t('Delete transfer')} confirmMessage={t('Delete the transfer of {amount}, {route}? This can’t be undone.', { amount: formatMKD(current.amount), route })}
      onDelete={() => void remove(() => deleteTransfer(month, budgets[month]?.transfers ?? [], transfer.id), t('Deleted the transfer of {amount}', { amount: formatMKD(current.amount) }), onClose)}
    >
      <div className="divide-y divide-line rounded-card bg-raised/50 px-4">
        <Amount original={current.original} amount={current.amount} sign="" invalid={invalid} onSave={(amount, original) => change({ amount, original })} />
        <FieldRow label={t('From')}><RowSelect label={t('From')} value={valueOf(current.fromAccountId)} options={options} onChange={(id) => move('fromAccountId', id)} /></FieldRow>
        <FieldRow label={t('To')}><RowSelect label={t('To')} value={valueOf(current.toAccountId)} options={options} onChange={(id) => move('toAccountId', id)} /></FieldRow>
        <FieldRow label={t('Date')}>
          <DateButton value={current.date} {...monthDateBounds(month)} onChange={(d) => { if (d !== current.date) change({ date: d }); }} />
        </FieldRow>
      </div>
      <NoteField id="transfer-note" value={current.note ?? ''} placeholder={t('What it was for, e.g. Rent share')} onSave={(note) => change({ note: note || undefined })} />
      <Facts items={[current.addedBy && t('Added by {name}', { name: firstName(current.addedBy) ?? current.addedBy })]} />
    </DetailSheet>
  );
}
