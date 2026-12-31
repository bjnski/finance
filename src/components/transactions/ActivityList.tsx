import type { Expense } from '@/db/types';
import { dayEffect, type Activity } from '@/utils/activity';
import type { EntryKind } from '@/utils/spending';
import { groupBy } from '@/utils/aggregate';
import { formatDayHeading, formatNumber } from '@/utils/format';
import { IncomeTransactionRow, PayTransactionRow, TransactionRow, TransferTransactionRow } from './TransactionRow';

/** One row of the list, whatever it is. */
export function ActivityRow({ item, showDate, onOpen, compact }: { item: Activity; showDate: boolean; onOpen: (item: Activity) => void; compact?: boolean }) {
  const open = () => onOpen(item);
  switch (item.kind) {
    case 'entry': return <TransactionRow entry={item.entry} showDate={showDate} onOpen={open} />;
    case 'income': return <IncomeTransactionRow extra={item.extra} date={item.date} showDate={showDate} compact={compact} onOpen={open} />;
    case 'pay': return <PayTransactionRow amount={item.amount} accountId={item.accountId} date={item.date} showDate={showDate} compact={compact} onOpen={open} />;
    case 'transfer': return <TransferTransactionRow transfer={item.transfer} showDate={showDate} onOpen={open} />;
  }
}

// The list under a heading per day, in the order given, each day with what it
// came to: "+3.000" when more came in than went out, "−1.200" otherwise.
export function ActivityByDay({ items, kindOf, onOpen }: {
  items: readonly Activity[];
  kindOf: (e: Expense) => EntryKind;
  onOpen: (item: Activity) => void;
}) {
  const days = groupBy(items, (i) => i.date);
  return (
    <div className="space-y-3">
      {[...days].map(([date, list]) => {
        const net = list.reduce((s, i) => s + dayEffect(i, kindOf), 0);
        return (
          <section key={date} className="rounded-card bg-raised/50 p-2">
            <header className="flex items-baseline justify-between px-2 pb-1 pt-2">
              <h4 className="text-sm font-semibold text-fg">{formatDayHeading(date)}</h4>
              {net !== 0 && <span className={`fig text-sm ${net > 0 ? 'text-success' : 'text-fg-muted'}`}>{net > 0 ? '+' : '−'}{formatNumber(Math.abs(net))}</span>}
            </header>
            <ul>
              {list.map((i) => <li key={i.key}><ActivityRow item={i} showDate={false} onOpen={onOpen} /></li>)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
