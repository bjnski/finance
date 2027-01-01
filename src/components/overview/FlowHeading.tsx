import { formatMonthLabel } from '@/utils/format';
import { BigAmount } from '@/components/ui/BigAmount';
import { FlowChip } from '@/components/ui/FlowChip';
import { Icon } from '@/components/ui/Icon';
import type { MonthFlow } from '@/utils/cashflow';
import { t } from '@/i18n/t';

// The cash flow figures: what's left of the money in, and in and spent. When
// a month is picked on the chart, its name and a × to let it go sit beside.
export function FlowHeading({ shown, selected, onClear, stacked = false, labelOf = formatMonthLabel }: {
  shown: Pick<MonthFlow, 'in' | 'out'>;
  selected: string | null;
  /** The name of what's picked: a month, or a week. */
  labelOf?: (key: string) => string;
  onClear: () => void;
  /** In and spent in a column on the right (phones), rather than underneath. */
  stacked?: boolean;
}) {
  const pick = selected && (
    <button type="button" onClick={onClear} aria-label={t('Back to this month (showing {month})', { month: labelOf(selected) })}
      className="inline-flex items-center gap-1 rounded-full bg-raised px-2.5 py-1 text-sm font-medium text-fg hover:bg-line">
      {labelOf(selected)} <Icon name="close" className="size-3.5" />
    </button>
  );
  const chips = (
    <>
      <FlowChip direction="in" label={t('In')} amount={shown.in} />
      <FlowChip direction="out" label={t('Spent')} amount={shown.out} />
    </>
  );
  return stacked ? (
    <div className="flex items-start justify-between gap-3">
      <div>
        <BigAmount amount={shown.in - shown.out} />
        <div className="mt-2">{pick}</div>
      </div>
      <div className="flex flex-col items-end gap-1.5 pt-1">{chips}</div>
    </div>
  ) : (
    <div>
      <div className="flex flex-wrap items-center gap-3"><BigAmount amount={shown.in - shown.out} />{pick}</div>
      <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2">{chips}</div>
    </div>
  );
}
