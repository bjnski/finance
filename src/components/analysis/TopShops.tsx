import { Panel } from '@/components/ui/Panel';
import { Icon } from '@/components/ui/Icon';
import { formatMKD } from '@/utils/format';
import type { ShopTotal } from '@/utils/analysis';
import { Delta } from './Delta';
import { richText } from '@/components/ui/richText';
import { t, tn } from '@/i18n/t';

const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_7rem_auto]';

// Where the money went, by chain or shop from Shops & rules. Each opens the
// shop's page; the card opens every shop.
export function TopShops({ rows, shopCount, unlinked, unlinkedCount, total, onOpen, onOpenAll }: {
  rows: ShopTotal[];
  shopCount: number;
  unlinked: number;
  unlinkedCount: number;
  total: number;
  onOpen: (key: string, label: string) => void;
  onOpenAll: () => void;
}) {
  const unlinkedPct = total > 0 ? Math.round((unlinked / total) * 100) : 0;
  return (
    <Panel title={t('Top shops')} subtitle={shopCount > rows.length ? t('{shown} of {total}', { shown: rows.length, total: shopCount }) : undefined} onOpen={onOpenAll} openLabel={t('Open Top shops')}>
      {rows.length === 0 ? (
        <p className="text-sm text-fg-muted">
          {t('No spending this month is linked to a shop yet. Shops come from bank imports, and from memos that name a known shop.')}
        </p>
      ) : (
        <>
          <div className={`border-b border-line px-2 pb-2 text-xs text-fg-muted ${COLUMNS}`}>
            <span>{t('Shop')}</span>
            <span className="text-right">{t('Spent')}</span>
            <span className="hidden text-right sm:block">{t('Against last month')}</span>
            <span className="w-4" />
          </div>
          <ul className="-mx-2">
            {rows.map((r) => (
              <li key={r.key} className="border-b border-line/60 last:border-b-0">
                <button
                  type="button" onClick={() => onOpen(r.key, r.label)} aria-label={t('{shop}: open its page', { shop: r.label })}
                  className={`group w-full rounded-control px-4 py-2 text-left text-sm transition-colors hover:bg-raised ${COLUMNS}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-fg">{r.label}</span>
                    <span className="block text-xs text-fg-muted">
                      {tn(r.count, '{n} visit, {pct}% of spending', '{n} visits, {pct}% of spending', { pct: Math.round(r.share * 100) })}
                    </span>
                  </span>
                  <span className="fig whitespace-nowrap text-right text-body font-semibold text-fg">{formatMKD(r.amount)}</span>
                  <span className="hidden text-right sm:block">
                    {r.prevAmount > 0 ? <Delta value={r.amount - r.prevAmount} /> : <span className="text-xs text-fg-muted">{t('New')}</span>}
                  </span>
                  <Icon name="chevronRight" className="size-4 text-fg-muted transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {unlinked > 0 && (
        <p className="money mt-3 text-xs text-fg-muted">
          {richText(
            tn(unlinkedCount, "{amount} ({pct}%, {n} entry) isn't linked to a shop. Link past entries in {place} to include it.", "{amount} ({pct}%, {n} entries) isn't linked to a shop. Link past entries in {place} to include it.", { amount: formatMKD(unlinked), pct: unlinkedPct }),
            { place: <span className="text-fg">{t('Shops & rules')} → {t('Past entries')}</span> },
          )}
        </p>
      )}
    </Panel>
  );
}
