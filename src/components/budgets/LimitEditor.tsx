import { useState } from 'react';
import type { Category } from '@/db/types';
import { useCategories } from '@/hooks/useCategories';
import { categoryLimit, limitSetting, type LimitSetting } from '@/utils/budget';
import { CURRENCY, formatMKD, formatMonthLabel, parseDecimal } from '@/utils/format';
import { Modal } from '@/components/Modal';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { amountInputClass } from '@/components/ui/field';
import { t, tx } from '@/i18n/t';

type Kind = LimitSetting['kind'];
const KINDS: { value: Kind; label: string }[] = [
  { value: 'amount', label: tx('Amount') },
  { value: 'percent', label: tx('% of budget') },
];

// Sets a category's monthly limit as a fixed amount or as a share of what
// there is to spend. A share follows the budget: it grows with a bonus month.
export function LimitEditor({ category, month, spendable, onClose }: {
  category: Category;
  month: string;
  spendable?: number; // what there is to spend in `month`, if it has a budget
  onClose: () => void;
}) {
  const { setCategoryLimit } = useCategories();
  const current = limitSetting(category);
  const [kind, setKind] = useState<Kind>(current?.kind ?? 'amount');
  const [value, setValue] = useState(current ? String(current.kind === 'amount' ? current.amount : current.percent) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const number = parseDecimal(value) ?? NaN;
  const valid = !isNaN(number) && number > 0;
  const setting: LimitSetting | null = !valid ? null : kind === 'amount' ? { kind, amount: Math.round(number) } : { kind, percent: Math.round(number * 10) / 10 };
  const inDenars = setting ? categoryLimit(setting.kind === 'amount' ? { monthlyLimit: setting.amount } : { limitPercent: setting.percent }, spendable) : undefined;
  const monthName = formatMonthLabel(month).split(' ')[0];

  function switchKind(next: Kind) {
    // Carry the figure across, so switching shows the same limit the other way.
    if (valid && spendable) {
      setValue(next === 'percent' ? String(Math.round((number / spendable) * 1000) / 10) : String(Math.round((spendable * number) / 100)));
    }
    setKind(next);
    setError('');
  }

  async function save(next: LimitSetting | null) {
    if (next?.kind === 'percent' && next.percent > 100) { setError(t('A share can be at most 100%.')); return; }
    if (next?.kind === 'amount' && spendable !== undefined && next.amount > spendable) {
      setError(t('That’s more than the {amount} there is to spend in {month}.', { amount: formatMKD(spendable), month: monthName }));
      return;
    }
    setSaving(true);
    try {
      await setCategoryLimit(category.id!, next);
      onClose();
    } catch (err) {
      console.error('Failed to save the limit', err);
      setError(t('Couldn’t save the limit. Try again.'));
      setSaving(false);
    }
  }

  return (
    <Modal title={t('Monthly limit')} onClose={onClose} maxWidth="max-w-sm">
      <form
        className="space-y-5 px-5 pb-6 sm:px-6"
        onSubmit={(e) => { e.preventDefault(); if (setting) save(setting); else setError(kind === 'amount' ? t('Enter the limit in denars.') : t('Enter a percentage.')); }}
      >
        <div className="flex items-center gap-3">
          <CategoryIcon name={category.name} />
          <span className="font-semibold">{category.name}</span>
        </div>

        <Segmented label={t('Limit as')} options={KINDS} value={kind} onChange={switchKind} />

        <div>
          <label htmlFor="limit-value" className="sr-only">{kind === 'amount' ? t('Limit in {currency}', { currency: CURRENCY }) : t('Share of the budget in percent')}</label>
          <div className="flex items-baseline gap-2 border-b-2 border-accent pb-1">
            <input
              id="limit-value" type="text" inputMode="decimal" autoComplete="off" autoFocus
              value={value} onChange={(e) => { setValue(e.target.value); setError(''); }} placeholder="0"
              className={amountInputClass}
            />
            <span className="text-lg font-semibold text-fg-muted">{kind === 'amount' ? CURRENCY : '%'}</span>
          </div>
          <p className="money mt-2 text-sm text-fg-muted">
            {spendable === undefined
              ? t('{month} has no budget yet, so a share can’t be worked out.', { month: monthName })
              : !setting ? t('Of {amount} to spend in {month}.', { amount: formatMKD(spendable), month: monthName })
              : kind === 'amount' ? t('That’s {percent}% of the {amount} to spend in {month}.', { percent: Math.round((setting.kind === 'amount' ? setting.amount / spendable : 0) * 1000) / 10, amount: formatMKD(spendable), month: monthName })
              : t('That’s {amount} in {month}. It follows the budget each month.', { amount: formatMKD(inDenars ?? 0), month: monthName })}
          </p>
          {error && <p className="money mt-2 text-sm text-danger">{error}</p>}
        </div>

        <div className="flex items-center gap-2">
          <Button type="submit" disabled={saving}>{t('Save limit')}</Button>
          {current && <Button variant="ghost" disabled={saving} onClick={() => save(null)}>{t('Remove limit')}</Button>}
          <Button variant="ghost" className="ml-auto" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Modal>
  );
}
