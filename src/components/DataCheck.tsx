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
      <ToolPage title="Data check" width="max-w-3xl">
        {loading ? (
          <div className="py-16 flex justify-center"><Spinner /></div>
        ) : (
          <div className="space-y-4 px-5 py-5 sm:px-6">
            <p className="text-[15px] text-fg-muted">
              Checked <span className="fig text-fg">{c.entries}</span> entries.{' '}
              {issues === 0 ? 'Nothing needs fixing.' : <>{issues} {issues === 1 ? 'thing' : 'things'} to look at below; nothing changes until you press a button.</>}
            </p>

            <Section title="Linked to shops" count={c.recognised + unknownMemos.length} good={c.recognised === 0 && unknownMemos.length === 0}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="fig text-[32px] font-semibold leading-none text-fg">{linkedPct}%</span>
                <span className="text-sm text-fg-muted text-right">{c.linked} of {c.entries} entries have a shop</span>
              </div>
              <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-raised">
                <div className="absolute inset-y-0 left-0 bg-accent-strong/40" style={{ width: `${knownPct}%` }} />
                <div className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${linkedPct}%` }} />
              </div>
              {c.recognised > 0 && (
                <Row
                  text={<><span className="fig text-fg">{c.recognised}</span> entries name a shop you already have but aren’t linked yet.</>}
                  action={<Button size="sm" variant="secondary" onClick={() => onNavigate('matchPast')}>Match past entries</Button>}
                />
              )}
              {unknownMemos.length > 0 && (
                <>
                  <p className="money mt-4 text-sm text-fg-muted">
                    No shop knows these memos ({formatMKD(c.unknownAmount)} in all). Teach the ones that are shops in Match past entries; leave words like “kafe” as they are.
                  </p>
                  <ul className="mt-1">
                    {unknownMemos.slice(0, SHOW).map((m) => (
                      <li key={m.key} className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
                        <span className="truncate text-fg">{m.memo}</span>
                        <span className="whitespace-nowrap text-sm text-fg-muted">{m.count}×, <span className="fig text-fg">{formatMKD(m.amount)}</span></span>
                      </li>
                    ))}
                  </ul>
                  {unknownMemos.length > SHOW && <p className="mt-1 text-xs text-fg-muted">And {unknownMemos.length - SHOW} more.</p>}
                </>
              )}
            </Section>

            <Section title="Possible double entries" count={duplicates.length} good={duplicates.length === 0} empty="No entry looks entered twice.">
              <ul>
                {duplicates.map((p) => (
                  <li key={`${p.keep.id}-${p.extra.id}`} className="border-b border-line py-2.5 last:border-b-0">
                    <Row
                      text={<>
                        <span className="text-fg">{p.extra.description || categoryName(p.extra.categoryId)}</span>, <span className="fig text-fg">{formatMKD(p.extra.amount)}</span>{' '}
                        {p.sameDay ? `twice on ${formatShortDate(p.extra.date)}` : `on ${formatShortDate(p.keep.date)} and ${formatShortDate(p.extra.date)}`}
                        {p.extra.createdByName && (
                          <span className="block text-xs text-fg-muted">
                            {who(p.keep) === who(p.extra) ? `Both added by ${who(p.extra)}` : `Added by ${who(p.keep)} and ${who(p.extra)}`}
                          </span>
                        )}
                      </>}
                      action={<Button size="sm" variant="secondary" onClick={() => setConfirmDelete(p.extra)}>Delete one</Button>}
                    />
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Filed unlike the rest" count={misfiled.length} good={misfiled.length === 0} empty="Every entry matches how its shop is usually filed.">
              <p className="text-sm text-fg-muted">Entries filed differently from almost everything else at the same shop. Some are on purpose, like a gift bought at the supermarket.</p>
              <ul className="mt-1">
                {misfiled.map((m) => (
                  <li key={m.expense.id} className="border-b border-line py-2.5 last:border-b-0">
                    <Row
                      text={<>
                        <span className="text-fg">{m.expense.description}</span>, <span className="fig text-fg">{formatMKD(m.expense.amount)}</span> on {formatShortDate(m.expense.date)}
                        <span className="block text-xs text-fg-muted">In {categoryName(m.expense.categoryId)}; {m.usualCount} of {m.count} at {m.shop} are in {m.usual}</span>
                      </>}
                      action={
                        <Button size="sm" variant="secondary" disabled={busy === m.expense.id} onClick={() => run(m.expense.id!, () => updateExpense(m.expense.id!, { categoryId: m.usualId }))}>
                          Move to {m.usual}
                        </Button>
                      }
                    />
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Transfers and cash" count={transfers.length} good={transfers.length === 0} empty="No transfers or cash withdrawals are counted as spending.">
              <p className="text-sm text-fg-muted">
                These are counted as spending. Money moved between you isn’t spending, and cash is counted twice if what you buy with it is entered too.
                To leave them out, link them to a shop marked “not counted” in Shops &amp; rules.
              </p>
              <ul className="mt-1">
                {transfers.slice(0, SHOW).map((e) => (
                  <li key={e.id} className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
                    <span className="truncate text-fg">{e.description} <span className="text-xs text-fg-muted">{formatShortDate(e.date)}</span></span>
                    <span className="fig whitespace-nowrap text-fg">{formatMKD(e.amount)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3"><Button size="sm" variant="secondary" onClick={() => onNavigate('shops')}>Open Shops &amp; rules</Button></div>
            </Section>

            <Section title="Limits" count={limits.length} good={limits.length === 0} empty="Every limit is close to what the category usually costs.">
              <p className="text-sm text-fg-muted">Limits far from what the category usually costs over the last full months.</p>
              <ul className="mt-1">
                {limits.map((l) => {
                  const suggested = roundLimit(l.average);
                  return (
                    <li key={l.categoryId} className="border-b border-line py-2.5 last:border-b-0">
                      <Row
                        text={<>
                          <span className="text-fg">{categoryName(l.categoryId)}</span>: usually <span className="fig text-fg">{formatMKD(l.average)}</span>, limit <span className="fig text-fg">{formatMKD(l.limit)}</span>
                          <span className={`block text-xs ${l.average > l.limit ? 'text-danger' : 'text-fg-muted'}`}>
                            {l.average > l.limit ? `Over the limit most months (average of ${l.months})` : `Well under the limit (average of ${l.months} months)`}
                          </span>
                        </>}
                        action={
                          <Button size="sm" variant="secondary" disabled={busy === l.categoryId} onClick={() => run(l.categoryId, () => setCategoryLimit(l.categoryId, { kind: 'amount', amount: suggested }))}>
                            Set to <span className="money">{formatNumber(suggested)}</span>
                          </Button>
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            </Section>

            <Section title="Unusual amounts" count={outliers.length} good={outliers.length === 0} empty="No amount is far off what’s usual at its shop.">
              <p className="text-sm text-fg-muted">Much more than usual at the same shop. Worth a look for a typo, like an extra zero.</p>
              <ul className="mt-1">
                {outliers.map((o) => (
                  <li key={o.expense.id} className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-b-0">
                    <span className="min-w-0 text-fg">
                      {o.expense.description} <span className="money text-xs text-fg-muted">{formatShortDate(o.expense.date)}, usually {formatMKD(o.typical)}</span>
                    </span>
                    <span className="fig whitespace-nowrap text-fg">{formatMKD(o.expense.amount)}</span>
                  </li>
                ))}
              </ul>
            </Section>

            {(missing.noCategory.length > 0 || missing.noMemo.length > 0) && (
              <Section title="Missing details" count={missing.noCategory.length + missing.noMemo.length}>
                {missing.noCategory.length > 0 && <p className="text-sm text-danger">{missing.noCategory.length} entries point at a category that no longer exists. They show as Uncategorised.</p>}
                {missing.noMemo.length > 0 && <p className="text-sm text-fg-muted">{missing.noMemo.length} entries have no memo, so no shop can be matched to them.</p>}
              </Section>
            )}
          </div>
        )}
      </ToolPage>

      {confirmDelete && (
        <ConfirmDialog
          message={`Delete this ${formatMKD(confirmDelete.amount)} entry (${confirmDelete.description || categoryName(confirmDelete.categoryId)}, ${formatShortDate(confirmDelete.date)})? The other copy stays.`}
          confirmLabel="Delete"
          onConfirm={() => { const e = confirmDelete; setConfirmDelete(null); run(e.id!, () => deleteExpense(e.id!)); }}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </>
  );
}

const who = (e: Expense) => e.createdByName?.split(' ')[0] ?? 'someone';

function Section({ title, count, good, empty, children }: { title: string; count: number; good?: boolean; empty?: string; children: ReactNode }) {
  return (
    <section className="rounded-card bg-raised/40 p-4 sm:p-5">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-[17px] font-semibold text-fg">{title}</h3>
        {good
          ? <span className="inline-flex items-center gap-1 text-[13px] text-success"><Icon name="check" className="size-3.5" /> All good</span>
          : count > 0 && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[12px] font-medium text-warning">{count} to check</span>}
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
