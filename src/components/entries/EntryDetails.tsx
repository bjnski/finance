import { useCallback, useRef, useState } from 'react';
import type { Expense, ScheduledItem } from '@/db/types';
import { Modal, SIDE_PANEL_WIDTH } from '@/components/Modal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { IconButton } from '@/components/ui/Button';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { DateButton } from '@/components/ui/DateButton';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/toastContext';
import { amountInputClass, noteAreaClass } from '@/components/ui/field';
import { useHouseholdData } from '@/context/householdDataContext';
import { deleteExpense, setPaidFrom, updateExpense } from '@/db/expenses';
import { useScheduled } from '@/hooks/useScheduled';
import { useDismiss } from '@/hooks/useDismiss';
import { useCategoryStyle } from '@/theme/useCategoryStyle';
import { CURRENCY, formatDayHeading, formatMKD, firstName, nextMonth, ordinal, parseDenars } from '@/utils/format';
import { CategoryGrid } from './CategoryGrid';
import { FieldRow } from './FieldRow';
import { RowSelect } from './RowSelect';
import { KIND_NOTE } from './kindNote';
import { formatForeign, formatRate } from '@/utils/currency';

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
  const { categories, categoryName, graph, kindOf, accounts } = useHouseholdData();
  const categoryStyle = useCategoryStyle();
  const { items: schedule, addItem, updateItem } = useScheduled();
  const notify = useToast();
  // What's shown follows what was saved, without waiting for the list to reload.
  const [current, setCurrent] = useState(entry);
  const [amount, setAmount] = useState(String(entry.amount));
  const [note, setNote] = useState(entry.description);
  const [pickingCategory, setPickingCategory] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useDismiss(menu, useCallback(() => setMenuOpen(false), []), menuOpen);

  const category = categoryName(current.categoryId);
  const kindNote = KIND_NOTE[kindOf(current)];
  const shop = current.shopId ? graph.nodes.get(current.shopId) : undefined;
  const chain = shop ? graph.chainOf(shop.id) : undefined;
  const repeating = scheduleOf(schedule, current);
  const day = Number(current.date.slice(8, 10));

  const fail = (err: unknown) => {
    console.error('Failed to save the entry', err);
    notify('Couldn’t save. Check the connection and try again.', 'danger');
  };
  function save(patch: Partial<Pick<Expense, 'amount' | 'categoryId' | 'date' | 'description'>>) {
    const before = current;
    // A new amount in denars no longer matches what was paid in another currency.
    const dropsOriginal = patch.amount !== undefined && !!current.original;
    setCurrent({ ...current, ...patch, ...(patch.date ? { month: patch.date.slice(0, 7) } : {}), ...(dropsOriginal ? { original: undefined } : {}) });
    updateExpense(entry.id!, dropsOriginal ? { ...patch, original: null } : patch).then(() => notify('Saved')).catch((err) => { setCurrent(before); fail(err); });
  }

  function saveAmount() {
    const v = parseDenars(amount);
    if (v === null || v <= 0) { setAmount(String(current.amount)); notify('Enter an amount above zero.', 'danger'); return; }
    if (v !== current.amount) save({ amount: v });
  }
  function saveNote() {
    if (note.trim() !== current.description) save({ description: note.trim() });
  }
  function savePaidFrom(accountId: string) {
    const before = current;
    setCurrent({ ...current, accountId: accountId || undefined });
    setPaidFrom([{ id: entry.id!, accountId: accountId || null }]).then(() => notify('Saved')).catch((err) => { setCurrent(before); fail(err); });
  }
  function saveRepeat(choice: Repeat) {
    if (choice === 'monthly' && !repeating) {
      addItem({
        kind: 'expense', amount: current.amount, description: current.description, categoryId: current.categoryId,
        ...(current.accountId ? { accountId: current.accountId } : {}),
        dayOfMonth: day, startMonth: nextMonth(current.month),
      }).then(() => notify(`Scheduled every month on the ${ordinal(day)}`)).catch(fail);
    }
    if (choice === 'none' && repeating) {
      const { id, createdAt: _createdAt, ...rest } = repeating;
      updateItem(id!, { ...rest, endMonth: current.month }).then(() => notify('Stopped repeating after this month')).catch(fail);
    }
  }

  async function remove() {
    try {
      await deleteExpense(entry.id!);
      notify(`Deleted ${formatMKD(current.amount)} from ${category}`);
      onClose();
    } catch (err) {
      console.error('Failed to delete entry', err);
      notify('Couldn’t delete the entry', 'danger');
    }
  }

  const who = firstName(current.createdByName);
  const facts = [
    shop ? `At ${chain ? `${shop.label}, ${chain.label}` : shop.label}` : null,
    who ? `Added by ${who}` : null,
    current.bankRef ? 'Matched to the bank statement' : null,
  ].filter(Boolean);

  return (
    <>
      <Modal
        title="Transaction detail" onClose={onClose} placement="side" maxWidth={SIDE_PANEL_WIDTH} accent={categoryStyle(category).color}
        actions={(
          <div ref={menu} className="relative">
            <IconButton icon="more" label="More actions" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} className="size-9 text-fg [&_svg]:size-6 [&_svg]:stroke-[3]" />
            {menuOpen && (
              <div role="menu" className="absolute top-full right-0 z-10 mt-1 w-44 rounded-control border border-line-strong bg-raised p-1 shadow-pop">
                <button
                  type="button" role="menuitem" onClick={() => { setMenuOpen(false); setConfirmDelete(true); }}
                  className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm text-danger hover:bg-line-strong"
                >
                  <Icon name="trash" className="size-4" /> Delete entry
                </button>
              </div>
            )}
          </div>
        )}
      >
        <div className="space-y-3 px-5 pb-6 sm:px-6">
          <div className="flex flex-col items-center pb-3 text-center">
            <CategoryIcon name={category} size="xl" />
            <p className="mt-3 text-lg font-semibold text-fg">{category}</p>
            <p className="text-sm text-fg-muted first-letter:uppercase">
              {formatDayHeading(current.date)}{kindNote ? `, ${kindNote}` : ''}
            </p>
          </div>

          <div className="divide-y divide-line rounded-card bg-raised/50 px-4">
            <label className="flex items-center gap-2 py-4">
              <span className="sr-only">Amount in denars</span>
              <span aria-hidden className="text-display font-semibold leading-none text-fg">−</span>
              <input
                type="number" inputMode="decimal" min="1" step="1" value={amount}
                onChange={(e) => setAmount(e.target.value)} onBlur={saveAmount}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setAmount(String(current.amount)); }}
                className={`${amountInputClass} min-w-0 flex-1`}
              />
              <span className="text-lg text-fg-muted">{CURRENCY}</span>
            </label>
            {current.original && (
              <p className="money pb-3 text-sm text-fg-muted">
                Paid {formatForeign(current.original)} at {formatRate(current.original)}. Changing the amount keeps only the denars.
              </p>
            )}

            <FieldRow label="Category">
              <button type="button" onClick={() => setPickingCategory((v) => !v)} aria-expanded={pickingCategory} className="flex min-w-0 items-center gap-2 rounded-control px-2 py-1 text-fg hover:bg-raised">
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
              <FieldRow label="Paid from">
                <RowSelect
                  label="Paid from" value={current.accountId && accounts.some((a) => a.id === current.accountId) ? current.accountId : SHARED}
                  options={[...accounts.map((a) => ({ value: a.id!, label: a.name })), { value: SHARED, label: 'Shared' }]}
                  onChange={savePaidFrom}
                />
              </FieldRow>
            )}

            <FieldRow label="Date">
              <DateButton value={current.date} onChange={(date) => { if (date !== current.date) save({ date }); }} />
            </FieldRow>

            <FieldRow label="Repeat">
              <RowSelect<Repeat>
                label="Repeat" value={repeating ? 'monthly' : 'none'}
                options={[{ value: 'none', label: 'No recurrence' }, { value: 'monthly', label: `Every month on the ${ordinal(day)}` }]}
                onChange={saveRepeat}
              />
            </FieldRow>
          </div>

          <div className="rounded-card bg-raised/50 p-1">
            <label htmlFor="entry-note" className="sr-only">Note</label>
            <textarea
              id="entry-note" value={note} onChange={(e) => setNote(e.target.value)} onBlur={saveNote} rows={3} maxLength={200}
              placeholder="Add a note, e.g. Ramstore" className={`${noteAreaClass} min-h-20`}
            />
          </div>

          {facts.length > 0 && <p className="px-1 text-xs text-fg-muted">{facts.join(' · ')}</p>}
        </div>
      </Modal>

      {confirmDelete && (
        <ConfirmDialog
          message={`Delete ${formatMKD(current.amount)}${current.description ? ` at ${current.description}` : ''}? This can’t be undone.`}
          confirmLabel="Delete" onConfirm={() => { setConfirmDelete(false); void remove(); }} onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
