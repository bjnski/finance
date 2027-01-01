import { useState } from 'react';
import type { Expense, ScheduledItem } from '@/db/types';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { DateButton } from '@/components/ui/DateButton';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/toastContext';
import { noteAreaClass } from '@/components/ui/field';
import { useHouseholdData } from '@/context/householdDataContext';
import { deleteExpense, setPaidFrom, updateExpense } from '@/db/expenses';
import { useScheduled } from '@/hooks/useScheduled';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { formatDayHeading, formatMKD, firstName, nextMonth, ordinal } from '@/utils/format';
import { AmountField, ForeignAmountField } from './AmountField';
import { AMOUNT_LOOK } from './amountLook';
import { CategoryGrid } from './CategoryGrid';
import { DetailSheet } from './DetailSheet';
import { FieldRow } from './FieldRow';
import { RowSelect } from './RowSelect';
import { KIND_NOTE } from './kindNote';
import { t } from '@/i18n/t';

type Repeat = 'none' | 'monthly';
const SHARED = '';

/** A monthly schedule this entry belongs to: same category and memo, still running in its month. */
const scheduleOf = (items: ScheduledItem[] | undefined, e: Expense) =>
  items?.find((i) => i.kind === 'expense' && i.categoryId === e.categoryId && i.description === e.description
    && i.startMonth <= nextMonth(e.month) && (!i.endMonth || i.endMonth >= e.month));

