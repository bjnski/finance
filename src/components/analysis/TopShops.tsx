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
        <p className="text-sm text-fg-muted">
          No spending this month is linked to a shop yet. Shops come from receipts and bank imports, and from memos that name a known shop.
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="text-left pb-2 text-xs font-normal text-fg-muted">Shop</th>
              <th className="text-right pb-2 text-xs font-normal text-fg-muted">Spent</th>
              <th className="text-right pb-2 pl-3 text-xs font-normal text-fg-muted hidden sm:table-cell">Against last month</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-line/60 last:border-b-0">
                <td className="py-2.5 pr-2">
                  <span className="text-fg">{r.label}</span>
                  <span className="block text-xs text-fg-muted">
                    {r.count} visit{r.count === 1 ? '' : 's'}, {Math.round(r.share * 100)}% of spending
                  </span>
                </td>
                <td className="fig whitespace-nowrap py-2.5 text-right align-top text-[15px] font-semibold text-fg">{formatMKD(r.amount)}</td>
                <td className="py-3 pl-3 text-right align-top hidden sm:table-cell">
                  {r.prevAmount > 0 ? <Delta value={r.amount - r.prevAmount} /> : <span className="text-xs text-fg-muted">New</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {unlinked > 0 && (
        <p className="money mt-3 text-xs text-fg-muted">
          {formatMKD(unlinked)} ({unlinkedPct}%, {unlinkedCount} entr{unlinkedCount === 1 ? 'y' : 'ies'}) isn&apos;t linked to a shop.
          Link past entries in <span className="text-fg">Shops &amp; rules → Past entries</span> to include it.
        </p>
      )}
    </Panel>
  );
}
