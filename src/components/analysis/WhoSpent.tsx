import { Panel } from '@/components/ui/Panel';
import type { Expense } from '@/db/types';
import { formatMKD } from '@/utils/format';
import { sumAmounts, totalsBy } from '@/utils/aggregate';
import { t } from '@/i18n/t';

// Spending per household member (attribution only exists on newer expenses).
export function WhoSpent({ expenses }: { expenses: Expense[] }) {
  const total = sumAmounts(expenses);
  const byName = totalsBy(expenses.filter((e) => e.createdByName), (e) => e.createdByName!);
  const unattributed = sumAmounts(expenses.filter((e) => !e.createdByName));
  const spenders = [...byName.entries()].sort((a, b) => b[1] - a[1]);
  const max = Math.max(unattributed, ...spenders.map(([, amt]) => amt), 1);

  return (
    <Panel title={t('Who spent what')}>
      {spenders.length === 0 && unattributed === 0 ? (
        <p className="text-sm text-fg-muted">{t('No attributed spending yet.')}</p>
      ) : (
        <div className="space-y-3">
          {spenders.map(([name, amt]) => <Row key={name} name={name} amount={amt} total={total} max={max} />)}
          {unattributed > 0 && <Row name={t('Added before sharing')} amount={unattributed} total={total} max={max} muted />}
        </div>
      )}
    </Panel>
  );
}

function Row({ name, amount, total, max, muted }: { name: string; amount: number; total: number; max: number; muted?: boolean }) {
  const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className={`text-sm ${muted ? 'text-fg-muted italic' : 'text-fg'}`}>{name}</span>
        <span className="whitespace-nowrap">
          <span className={`fig text-body font-semibold ${muted ? 'text-fg-muted' : 'text-fg'}`}>{formatMKD(amount)}</span>
          <span className="text-fg-muted ml-1.5 text-xs">{pct}%</span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-raised">
        <div className={`h-full rounded-full ${muted ? 'bg-line-strong' : 'bg-accent'}`} style={{ width: `${Math.round((amount / max) * 100)}%` }} />
      </div>
    </div>
  );
}
