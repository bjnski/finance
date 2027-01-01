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
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Icon } from '@/components/ui/Icon';
import { CategoryGrid } from '@/components/entries/CategoryGrid';
import { inputClass, labelClass, selectClass } from '@/components/ui/field';
import { t, tx } from '@/i18n/t';

const KINDS: { value: ScheduledItem['kind']; label: string }[] = [
  { value: 'expense', label: tx('Expense') },
  { value: 'income', label: tx('Income') },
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
    if (!value) { setError(t('Enter the amount in denars.')); return; }
    if (!description.trim()) { setError(kind === 'income' ? t('Say what it is, e.g. Salary.') : t('Say what it is, e.g. Rent.')); return; }
    if (kind === 'expense' && !categoryId) { setError(t('Pick a category.')); return; }
    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > MAX_DAY) { setError(t('Pick a day from 1 to {max}.', { max: MAX_DAY })); return; }
    if (!startMonth) { setError(t('Pick the month it starts.')); return; }
    if (endMonth && endMonth < startMonth) { setError(t('It can’t end before it starts.')); return; }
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
      setError(t('Couldn’t save. Check the connection and try again.'));
      setSaving(false);
    }
  }

  return (
    <>
      <Modal title={isNew ? t('New recurring payment') : t('Recurring payment')} onClose={onClose} maxWidth="max-w-md">
        <form onSubmit={submit} className="space-y-4 px-5 pb-6 sm:px-6">
          <Segmented options={KINDS} value={kind} onChange={setKind} label={t('Kind')} />
          <div className="grid gap-3 sm:grid-cols-2">
            <MoneyField label={t('Amount')} value={amount} onChange={setAmount} autoFocus={isNew} />
            <label className="block"><span className={labelClass}>{t('Day of the month')}</span>
              <input type="number" inputMode="numeric" min="1" max={MAX_DAY} step="1" value={day} onChange={(e) => setDay(e.target.value)} placeholder={t('e.g. 5')} className={inputClass} />
            </label>
          </div>
          <label className="block"><span className={labelClass}>{t('What is it')}</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={MAX_DESCRIPTION} placeholder={kind === 'income' ? t('e.g. Salary') : t('e.g. Rent')} className={inputClass} />
          </label>
          {kind === 'expense' && (
            <div>
              <span className={labelClass}>{t('Category')}</span>
              <button
                type="button" onClick={() => setPickingCategory((v) => !v)} aria-expanded={pickingCategory}
                className={`${inputClass} flex items-center gap-2 text-left`}
              >
                {selected ? <><CategoryIcon name={selected.name} size="sm" /><span className="truncate">{selected.name}</span></> : <span className="text-fg-muted">{t('Select category')}</span>}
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
            <label className="block">
              <span className={labelClass}>{kind === 'income' ? t('Paid into') : t('Paid from')}</span>
              <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={`${selectClass} w-full`}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                <option value="">{t('Shared')}</option>
              </select>
            </label>
          )}
          {/* Month boxes have a wide built-in size on iPhones: side by side only where there's room. */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-0"><span className={labelClass}>{t('From')}</span>
              <input type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} className={`${inputClass} min-w-0 appearance-none text-left`} />
            </label>
            <label className="block min-w-0"><span className={labelClass}>{t('Until (optional)')}</span>
              <input type="month" value={endMonth} min={startMonth} onChange={(e) => setEndMonth(e.target.value)} className={`${inputClass} min-w-0 appearance-none text-left`} />
            </label>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={saving}>{saving ? t('Saving…') : isNew ? t('Add') : t('Save')}</Button>
            <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
            {onDelete && <Button variant="ghost" onClick={() => setConfirmDelete(true)} className="ml-auto text-danger">{t('Delete')}</Button>}
          </div>
        </form>
      </Modal>
      {confirmDelete && onDelete && (
        <ConfirmDialog
          message={t('Stop scheduling “{name}”? Entries already recorded stay.', { name: description || t('this payment') })}
          confirmLabel={t('Delete')}
          onConfirm={() => { setConfirmDelete(false); onDelete().then(onClose, (err) => { console.error('Failed to delete', err); setError(t('Couldn’t delete. Try again.')); }); }}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
