import { currentMonth, formatMKD } from '@/utils/format';
import { IconButton } from '@/components/ui/Button';
import { Stat } from '@/components/ui/Stat';
import { t } from '@/i18n/t';

/** ‹ 2026 ›, with no way into years that haven't started. */
export function YearSwitcher({ year, onChange }: { year: number; onChange: (year: number) => void }) {
  const lastYear = Number(currentMonth().slice(0, 4));
  return (
    <span className="flex items-center gap-1">
      <IconButton icon="chevronLeft" label={t('Previous year')} onClick={() => onChange(year - 1)} className="size-8" />
      <span className="fig min-w-12 text-center text-sm font-semibold text-fg">{year}</span>
      <IconButton icon="chevronRight" label={t('Next year')} onClick={() => onChange(year + 1)} disabled={year >= lastYear} className="size-8" />
    </span>
  );
}

/** Income, spent, and what's left of the income (or how far over it went). */
export function InOutStats({ income, spent }: { income: number; spent: number }) {
  const kept = income - spent;
  return (
    <div className="grid grid-cols-3 gap-3">
      <Stat label={t('Income')} value={formatMKD(income)} />
      <Stat label={t('Spent')} value={formatMKD(spent)} />
      <Stat
        label={kept < 0 ? t('Overspent') : t('Not spent')} value={formatMKD(Math.abs(kept))} tone={kept < 0 ? 'danger' : 'success'}
        sub={income > 0 ? t('{pct} of income', { pct: `${Math.round((Math.abs(kept) / income) * 100)}%` }) : undefined}
      />
    </div>
  );
}

export function Fact({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className="fig font-semibold text-fg">{value}</dd>
      <dd className="money text-xs text-fg-muted">{note}</dd>
    </div>
  );
}
