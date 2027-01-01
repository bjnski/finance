import type { ScheduleSummary } from '@/utils/schedule';
import { FlowChip } from '@/components/ui/FlowChip';
import { CURRENCY, formatMKD, formatNumber } from '@/utils/format';
import { t } from '@/i18n/t';

// The month's scheduled money in against money out, and how much of it is
// already in the books.
export function MonthSchedule({ summary, title }: { summary: ScheduleSummary; title: string }) {
  const { net, income, expenses, recorded, outstanding } = summary;
  return (
    <div>
      <h2 className="section-title">{title}</h2>
      <p className={`fig mt-2 text-figure font-bold leading-none tracking-[-0.02em] ${net < 0 ? 'text-danger' : 'text-fg'}`}>
        {net < 0 ? '−' : ''}{formatNumber(Math.abs(net))}<span className="ml-1.5 text-base font-semibold text-fg-muted">{CURRENCY}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        <FlowChip direction="in" label={t('Coming in')} amount={income} />
        <FlowChip direction="out" label={t('Going out')} amount={expenses} />
      </div>
      {(recorded > 0 || outstanding > 0) && (
        <dl className="mt-5 space-y-1.5 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-fg-muted">{t('Recorded')}</dt><dd className="fig text-fg">{formatMKD(recorded)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-fg-muted">{t('Still to record')}</dt><dd className="fig text-fg">{formatMKD(outstanding)}</dd></div>
        </dl>
      )}
    </div>
  );
}

