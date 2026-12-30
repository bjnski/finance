import { useMemo, useState } from 'react';
import type { useKnowledgeGraph } from '@/hooks/useKnowledgeGraph';
import { useAllExpenses } from '@/hooks/useAllExpenses';
import { matchPastExpenses, type MatchedGroup, type UnmatchedGroup } from '@/utils/pastMatch';
import { formatMKD, formatShortDate } from '@/utils/format';
import type { Category, Expense } from '@/db/types';
import { Button } from './ui/Button';
import { inputSmClass, selectSmClass } from './ui/field';

interface PastEntriesProps {
  kg: ReturnType<typeof useKnowledgeGraph>;
  categories: Category[];
  onBack: () => void;
}

const select = `${selectSmClass} max-w-44`;

const entries = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`;
const total = (list: Expense[]) => list.reduce((sum, e) => sum + e.amount, 0);
const UNMATCHED_PAGE = 25;

// Goes through every past expense, links the ones whose memo a shop recognizes,
// and lets the memos no shop knows be taught to the graph.
export function PastEntries({ kg, categories, onBack }: PastEntriesProps) {
  const { graph } = kg;
  const { expenses, loading, updateMany } = useAllExpenses();
  const result = useMemo(() => matchPastExpenses(expenses, graph), [expenses, graph]);

  const [excluded, setExcluded] = useState<Set<string>>(new Set()); // expense ids left out
  const [skipped, setSkipped] = useState<Set<string>>(new Set()); // shop ids left out
  const [moving, setMoving] = useState<Set<string>>(new Set()); // shop ids whose entries also change category
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const catName = (id?: string) => (id ? categories.find((c) => c.id === id)?.name : undefined);
  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  };

  // A shop's entries in another category than the shop's, which "also move" would change.
  const movable = (g: MatchedGroup) =>
    g.categoryId && catName(g.categoryId) && !g.notSpending ? g.expenses.filter((e) => e.categoryId !== g.categoryId) : [];

  const updates = result.matched.flatMap((g) => {
    if (skipped.has(g.shop.id)) return [];
    const move = moving.has(g.shop.id) && movable(g).length > 0;
    return g.expenses
      .filter((e) => e.id && !excluded.has(e.id))
      .map((e) => ({
        id: e.id!,
        data: move && e.categoryId !== g.categoryId ? { shopId: g.shop.id, categoryId: g.categoryId! } : { shopId: g.shop.id },
      }));
  });
  const moveCount = updates.filter((u) => 'categoryId' in u.data).length;

  async function apply() {
    setBusy(true);
    setNotice('');
    try {
      await updateMany(updates);
      setNotice(`Linked ${entries(updates.length)} to their shops${moveCount ? `, ${moveCount} moved to the shop's category` : ''}.`);
      setExcluded(new Set());
      setMoving(new Set());
    } catch {
      setNotice('Could not save the links. Check the connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const q = filter.trim().toLowerCase();
  const unmatched = result.unmatched.filter((g) => !q || g.label.toLowerCase().includes(q) || g.key.includes(q));
  const visibleUnmatched = showAll || q ? unmatched : unmatched.slice(0, UNMATCHED_PAGE);

  if (loading || kg.loading) return <div className="p-5 text-sm text-fg-muted">Loading every month…</div>;

  return (
    <div className="space-y-6 p-5 sm:p-6">
      <div className="space-y-2">
        <Button size="sm" variant="secondary" icon="chevronLeft" onClick={onBack}>Shops</Button>
        <p className="text-sm text-fg">
          Checked {`${entries(expenses.length)}`} from every month against the shops.
        </p>
        <dl className="fig text-xs text-fg-muted grid grid-cols-[1fr_auto] gap-x-4 max-w-sm">
          <dt>Already linked to a shop</dt><dd className="text-right">{result.linked}</dd>
          <dt>Memo matches a shop</dt><dd className="text-right">{result.matched.reduce((n, g) => n + g.expenses.length, 0)}</dd>
          <dt>Memo no shop knows</dt><dd className="text-right">{result.unmatched.reduce((n, g) => n + g.expenses.length, 0)}</dd>
          <dt>No memo</dt><dd className="text-right">{result.blank}</dd>
        </dl>
      </div>

      {notice && <p className="text-xs text-success">{notice}</p>}

      <section>
        <div className="mb-1 flex items-baseline gap-2 border-b border-line-strong pb-2">
          <h3 className="text-[15px] font-semibold text-fg">Memo matches a shop</h3>
          <span className="eyebrow">link them</span>
        </div>
        {result.matched.length === 0 ? (
          <p className="py-2 text-xs text-fg-muted">Nothing left to link.</p>
        ) : (
          <>
            <ul className="divide-y divide-line">
              {result.matched.map((g) => (
                <MatchedRow
                  key={g.shop.id} group={g} chainLabel={graph.chainOf(g.shop.id)?.label}
                  catName={catName} movable={movable(g)}
                  included={!skipped.has(g.shop.id)} onInclude={() => setSkipped(toggle(skipped, g.shop.id))}
                  moving={moving.has(g.shop.id)} onMoving={() => setMoving(toggle(moving, g.shop.id))}
                  expanded={expanded === g.shop.id} onExpand={() => setExpanded(expanded === g.shop.id ? null : g.shop.id)}
                  excluded={excluded} onExclude={(id) => setExcluded(toggle(excluded, id))}
                />
              ))}
            </ul>
            <div className="sticky bottom-0 bg-surface border-t border-line pt-3 mt-1 flex items-center justify-end gap-3">
              {moveCount > 0 && <span className="text-xs text-fg-muted">{moveCount} also change category</span>}
              <Button size="sm" onClick={apply} disabled={busy || updates.length === 0}>
                {busy ? 'Saving…' : `Link ${entries(updates.length)}`}
              </Button>
            </div>
          </>
        )}
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-baseline gap-2 border-b border-line-strong pb-2">
          <h3 className="text-[15px] font-semibold text-fg">Memos no shop knows</h3>
          <span className="eyebrow">teach the graph</span>
        </div>
        <p className="text-xs text-fg-muted mb-2">
          Add a memo to a shop (it becomes one of the shop's aliases) or make it a new shop. Its entries then move up to be linked.
          Leave generic memos alone.
        </p>
        {result.unmatched.length === 0 ? (
          <p className="py-2 text-xs text-fg-muted">Every memo matches a shop.</p>
        ) : (
          <>
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter memos…" aria-label="Filter memos" className={`${inputSmClass} mb-1`} />
            <ul className="divide-y divide-line">
              {visibleUnmatched.map((g) => (
                <UnmatchedRow
                  key={g.key} group={g} kg={kg} categories={categories} catName={catName}
                  expanded={expanded === g.key} onExpand={() => setExpanded(expanded === g.key ? null : g.key)}
                  onDone={setNotice}
                />
              ))}
            </ul>
            {!showAll && !q && unmatched.length > UNMATCHED_PAGE && (
              <Button size="sm" variant="secondary" className="mt-2" onClick={() => setShowAll(true)}>
                Show all {unmatched.length} memos
              </Button>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function MatchedRow({ group, chainLabel, catName, movable, included, onInclude, moving, onMoving, expanded, onExpand, excluded, onExclude }: {
  group: MatchedGroup;
  chainLabel?: string;
  catName: (id?: string) => string | undefined;
  movable: Expense[];
  included: boolean;
  onInclude: () => void;
  moving: boolean;
  onMoving: () => void;
  expanded: boolean;
  onExpand: () => void;
  excluded: Set<string>;
  onExclude: (id: string) => void;
}) {
  const memos = [...new Set(group.expenses.map((e) => e.description.trim()))];
  const from = countBy(movable.map((e) => catName(e.categoryId) ?? 'deleted category'));

  return (
    <li className={`py-2.5 ${included ? '' : 'opacity-50'}`}>
      <div className="flex items-start gap-2">
        <input type="checkbox" checked={included} onChange={onInclude} className="mt-1" aria-label={`Link ${group.shop.label}`} />
        <button onClick={onExpand} className="flex-1 min-w-0 text-left" aria-expanded={expanded}>
          <div className="flex items-baseline gap-2">
            <span className="text-xs text-fg-muted w-3">{expanded ? '▾' : '▸'}</span>
            <span className="text-sm text-fg truncate">{group.shop.label}</span>
            {chainLabel && <span className="eyebrow shrink-0">{chainLabel}</span>}
            {group.notSpending && <span className="eyebrow shrink-0">not spending</span>}
            <span className="ml-auto fig text-xs text-fg shrink-0">{group.expenses.length}×, {formatMKD(total(group.expenses))}</span>
          </div>
          <p className="ml-5 text-xs text-fg-muted truncate">
            {memos.slice(0, 4).join(', ')}{memos.length > 4 ? ` and ${memos.length - 4} more` : ''}
          </p>
        </button>
      </div>

      {included && movable.length > 0 && (
        <label className="ml-6 mt-1 flex items-start gap-2 text-xs text-fg">
          <input type="checkbox" checked={moving} onChange={onMoving} className="mt-0.5" />
          <span>
            Also move {movable.length} to {catName(group.categoryId)}{' '}
            <span className="text-fg-muted">(now in {from})</span>
          </span>
        </label>
      )}

      {expanded && (
        <ul className="ml-6 mt-2 space-y-1">
          {group.expenses.map((e) => (
            <li key={e.id}>
              <label className="flex items-baseline gap-2 text-xs text-fg">
                <input type="checkbox" checked={!excluded.has(e.id!)} onChange={() => onExclude(e.id!)} disabled={!included} />
                <span className="text-fg-muted w-16 shrink-0">{formatShortDate(e.date)} {e.date.slice(2, 4)}</span>
                <span className="flex-1 truncate">{e.description}</span>
                <span className="text-fg-muted shrink-0">{catName(e.categoryId) ?? '—'}</span>
                <span className="fig w-24 shrink-0 text-right">{formatMKD(e.amount)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function UnmatchedRow({ group, kg, categories, catName, expanded, onExpand, onDone }: {
  group: UnmatchedGroup;
  kg: ReturnType<typeof useKnowledgeGraph>;
  categories: Category[];
  catName: (id?: string) => string | undefined;
  expanded: boolean;
  onExpand: () => void;
  onDone: (notice: string) => void;
}) {
  const { graph } = kg;
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState(group.label);
  const [category, setCategory] = useState(group.categoryId);
  const [busy, setBusy] = useState(false);
  const categoryBreakdown = countBy(group.expenses.map((e) => catName(e.categoryId) ?? 'deleted category'));

  async function addTo(shopId: string) {
    const shop = graph.nodes.get(shopId);
    if (!shop) return;
    setBusy(true);
    try {
      await kg.addAlias(shopId, group.label);
      onDone(`"${group.label}" now means ${shop.label}: ${entries(group.expenses.length)} moved up to be linked.`);
    } finally {
      setBusy(false);
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await kg.createShop(name.trim(), { categoryId: category || undefined, aliases: [group.label] });
      onDone(`Added shop ${name.trim()}: ${entries(group.expenses.length)} moved up to be linked.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={onExpand} className="flex-1 min-w-40 text-left flex items-baseline gap-2" aria-expanded={expanded}>
          <span className="text-xs text-fg-muted w-3">{expanded ? '▾' : '▸'}</span>
          <span className="text-sm text-fg truncate">{group.label}</span>
          <span className="text-xs text-fg-muted shrink-0">{group.expenses.length}×, {categoryBreakdown}</span>
        </button>
        {group.suggestion && (
          <Button size="sm" variant="secondary" onClick={() => addTo(group.suggestion!.id)} disabled={busy} title="Add this memo to that shop">
            = {group.suggestion.label}?
          </Button>
        )}
        <select value="" disabled={busy} onChange={(e) => e.target.value && addTo(e.target.value)} className={select}>
          <option value="">Add to shop…</option>
          {graph.shops.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <Button size="sm" variant="secondary" onClick={() => setCreating(!creating)} disabled={busy}>New shop</Button>
      </div>

      {creating && (
        <form onSubmit={create} className="ml-5 mt-2 flex flex-wrap items-center gap-2 rounded-control bg-raised/60 p-2.5">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={200} aria-label="Shop name" className={`${inputSmClass} min-w-40 flex-1 w-auto`} />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={select}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <Button type="submit" size="sm" disabled={busy || !name.trim()}>Add</Button>
        </form>
      )}

      {expanded && (
        <ul className="ml-5 mt-2 space-y-1">
          {group.expenses.map((e) => (
            <li key={e.id} className="flex items-baseline gap-2 text-xs text-fg">
              <span className="text-fg-muted w-16 shrink-0">{formatShortDate(e.date)} {e.date.slice(2, 4)}</span>
              <span className="flex-1 truncate">{e.description}</span>
              <span className="text-fg-muted shrink-0">{catName(e.categoryId) ?? '—'}</span>
              <span className="fig w-24 shrink-0 text-right">{formatMKD(e.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

// "Groceries ×3, Other" style summary, most frequent first.
function countBy(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([v, n]) => (n > 1 ? `${v} ×${n}` : v))
    .join(', ');
}
