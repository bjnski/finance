import { useState } from 'react';
import type { ScheduledItem } from '@/db/types';
import type { ScheduledInput } from '@/hooks/useScheduled';
import { useHouseholdData } from '@/context/householdDataContext';
import { parseDenars } from '@/utils/format';
import { Modal } from '@/components/Modal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { MoneyField } from '@/components/ui/MoneyField';
import { AccountChoice } from '@/components/ui/AccountChoice';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Icon } from '@/components/ui/Icon';
import { CategoryGrid } from '@/components/entries/CategoryGrid';
import { inputClass, labelClass } from '@/components/ui/field';

const KINDS: { value: ScheduledItem['kind']; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
];
const MAX_DAY = 31;
const MAX_DESCRIPTION = 100;

// Adds or edits a recurring payment or income. Saving an existing one changes
// it from its start month on; earlier months stay as they were recorded.
export function ScheduleForm({ initial, isNew, onSave, onDelete, onClose }: {
  initial: Partial<ScheduledInput> & Pick<ScheduledInput, 'startMonth'>;
  isNew: boolean;
  onSave: (input: ScheduledInput) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}) {
  const { categories, accounts } = useHouseholdData();
  const [kind, setKind] = useState<ScheduledItem['kind']>(initial.kind ?? 'expense');
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const [description, setDescription] = useState(initial.description ?? '');
  const [categoryId, setCategoryId] = useState(initial.categoryId ?? '');
  const [pickingCategory, setPickingCategory] = useState(!initial.categoryId);
  // Spending categories first, then savings ones: a standing order into savings is a recurring payment too.
  const ordered = [...categories.filter((c) => c.kind !== 'savings'), ...categories.filter((c) => c.kind === 'savings')];
  const selected = categories.find((c) => c.id === categoryId);
  const [accountId, setAccountId] = useState(initial.accountId ?? '');
  const [day, setDay] = useState(initial.dayOfMonth ? String(initial.dayOfMonth) : '');
  const [startMonth, setStartMonth] = useState(initial.startMonth);
  const [endMonth, setEndMonth] = useState(initial.endMonth ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseDenars(amount);
    const dayOfMonth = Number(day);
    if (!value) { setError('Enter the amount in denars.'); return; }
    if (!description.trim()) { setError(kind === 'income' ? 'Say what it is, e.g. Salary.' : 'Say what it is, e.g. Rent.'); return; }
    if (kind === 'expense' && !categoryId) { setError('Pick a category.'); return; }
    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > MAX_DAY) { setError(`Pick a day from 1 to ${MAX_DAY}.`); return; }
    if (!startMonth) { setError('Pick the month it starts.'); return; }
    if (endMonth && endMonth < startMonth) { setError('It can’t end before it starts.'); return; }
    setSaving(true);
    try {
      await onSave({
        kind,
        amount: value,
        description: description.trim(),
        categoryId: kind === 'expense' ? categoryId : undefined,
        accountId: accountId || undefined,
        dayOfMonth,
        startMonth,
        endMonth: endMonth || undefined,
      });
      onClose();
    } catch (err) {
      console.error('Failed to save the scheduled item', err);
      setError('Couldn’t save. Check the connection and try again.');
      setSaving(false);
    }
  }

  return (
    <>
      <Modal title={isNew ? 'New recurring payment' : 'Recurring payment'} onClose={onClose} maxWidth="max-w-md">
        <form onSubmit={submit} className="space-y-4 px-5 pb-6 sm:px-6">
          <Segmented options={KINDS} value={kind} onChange={setKind} label="Kind" />
          <div className="grid gap-3 sm:grid-cols-2">
            <MoneyField label="Amount" value={amount} onChange={setAmount} autoFocus={isNew} />
            <label className="block"><span className={labelClass}>Day of the month</span>
              <input type="number" inputMode="numeric" min="1" max={MAX_DAY} step="1" value={day} onChange={(e) => setDay(e.target.value)} placeholder="e.g. 5" className={inputClass} />
            </label>
          </div>
          <label className="block"><span className={labelClass}>What is it</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={MAX_DESCRIPTION} placeholder={kind === 'income' ? 'e.g. Salary' : 'e.g. Rent'} className={inputClass} />
          </label>
          {kind === 'expense' && (
            <div>
              <span className={labelClass}>Category</span>
              <button
                type="button" onClick={() => setPickingCategory((v) => !v)} aria-expanded={pickingCategory}
                className={`${inputClass} flex items-center gap-2 text-left`}
              >
                {selected ? <><CategoryIcon name={selected.name} size="sm" /><span className="truncate">{selected.name}</span></> : <span className="text-fg-muted">Select category</span>}
                <Icon name="chevronDown" className={`ml-auto size-4 shrink-0 text-fg-muted transition-transform ${pickingCategory ? 'rotate-180' : ''}`} />
              </button>
              {pickingCategory && (
                <div className="pt-4">
                  <CategoryGrid categories={ordered} selectedId={categoryId} onSelect={(id) => { setCategoryId(id); setPickingCategory(false); }} />
                </div>
              )}
            </div>
          )}
          {accounts.length > 0 && (
            <div>
              <span className={labelClass}>{kind === 'income' ? 'Paid into' : 'Paid from'}</span>
              <AccountChoice accounts={accounts} value={accountId} onChange={setAccountId} allowShared />
            </div>
          )}
          {/* Month boxes have a wide built-in size on iPhones: side by side only where there's room. */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-0"><span className={labelClass}>From</span>
              <input type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} className={`${inputClass} min-w-0 appearance-none text-left`} />
            </label>
            <label className="block min-w-0"><span className={labelClass}>Until (optional)</span>
              <input type="month" value={endMonth} min={startMonth} onChange={(e) => setEndMonth(e.target.value)} className={`${inputClass} min-w-0 appearance-none text-left`} />
            </label>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Add' : 'Save'}</Button>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            {onDelete && <Button variant="ghost" onClick={() => setConfirmDelete(true)} className="ml-auto text-danger">Delete</Button>}
          </div>
        </form>
      </Modal>
      {confirmDelete && onDelete && (
        <ConfirmDialog
          message={`Stop scheduling “${description || 'this payment'}”? Entries already recorded stay.`}
          confirmLabel="Delete"
          onConfirm={() => { setConfirmDelete(false); onDelete().then(onClose, (err) => { console.error('Failed to delete', err); setError('Couldn’t delete. Try again.'); }); }}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
