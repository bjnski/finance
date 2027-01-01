import { useMemo, useState, type ReactNode } from 'react';
import { ToolPage } from '@/components/layout/ToolPage';
import { ConfirmDialog } from './ConfirmDialog';
import { Spinner } from './ui/Spinner';
import { Button } from './ui/Button';
import { Icon } from './ui/Icon';
import type { View } from '@/navigation';
import { useAllExpenses } from '@/hooks/useAllExpenses';
import { useCategories } from '@/hooks/useCategories';
import { useHouseholdData } from '@/context/householdDataContext';
import { deleteExpense, updateExpense } from '@/db/expenses';
import { checkData } from '@/utils/dataCheck';
import { currentMonth, formatMKD, formatNumber, formatShortDate } from '@/utils/format';
import type { Expense } from '@/db/types';
import { richText } from '@/components/ui/richText';
import { t, tn } from '@/i18n/t';

const COMPLETE_MONTHS = 6;
const SHOW = 8;
const LIMIT_STEP = 500; // suggested limits are rounded up to this
const roundLimit = (n: number) => Math.ceil(n / LIMIT_STEP) * LIMIT_STEP;

// Goes through every entry and lists what's worth fixing, each with the way
// to fix it. Nothing changes until a button is pressed.
export function DataCheck({ onNavigate }: { onNavigate: (view: View) => void }) {
  const { expenses, loading } = useAllExpenses();
  const { graph, categories, categoryName, limitFor } = useHouseholdData();
  const { setCategoryLimit } = useCategories();
  const [confirmDelete, setConfirmDelete] = useState<Expense | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const result = useMemo(() => {
    const now = currentMonth();
    const complete = [...new Set(expenses.map((e) => e.month))].filter((m) => m < now).sort().slice(-COMPLETE_MONTHS);
    return checkData(expenses, graph, categories, complete, (c) => limitFor(c.id!, now));
  }, [expenses, graph, categories, limitFor]);

  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    try { await action(); } catch (err) { console.error('Data check action failed', err); } finally { setBusy(null); }
  }

  const { coverage: c, unknownMemos, duplicates, outliers, transfers, misfiled, limits, missing } = result;
  const linkedPct = c.entries ? Math.round((c.linked / c.entries) * 100) : 0;
  const knownPct = c.entries ? Math.round(((c.linked + c.recognised) / c.entries) * 100) : 0;
  const issues = duplicates.length + misfiled.length + limits.length + transfers.length + outliers.length + missing.noCategory.length;

  return (
    <>
      <ToolPage title={t('Data check')} width="max-w-3xl">
        {loading ? (
          <div className="py-16 flex justify-center"><Spinner /></div>
        ) : (
          <div className="space-y-4 px-5 py-5 sm:px-6">
            <p className="text-body text-fg-muted">
              {richText(tn(c.entries, 'Checked {count} entry.', 'Checked {count} entries.'), { count: <span className="fig text-fg">{c.entries}</span> })}{' '}
              {issues === 0
                ? t('Nothing needs fixing.')
                : tn(issues, '{n} thing to look at below; nothing changes until you press a button.', '{n} things to look at below; nothing changes until you press a button.')}
            </p>

            <Section title={t('Linked to shops')} count={c.recognised + unknownMemos.length} good={c.recognised === 0 && unknownMemos.length === 0}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="fig text-figure font-semibold leading-none text-fg">{linkedPct}%</span>
                <span className="text-sm text-fg-muted text-right">{t('{linked} of {total} entries have a shop', { linked: c.linked, total: c.entries })}</span>
              </div>
              <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-raised">
                <div className="absolute inset-y-0 left-0 bg-accent-strong/40" style={{ width: `${knownPct}%` }} />
                <div className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${linkedPct}%` }} />
              </div>
              {c.recognised > 0 && (
                <Row
                  text={richText(
                    tn(c.recognised, '{count} entry names a shop you already have but isn’t linked yet.', '{count} entries name a shop you already have but aren’t linked yet.'),
                    { count: <span className="fig text-fg">{c.recognised}</span> },
                  )}
                  action={<Button size="sm" variant="secondary" onClick={() => onNavigate('matchPast')}>{t('Match past entries')}</Button>}
                />
              )}
              {unknownMemos.length > 0 && (
                <>
                  <p className="money mt-4 text-sm text-fg-muted">
                    {t('No shop knows these memos ({amount} in all). Teach the ones that are shops in Match past entries; leave words like “kafe” as they are.', { amount: formatMKD(c.unknownAmount) })}
                  </p>
                  <ul className="mt-1">
                    {unknownMemos.slice(0, SHOW).map((m) => (
                      <li key={m.key} className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
                        <span className="truncate text-fg">{m.memo}</span>
                        <span className="whitespace-nowrap text-sm text-fg-muted">{m.count}×, <span className="fig text-fg">{formatMKD(m.amount)}</span></span>
                      </li>
                    ))}
                  </ul>
                  {unknownMemos.length > SHOW && <p className="mt-1 text-xs text-fg-muted">{t('And {n} more.', { n: unknownMemos.length - SHOW })}</p>}
                </>
              )}
            </Section>

            <Section title={t('Possible double entries')} count={duplicates.length} good={duplicates.length === 0} empty={t('No entry looks entered twice.')}>
              <ul>
                {duplicates.map((p) => (
                  <li key={`${p.keep.id}-${p.extra.id}`} className="border-b border-line py-2 last:border-b-0">
                    <Row
                      text={<>
                        {richText(
                          p.sameDay
                            ? t('{what}, {amount} twice on {date}', { date: formatShortDate(p.extra.date) })
                            : t('{what}, {amount} on {date} and {other}', { date: formatShortDate(p.keep.date), other: formatShortDate(p.extra.date) }),
                          {
                            what: <span className="text-fg">{p.extra.description || categoryName(p.extra.categoryId)}</span>,
                            amount: <span className="fig text-fg">{formatMKD(p.extra.amount)}</span>,
                          },
                        )}
                        {p.extra.createdByName && (
                          <span className="block text-xs text-fg-muted">
                            {who(p.keep) === who(p.extra) ? t('Both added by {name}', { name: who(p.extra) }) : t('Added by {name} and {other}', { name: who(p.keep), other: who(p.extra) })}
                          </span>
                        )}
                      </>}
                      action={<Button size="sm" variant="secondary" onClick={() => setConfirmDelete(p.extra)}>{t('Delete one')}</Button>}
                    />
                  </li>
                ))}
              </ul>
            </Section>

            <Section title={t('Filed unlike the rest')} count={misfiled.length} good={misfiled.length === 0} empty={t('Every entry matches how its shop is usually filed.')}>
              <p className="text-sm text-fg-muted">{t('Entries filed differently from almost everything else at the same shop. Some are on purpose, like a gift bought at the supermarket.')}</p>
              <ul className="mt-1">
                {misfiled.map((m) => (
                  <li key={m.expense.id} className="border-b border-line py-2 last:border-b-0">
                    <Row
                      text={<>
                        {richText(t('{what}, {amount} on {date}', { date: formatShortDate(m.expense.date) }), {
                          what: <span className="text-fg">{m.expense.description}</span>,
                          amount: <span className="fig text-fg">{formatMKD(m.expense.amount)}</span>,
                        })}
                        <span className="block text-xs text-fg-muted">
                          {t('In {category}; {count} of {total} at {shop} are in {usual}', {
                            category: categoryName(m.expense.categoryId), count: m.usualCount, total: m.count, shop: m.shop, usual: m.usual,
                          })}
                        </span>
                      </>}
                      action={
                        <Button size="sm" variant="secondary" disabled={busy === m.expense.id} onClick={() => run(m.expense.id!, () => updateExpense(m.expense.id!, { categoryId: m.usualId }))}>
                          {t('Move to {category}', { category: m.usual })}
                        </Button>
                      }
                    />
                  </li>
                ))}
              </ul>
            </Section>

            <Section title={t('Transfers and cash')} count={transfers.length} good={transfers.length === 0} empty={t('No transfers or cash withdrawals are counted as spending.')}>
              <p className="text-sm text-fg-muted">
                {t('These are counted as spending. Money moved between you isn’t spending, and cash is counted twice if what you buy with it is entered too. To leave them out, link them to a shop marked “not counted” in Shops & rules.')}
              </p>
              <ul className="mt-1">
                {transfers.slice(0, SHOW).map((e) => (
                  <li key={e.id} className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
                    <span className="truncate text-fg">{e.description} <span className="text-xs text-fg-muted">{formatShortDate(e.date)}</span></span>
                    <span className="fig whitespace-nowrap text-fg">{formatMKD(e.amount)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3"><Button size="sm" variant="secondary" onClick={() => onNavigate('shops')}>{t('Open Shops & rules')}</Button></div>
            </Section>

            <Section title={t('Limits')} count={limits.length} good={limits.length === 0} empty={t('Every limit is close to what the category usually costs.')}>
              <p className="text-sm text-fg-muted">{t('Limits far from what the category usually costs over the last full months.')}</p>
              <ul className="mt-1">
                {limits.map((l) => {
                  const suggested = roundLimit(l.average);
                  return (
                    <li key={l.categoryId} className="border-b border-line py-2 last:border-b-0">
                      <Row
                        text={<>
                          {richText(t('{category}: usually {average}, limit {limit}'), {
                            category: <span className="text-fg">{categoryName(l.categoryId)}</span>,
                            average: <span className="fig text-fg">{formatMKD(l.average)}</span>,
                            limit: <span className="fig text-fg">{formatMKD(l.limit)}</span>,
                          })}
                          <span className={`block text-xs ${l.average > l.limit ? 'text-danger' : 'text-fg-muted'}`}>
                            {l.average > l.limit
                              ? t('Over the limit most months (average of {n})', { n: l.months })
                              : t('Well under the limit (average of {n} months)', { n: l.months })}
                          </span>
                        </>}
                        action={
                          <Button size="sm" variant="secondary" disabled={busy === l.categoryId} onClick={() => run(l.categoryId, () => setCategoryLimit(l.categoryId, { kind: 'amount', amount: suggested }))}>
                            {richText(t('Set to {amount}'), { amount: <span className="money">{formatNumber(suggested)}</span> })}
                          </Button>
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            </Section>

            <Section title={t('Unusual amounts')} count={outliers.length} good={outliers.length === 0} empty={t('No amount is far off what’s usual at its shop.')}>
              <p className="text-sm text-fg-muted">{t('Much more than usual at the same shop. Worth a look for a typo, like an extra zero.')}</p>
              <ul className="mt-1">
                {outliers.map((o) => (
                  <li key={o.expense.id} className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
                    <span className="min-w-0 text-fg">
                      {o.expense.description} <span className="money text-xs text-fg-muted">{t('{date}, usually {amount}', { date: formatShortDate(o.expense.date), amount: formatMKD(o.typical) })}</span>
                    </span>
                    <span className="fig whitespace-nowrap text-fg">{formatMKD(o.expense.amount)}</span>
                  </li>
                ))}
              </ul>
            </Section>

            {(missing.noCategory.length > 0 || missing.noMemo.length > 0) && (
              <Section title={t('Missing details')} count={missing.noCategory.length + missing.noMemo.length}>
                {missing.noCategory.length > 0 && <p className="text-sm text-danger">{tn(missing.noCategory.length, '{n} entry points at a category that no longer exists. It shows as Uncategorised.', '{n} entries point at a category that no longer exists. They show as Uncategorised.')}</p>}
                {missing.noMemo.length > 0 && <p className="text-sm text-fg-muted">{tn(missing.noMemo.length, '{n} entry has no memo, so no shop can be matched to it.', '{n} entries have no memo, so no shop can be matched to them.')}</p>}
              </Section>
            )}
          </div>
        )}
      </ToolPage>

      {confirmDelete && (
        <ConfirmDialog
          message={t('Delete this {amount} entry ({what}, {date})? The other copy stays.', {
            amount: formatMKD(confirmDelete.amount), what: confirmDelete.description || categoryName(confirmDelete.categoryId), date: formatShortDate(confirmDelete.date),
          })}
          confirmLabel={t('Delete')}
          onConfirm={() => { const e = confirmDelete; setConfirmDelete(null); run(e.id!, () => deleteExpense(e.id!)); }}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </>
  );
}

const who = (e: Expense) => e.createdByName?.split(' ')[0] ?? t('someone');

function Section({ title, count, good, empty, children }: { title: string; count: number; good?: boolean; empty?: string; children: ReactNode }) {
  return (
    <section className="rounded-card bg-raised/40 p-4 sm:p-5">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-lead font-semibold text-fg">{title}</h3>
        {good
          ? <span className="inline-flex items-center gap-1 text-caption text-success"><Icon name="check" className="size-3.5" /> {t('All good')}</span>
          : count > 0 && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">{t('{n} to check', { n: count })}</span>}
      </div>
      {good && empty ? <p className="text-sm text-fg-muted">{empty}</p> : children}
    </section>
  );
}

function Row({ text, action }: { text: ReactNode; action: ReactNode }) {
  return (
    <div className="mt-2 flex items-center justify-between gap-3 first:mt-0">
      <div className="min-w-0 text-sm text-fg-muted">{text}</div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}