// One entry, every part of it editable where it's shown: amount, category,
// who paid, date, whether it repeats monthly, and the note. Each change is
// saved as it's made.
export function EntryDetails({ entry, onClose }: { entry: Expense; onClose: () => void }) {
  const { categories, categoryName, graph, kindOf, accounts, savingsAccounts } = useHouseholdData();
  const categoryStyle = useCategoryStyle();
  const { items: schedule, addItem, updateItem } = useScheduled();
  const notify = useToast();
  // What's shown follows what was saved, without waiting for the list to reload.
  const [current, setCurrent] = useState(entry);
  const [note, setNote] = useState(entry.description);
  const [pickingCategory, setPickingCategory] = useState(false);

  const category = categoryName(current.categoryId);
  const kind = kindOf(current);
  const kindNote = KIND_NOTE[kind];
  const look = AMOUNT_LOOK[kind];
  const shop = current.shopId ? graph.nodes.get(current.shopId) : undefined;
  const chain = shop ? graph.chainOf(shop.id) : undefined;
  const repeating = scheduleOf(schedule, current);
  const day = Number(current.date.slice(8, 10));

  const fail = (err: unknown) => {
    console.error('Failed to save the entry', err);
    notify(t('Couldn’t save. Check the connection and try again.'), 'danger');
  };
  function save(patch: Partial<Pick<Expense, 'amount' | 'categoryId' | 'date' | 'description' | 'original'>>) {
    const before = current;
    // A new amount in denars no longer matches what was paid in another currency.
    const dropsOriginal = patch.amount !== undefined && !patch.original && !!current.original;
    setCurrent({ ...current, ...patch, ...(patch.date ? { month: patch.date.slice(0, 7) } : {}), ...(dropsOriginal ? { original: undefined } : {}) });
    updateExpense(entry.id!, dropsOriginal ? { ...patch, original: null } : patch).then(() => notify(t('Saved'))).catch((err) => { setCurrent(before); fail(err); });
  }

  function saveNote() {
    if (note.trim() !== current.description) save({ description: note.trim() });
  }
  function savePaidFrom(accountId: string) {
    const before = current;
    setCurrent({ ...current, accountId: accountId || undefined });
    setPaidFrom([{ id: entry.id!, accountId: accountId || null }]).then(() => notify(t('Saved'))).catch((err) => { setCurrent(before); fail(err); });
  }
  function saveSavingsAccount(id: string) {
    const before = current;
    setCurrent({ ...current, savingsAccountId: id || undefined });
    updateExpense(entry.id!, { savingsAccountId: id || null }).then(() => notify(t('Saved'))).catch((err) => { setCurrent(before); fail(err); });
  }
  function saveRepeat(choice: Repeat) {
    if (choice === 'monthly' && !repeating) {
      addItem({
        kind: 'expense', amount: current.amount, description: current.description, categoryId: current.categoryId,
        ...(current.accountId ? { accountId: current.accountId } : {}),
        dayOfMonth: day, startMonth: nextMonth(current.month),
      }).then(() => notify(t('Scheduled every month on the {day}', { day: ordinal(day) }))).catch(fail);
    }
    if (choice === 'none' && repeating) {
      const { id, createdAt: _createdAt, ...rest } = repeating;
      updateItem(id!, { ...rest, endMonth: current.month }).then(() => notify(t('Stopped repeating after this month'))).catch(fail);
    }
  }

  async function remove() {
    try {
      await deleteExpense(entry.id!);
      notify(t('Deleted {amount} from {category}', { amount: formatMKD(current.amount), category }));
      onClose();
    } catch (err) {
      console.error('Failed to delete entry', err);
      notify(t('Couldn’t delete the entry'), 'danger');
    }
  }

  const who = firstName(current.createdByName);
  const facts = [
    shop ? t('At {shop}', { shop: chain ? `${shop.label}, ${chain.label}` : shop.label }) : null,
    who ? t('Added by {name}', { name: who }) : null,
    current.bankRef ? t('Matched to the bank statement') : null,
  ].filter(Boolean);

  return (
    <DetailSheet
      accent={categoryStyle(category).color} icon={<CategoryIcon name={category} size="xl" />} heading={category}
      subheading={`${formatDayHeading(current.date)}${kindNote ? `, ${t(kindNote)}` : ''}`}
      deleteLabel={t('Delete entry')} onDelete={() => void remove()} onClose={onClose}
      confirmMessage={current.description
        ? t('Delete {amount} at {description}? This can’t be undone.', { amount: formatMKD(current.amount), description: current.description })
        : t('Delete {amount}? This can’t be undone.', { amount: formatMKD(current.amount) })}
    >
          <div className="divide-y divide-line rounded-card bg-raised/50 px-4">
            {current.original ? (
              <ForeignAmountField original={current.original} sign={look.sign} className={look.className} onSave={(amount, original) => save({ amount, original })} onInvalid={() => notify(t('Enter an amount and rate above zero.'), 'danger')} />
            ) : (
              <AmountField amount={current.amount} sign={look.sign} className={look.className} onSave={(v) => save({ amount: v })} onInvalid={() => notify(t('Enter an amount above zero.'), 'danger')} />
            )}

            <FieldRow label={t('Category')}>
              <button type="button" onClick={() => setPickingCategory((v) => !v)} aria-expanded={pickingCategory} className="flex min-w-0 items-center gap-2 rounded-control px-2 py-1 text-fg hover:bg-hover">
                <CategoryIcon name={category} size="sm" />
                <span className="truncate">{category}</span>
                <Icon name="chevronDown" className={`size-4 shrink-0 text-fg-muted transition-transform ${pickingCategory ? 'rotate-180' : ''}`} />
              </button>
            </FieldRow>
            {pickingCategory && (
              <div className="py-4">
                <CategoryGrid
                  categories={categories} selectedId={current.categoryId}
                  onSelect={(id) => { setPickingCategory(false); if (id !== current.categoryId) save({ categoryId: id }); }}
                />
              </div>
            )}

            {accounts.length > 0 && (
              <FieldRow label={t('Paid from')}>
                <RowSelect
                  label={t('Paid from')} value={current.accountId && accounts.some((a) => a.id === current.accountId) ? current.accountId : SHARED}
                  options={[...accounts.map((a) => ({ value: a.id!, label: a.name })), { value: SHARED, label: t('Shared') }]}
                  onChange={savePaidFrom}
                />
              </FieldRow>
            )}

            {(kind === 'saved' || kind === 'invested') && savingsAccounts.length > 0 && (
              <FieldRow label={t('Saved into')}>
                <RowSelect
                  label={t('Saved into')}
                  value={current.savingsAccountId && savingsAccounts.some((a) => a.id === current.savingsAccountId) ? current.savingsAccountId : ''}
                  options={[...savingsAccounts.map((a) => ({ value: a.id!, label: a.name })), { value: '', label: t('Not in a savings account') }]}
                  onChange={saveSavingsAccount}
                />
              </FieldRow>
            )}

            <FieldRow label={t('Date')}>
              <DateButton value={current.date} onChange={(date) => { if (date !== current.date) save({ date }); }} />
            </FieldRow>

            <FieldRow label={t('Repeat')}>
              <RowSelect<Repeat>
                label={t('Repeat')} value={repeating ? 'monthly' : 'none'}
                options={[{ value: 'none', label: t('No recurrence') }, { value: 'monthly', label: t('Every month on the {day}', { day: ordinal(day) }) }]}
                onChange={saveRepeat}
              />
            </FieldRow>
          </div>

          <div className="rounded-card bg-raised/50 p-1">
            <label htmlFor="entry-note" className="sr-only">{t('Note')}</label>
            <textarea
              id="entry-note" value={note} onChange={(e) => setNote(e.target.value)} onBlur={saveNote} rows={3} maxLength={200}
              placeholder={t('Add a note, e.g. Ramstore')} className={`${noteAreaClass} min-h-20`}
            />
          </div>

          {facts.length > 0 && <p className="px-1 text-xs text-fg-muted">{facts.join(' · ')}</p>}
    </DetailSheet>
  );
}
