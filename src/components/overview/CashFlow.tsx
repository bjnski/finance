import { formatMKD, formatMonthHeading } from '@/utils/format';
import { Icon } from '@/components/ui/Icon';
import { Panel } from '@/components/ui/Panel';
import { FlowHeading } from './FlowHeading';
import { MonthsChart } from './MonthsChart';
import { useCashFlow, weekTick, weekTitle } from './useCashFlow';
import { t } from '@/i18n/t';

// Money in against money spent in the month, week by week. A week picked on
// the chart shows its own figures.
export function CashFlow({ month, invested, onOpen, onShowInvested }: {
  month: string;
  invested: number; // paid to "not spending" shops this month: shown, not counted
  onOpen: () => void;
  /** Lists those payments. */
  onShowInvested: () => void;
}) {
  const { data, selected, shown, current, select } = useCashFlow(month);
  return (
    <Panel title={t('Cash flow')} subtitle={formatMonthHeading(month)} onOpen={onOpen} openLabel={t('Open Cash flow')}>
      <FlowHeading shown={shown} selected={selected} onClear={() => select(null)} labelOf={weekTitle} />
      <div className="mt-4"><MonthsChart data={data} month={current} selected={selected} onSelect={select} tickLabel={weekTick} titleOf={weekTitle} /></div>
      <div className="mt-2 flex justify-center gap-5 text-sm text-fg-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-accent" />{t('In')}</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-danger" />{t('Spent')}</span>
      </div>
      {invested > 0 && !selected && (
        <button type="button" onClick={onShowInvested} className="money mt-3 inline-flex items-center gap-0.5 text-left text-xs text-fg-muted transition-colors hover:text-fg">
          {t('Plus {amount} invested, which isn’t counted as spending. See which', { amount: formatMKD(invested) })}<Icon name="chevronRight" className="size-3.5" />
        </button>
      )}
    </Panel>
  );
}
