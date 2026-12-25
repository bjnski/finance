import { Panel } from '@/components/ui/Panel';
import { formatMKD } from '@/utils/format';
import type { ShopTotal } from '@/utils/analysis';
import { Delta } from './Delta';

// Where the money went, by chain or shop from Shops & rules.
export function TopShops({ rows, shopCount, unlinked, unlinkedCount, total }: {
  rows: ShopTotal[];
  shopCount: number;
  unlinked: number;
  unlinkedCount: number;
  total: number;
}) {
  const unlinkedPct = total > 0 ? Math.round((unlinked / total) * 100) : 0;
  return (
    <Panel title="Top shops" aside={shopCount > rows.length ? `${rows.length} of ${shopCount}` : undefined}>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-soft">
          No spending this month is linked to a shop yet. Shops come from receipts and bank imports, and from memos that name a known shop.
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule-bold">
              <th className="text-left pb-2 font-mono uppercase text-[10px] tracking-wider font-normal text-ink-soft">Shop</th>
              <th className="text-right pb-2 font-mono uppercase text-[10px] tracking-wider font-normal text-ink-soft">Spent</th>
              <th className="text-right pb-2 pl-3 font-mono uppercase text-[10px] tracking-wider font-normal text-ink-soft hidden sm:table-cell">vs last mo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-ledgerbar">
                <td className="py-2 pr-2">
                  <span className="text-ink">{r.label}</span>
                  <span className="block font-mono text-[10px] text-ink-soft">
                    {r.count} visit{r.count === 1 ? '' : 's'} · {Math.round(r.share * 100)}%
                  </span>
                </td>
                <td className="py-2 text-right font-mono font-medium text-ink whitespace-nowrap align-top">{formatMKD(r.amount)}</td>
                <td className="py-2 pl-3 text-right align-top hidden sm:table-cell">
                  {r.prevAmount > 0 ? <Delta value={r.amount - r.prevAmount} /> : <span className="font-mono text-[10px] text-ink-soft">new</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {unlinked > 0 && (
        <p className="mt-3 text-xs text-ink-soft">
          {formatMKD(unlinked)} ({unlinkedPct}%, {unlinkedCount} entr{unlinkedCount === 1 ? 'y' : 'ies'}) isn&apos;t linked to a shop.
          Link past entries in <span className="text-ink">Shops &amp; rules → Past entries</span> to include it.
        </p>
      )}
    </Panel>
  );
}
