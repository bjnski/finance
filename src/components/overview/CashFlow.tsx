import { formatMKD } from '@/utils/format';
import { Icon } from '@/components/ui/Icon';
import { Panel } from '@/components/ui/Panel';
import { FlowHeading } from './FlowHeading';
import { MonthsChart } from './MonthsChart';
import { useCashFlow } from './useCashFlow';

// Money in against money spent for the month and the months before. A month
// picked on the chart shows its own figures.
export function CashFlow({ month, invested, onOpen, onShowInvested }: {
  month: string;
  invested: number; // paid to "not spending" shops this month: shown, not counted
  onOpen: () => void;
  /** Lists those payments. */
  onShowInvested: () => void;
}) {
  const { data, selected, shown, select } = useCashFlow(month);
  return (
    <Panel title="Cash flow" subtitle="This month" onOpen={onOpen} openLabel="Open Cash flow">
      <FlowHeading shown={shown} selected={selected} onClear={() => select(null)} />
      <div className="mt-4"><MonthsChart data={data} month={month} selected={selected} onSelect={select} /></div>
      <div className="mt-2 flex justify-center gap-5 text-sm text-fg-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-accent" />In</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full bg-danger" />Spent</span>
      </div>
      {invested > 0 && !selected && (
        <button type="button" onClick={onShowInvested} className="money mt-3 inline-flex items-center gap-0.5 text-left text-xs text-fg-muted transition-colors hover:text-fg">
          Plus {formatMKD(invested)} invested, which isn’t counted as spending. See which<Icon name="chevronRight" className="size-3.5" />
        </button>
      )}
    </Panel>
  );
}
